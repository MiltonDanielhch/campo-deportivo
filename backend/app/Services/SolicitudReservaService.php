<?php

namespace App\Services;

use App\DTOs\RespuestaCobroDTO;
use App\DTOs\SolicitudCreadaDTO;
use App\DTOs\SolicitudFiltrosDTO;
use App\DTOs\SolicitudReservaDTO;
use App\Enums\EstadoSolicitudReserva;
use App\Exceptions\FranjaNoDisponibleException;
use App\Jobs\ExpirarSolicitudJob;
use App\Jobs\PollingSolicitudJob;
use App\Jobs\ReintentarSolicitudJob;
use App\Models\Asociacion;
use App\Models\Funcionario;
use App\Models\ParametroSistema;
use App\Models\SolicitudDetalleAlumno;
use App\Models\SolicitudReserva;
use App\Services\Sireb\SirebLiquidacionService;
use App\Services\SolicitudesReserva\SolicitudReservaAdminQueryService;
use App\Services\SolicitudesReserva\SolicitudReservaPricingService;
use App\Services\SolicitudesReserva\SolicitudReservaValidationService;
use Generator;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Orquestador de solicitudes de reserva multi-franja (HU-D1, HU-D2, HU-D3, HU-D8).
 */
class SolicitudReservaService
{
    public function __construct(
        private AuditoriaService $auditoria,
        private CatalogoSirebService $catalogo,
        private SirebLiquidacionService $liquidaciones,
        private SolicitudReservaAdminQueryService $adminQuery,
        private SolicitudReservaPricingService $pricing,
        private SolicitudReservaValidationService $validation,
    ) {}

    public function crear(
        SolicitudReservaDTO $datos,
        bool $esAdmin = false,
        ?Asociacion $convenioAsociacion = null,
    ): SolicitudCreadaDTO {
        if (! $esAdmin) {
            $this->validation->validarAntiHoarding($datos, $convenioAsociacion);
        }

        $asociacion = $convenioAsociacion
            ?? $this->validation->resolverAsociacionVigente($datos->ciNitPagador);

        $puedeUsarNoVisible = $convenioAsociacion !== null;

        $campos = $this->validation->verificarFranjas($datos->franjas);

        $franjasResueltas = $this->pricing->resolverFranjasParaCrear(
            $datos->franjas,
            $campos,
            $esAdmin,
            $puedeUsarNoVisible,
            $convenioAsociacion,
        );

        $this->validation->validarVariantesConvenio($franjasResueltas, $asociacion);

        $this->validation->validarAlumnosPertenencia($franjasResueltas, $asociacion);

        $horasPorCampo = $this->pricing->calcularHorasPorCampo($franjasResueltas);

        $serviciosResueltos = $this->pricing->resolverServiciosParaCrear(
            $datos->servicios,
            $campos,
            $esAdmin,
            $horasPorCampo,
            $puedeUsarNoVisible,
        );

        $montoTotal = round(
            collect($franjasResueltas)->sum('subtotal')
            + collect($serviciosResueltos)->sum('subtotal'),
            2
        );

        $expiracionMinutos = $this->validation->calcularExpiracionMinutos(
            $asociacion,
            $esAdmin,
            $convenioAsociacion !== null,
        );

        try {
            $solicitud = $this->persistirSolicitud(
                $datos,
                $franjasResueltas,
                $serviciosResueltos,
                $montoTotal,
                $expiracionMinutos,
                incluirAlumnos: true,
            );
        } catch (QueryException $e) {
            $this->manejarConflictoExclude($e, $datos->franjas, saltarGatesTiempo: false);
        }

        $this->crearLiquidacionConPolitica(
            $solicitud,
            $esAdmin,
            motivoRechazo: 'cobro_ventanilla_fallo',
            logMensaje: 'Liquidación de ventanilla falló, solicitud rechazada',
        );

        $this->despacharJobs($solicitud);

        return $this->construirRespuesta($solicitud);
    }

    public function regularizar(
        SolicitudReservaDTO $datos,
        string $motivo,
        Funcionario $funcionario,
    ): SolicitudCreadaDTO {
        $campos = $this->validation->verificarFranjas($datos->franjas, saltarGatesTiempo: true);

        $franjasResueltas = $this->pricing->resolverFranjasParaCrear(
            $datos->franjas,
            $campos,
            esAdmin: true,
        );

        $horasPorCampo = $this->pricing->calcularHorasPorCampo($franjasResueltas);

        $serviciosResueltos = $this->pricing->resolverServiciosParaCrear(
            $datos->servicios,
            $campos,
            true,
            $horasPorCampo,
        );

        $montoTotal = round(
            collect($franjasResueltas)->sum('subtotal')
            + collect($serviciosResueltos)->sum('subtotal'),
            2
        );

        $asociacion = $this->validation->resolverAsociacionVigente($datos->ciNitPagador);
        $expiracionMinutos = $this->validation->calcularExpiracionMinutos($asociacion, true);

        try {
            $solicitud = $this->persistirSolicitud(
                $datos,
                $franjasResueltas,
                $serviciosResueltos,
                $montoTotal,
                $expiracionMinutos,
                incluirAlumnos: false,
            );
        } catch (QueryException $e) {
            $this->manejarConflictoExclude($e, $datos->franjas, saltarGatesTiempo: true);
        }

        $this->auditoria->registrar(
            tabla: 'solicitudes_reserva',
            registroId: $solicitud->id,
            accion: 'regularizacion_uso_post_caida',
            usuarioId: $funcionario->id,
            datosAnteriores: null,
            datosNuevos: [
                'motivo' => $motivo,
                'canal' => 'panel_admin_regularizacion',
                'franjas' => count($datos->franjas),
                'monto_total' => $montoTotal,
            ],
            origen: 'web_admin',
            nivel: 'info',
            actorTipo: 'funcionario',
            actorNombre: $funcionario->nombre_completo,
        );

        $this->crearLiquidacionConPolitica(
            $solicitud,
            esAdmin: true,
            motivoRechazo: 'cobro_regularizacion_fallo',
            logMensaje: 'Liquidación de regularización falló, solicitud rechazada',
        );

        $this->despacharJobs($solicitud);

        return $this->construirRespuesta($solicitud);
    }

    private function persistirSolicitud(
        SolicitudReservaDTO $datos,
        array $franjasResueltas,
        array $serviciosResueltos,
        float $montoTotal,
        int $expiracionMinutos,
        bool $incluirAlumnos,
    ): SolicitudReserva {
        return DB::transaction(function () use (
            $datos,
            $franjasResueltas,
            $serviciosResueltos,
            $montoTotal,
            $expiracionMinutos,
            $incluirAlumnos
        ) {
            $solicitudNueva = SolicitudReserva::create([
                'codigo_seguimiento' => $this->validation->generarCodigoSeguimiento(),
                'monto_total' => $montoTotal,
                'nombre_pagador' => $this->validation->normalizarPagador($datos->nombrePagador),
                'telefono_pagador' => $datos->telefonoPagador,
                'ci_nit_pagador' => $datos->ciNitPagador,
                'ip_cobrador' => $datos->ipCobrador,
                'estado' => EstadoSolicitudReserva::Pendiente,
                'expira_en' => now()->addMinutes($expiracionMinutos),
            ]);

            foreach ($franjasResueltas as $resuelta) {
                /** @var \App\DTOs\FranjaSolicitadaDTO $franja */
                $franja = $resuelta['franja'];

                $detalle = $solicitudNueva->detalles()->create([
                    'campo_id' => $franja->campoId,
                    'variante_id' => $resuelta['variante_id'],
                    'servicio_sireb_id' => $resuelta['servicio_sireb_id'],
                    'tarifa_sireb_id' => $resuelta['tarifa_sireb_id'],
                    'etiqueta_sireb' => $resuelta['etiqueta_sireb'],
                    'cantidad' => $resuelta['cantidad'],
                    'fecha_reserva' => $franja->fecha,
                    'hora_inicio' => $franja->horaInicio,
                    'hora_fin' => $franja->horaFin,
                    'tarifa_aplicada' => $resuelta['precio_unitario'],
                ]);

                if ($incluirAlumnos) {
                    foreach (array_unique($franja->alumnosIds) as $alumnoId) {
                        SolicitudDetalleAlumno::create([
                            'detalle_id' => $detalle->id,
                            'alumno_id' => $alumnoId,
                        ]);
                    }
                }
            }

            foreach ($serviciosResueltos as $resuelto) {
                /** @var \App\DTOs\ServicioAdicionalDTO $servicio */
                $servicio = $resuelto['servicio'];

                $solicitudNueva->servicios()->create([
                    'campo_id' => $resuelto['campo_id'],
                    'variante_id' => $resuelto['variante_id'],
                    'servicio_sireb_id' => $resuelto['servicio_sireb_id'],
                    'tarifa_sireb_id' => $resuelto['tarifa_sireb_id'],
                    'etiqueta_sireb' => $resuelto['etiqueta_sireb'],
                    'cantidad' => $resuelto['cantidad'],
                    'precio_unitario' => $resuelto['precio_unitario'],
                    'subtotal' => $resuelto['subtotal'],
                ]);
            }

            return $solicitudNueva;
        });
    }

    private function manejarConflictoExclude(
        QueryException $e,
        array $franjas,
        bool $saltarGatesTiempo,
    ): void {
        if ($e->getCode() !== '23P01') {
            throw $e;
        }

        try {
            $this->validation->verificarFranjas($franjas, $saltarGatesTiempo);
        } catch (FranjaNoDisponibleException $especifica) {
            throw $especifica;
        }

        throw new FranjaNoDisponibleException(
            'Una de las franjas seleccionadas ya no está disponible.',
        );
    }

    private function crearLiquidacionConPolitica(
        SolicitudReserva $solicitud,
        bool $esAdmin,
        string $motivoRechazo,
        string $logMensaje,
    ): void {
        try {
            $this->crearLiquidacionEnSireb($solicitud);
        } catch (\Throwable $e) {
            try {
                $this->auditoria->registrar(
                    tabla: 'solicitudes_reserva',
                    registroId: $solicitud->id,
                    accion: $esAdmin ? $motivoRechazo : 'cobro_sireb_reintento_programado',
                    usuarioId: null,
                    datosAnteriores: ['estado' => EstadoSolicitudReserva::Pendiente->value],
                    datosNuevos: [
                        'canal' => $esAdmin ? 'ventanilla_admin' : 'publico',
                        'error' => mb_substr($e->getMessage(), 0, 250),
                    ],
                    origen: 'sireb',
                    nivel: $esAdmin ? 'error' : 'warning',
                    actorTipo: 'sistema',
                    actorNombre: 'SIREB / Recaudaciones',
                );
            } catch (\Throwable $auditError) {
                Log::channel('sireb')->warning('No se pudo registrar auditoría de fallo SIREB', [
                    'solicitud_id' => $solicitud->id,
                    'error' => $auditError->getMessage(),
                ]);
            }

            if ($esAdmin) {
                $solicitud->update([
                    'estado' => EstadoSolicitudReserva::Rechazada,
                    'motivo_rechazo' => $motivoRechazo,
                ]);

                Log::channel('sireb')->warning($logMensaje, [
                    'solicitud_id' => $solicitud->id,
                    'error' => $e->getMessage(),
                ]);

                throw $e;
            }

            Log::channel('sireb')->warning(
                'Creación de liquidación falló, despachando reintento',
                [
                    'solicitud_id' => $solicitud->id,
                    'error' => $e->getMessage(),
                ]
            );

            ReintentarSolicitudJob::dispatch($solicitud->id);
        }
    }

    private function despacharJobs(SolicitudReserva $solicitud): void
    {
        ExpirarSolicitudJob::dispatch($solicitud->id)->delay($solicitud->expira_en);

        $intervaloPolling = (int) ParametroSistema::where(
            'clave',
            'polling_intervalo_segundos'
        )->value('valor');

        PollingSolicitudJob::dispatch($solicitud->id)
            ->delay(now()->addSeconds($intervaloPolling ?: 20));
    }

    private function crearLiquidacionEnSireb(SolicitudReserva $solicitud): void
    {
        $items = [];

        foreach ($solicitud->detalles as $detalle) {
            $tarifaId = $detalle->tarifa_sireb_id;

            if (blank($tarifaId)) {
                $campo = $detalle->campo;
                $tarifaId = $this->catalogo->resolverTarifaId($campo, $detalle->hora_inicio);
            }

            $items[] = [
                'tarifa_id' => $tarifaId,
                'cantidad' => (int) ($detalle->cantidad ?? 1),
            ];
        }

        foreach ($solicitud->servicios as $servicio) {
            if (blank($servicio->tarifa_sireb_id)) {
                throw new \RuntimeException("Servicio adicional sin tarifa SIREB espejada: {$servicio->id}");
            }

            $items[] = [
                'tarifa_id' => $servicio->tarifa_sireb_id,
                'cantidad' => (int) ($servicio->cantidad ?? 1),
            ];
        }

        $this->liquidaciones->crearYPersistir(
            reserva: $solicitud,
            items: $items,
            idempotencyPrefix: 'sedede:reserva',
            tablaAuditoria: 'solicitudes_reserva',
        );
    }

    private function construirRespuesta(SolicitudReserva $solicitud): SolicitudCreadaDTO
    {
        $datosCobro = $solicitud->datos_cobro_pendiente ?? [];

        $respuestaCore = new RespuestaCobroDTO(
            referenciaRecaudaciones: $datosCobro['codigo_publico'] ?? $solicitud->codigo_seguimiento,
            qrString: $datosCobro['qr_string'] ?? null,
            qrImageBase64: null,
            checkoutUrl: null,
        );

        return new SolicitudCreadaDTO($solicitud, $respuestaCore);
    }

    public function esAdministrador(Funcionario $funcionario): bool
    {
        return $this->adminQuery->esAdministrador($funcionario);
    }

    public function listarAdmin(SolicitudFiltrosDTO $filtros, Funcionario $funcionario): LengthAwarePaginator
    {
        return $this->adminQuery->listarAdmin($filtros, $funcionario);
    }

    public function calcularStatsAdmin(SolicitudFiltrosDTO $filtros, Funcionario $funcionario): array
    {
        return $this->adminQuery->calcularStatsAdmin($filtros, $funcionario);
    }

    /**
     * @return Generator<int, array<int, string>>
     */
    public function exportarCsv(SolicitudFiltrosDTO $filtros, Funcionario $funcionario): Generator
    {
        return $this->adminQuery->exportarCsv($filtros, $funcionario);
    }

    /**
     * @return array{solicitud: SolicitudReserva, auditoria: \Illuminate\Support\Collection<int, \App\Models\Auditoria>}
     */
    public function obtenerAdmin(string $id, Funcionario $funcionario): array
    {
        return $this->adminQuery->obtenerAdmin($id, $funcionario);
    }
}
