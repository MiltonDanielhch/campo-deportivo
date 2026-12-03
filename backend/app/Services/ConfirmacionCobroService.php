<?php

namespace App\Services;

use App\Enums\EstadoSolicitudReserva;
use App\Events\SolicitudConfirmada;
use App\Models\Reserva;
use App\Models\SolicitudReserva;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Servicio compartido de confirmación de cobro.
 *
 * Lo llaman tanto el webhook del Core (HU-D4) como el polling opcional (HU-D5),
 * garantizando que la lógica nunca se desincronice entre los dos caminos.
 *
 * La idempotencia se garantiza con la restricción UNIQUE sobre
 * reservas.solicitud_reserva_detalle_id (Anexo A.2 del Documento 2 v3).
 */
class ConfirmacionCobroService
{
    private const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    public function confirmar(SolicitudReserva $solicitud, ?float $montoConfirmado = null): void
    {
        // Idempotencia: si ya está confirmada, no hay nada más que hacer
        if ($solicitud->estado === EstadoSolicitudReserva::Confirmada) {
            return;
        }

        // Regla de confirmación tardía: si ya expiró/canceló/rechazó, NO revivir
        if ($solicitud->estado !== EstadoSolicitudReserva::Pendiente) {
            $this->registrarConfirmacionTardia($solicitud, $montoConfirmado);
            return;
        }

        // Detectar discrepancia de monto (no bloquea, solo audita)
        if ($montoConfirmado !== null && abs($montoConfirmado - (float) $solicitud->monto_total) > 0.01) {
            AuditoriaService::registrar(
                tabla: 'solicitudes_reserva',
                registroId: $solicitud->id,
                accion: 'discrepancia_monto_confirmado',
                usuarioId: null,
                datosAnteriores: ['monto_total' => $solicitud->monto_total],
                datosNuevos: ['monto_confirmado' => $montoConfirmado],
                origen: 'sireb',
                nivel: 'warning',
                actorTipo: 'webhook_sireb',
                actorNombre: 'SIREB / Recaudaciones',
            );
        }

        try {
            DB::transaction(function () use ($solicitud, $montoConfirmado) {
                $solicitud->update([
                    'estado' => EstadoSolicitudReserva::Confirmada,
                    'monto_confirmado' => $montoConfirmado,
                ]);

                foreach ($solicitud->detalles as $detalle) {
                    Reserva::create([
                        'solicitud_reserva_id' => $solicitud->id,
                        'solicitud_reserva_detalle_id' => $detalle->id,
                        'codigo_reserva' => $this->generarCodigoReserva(),
                        'campo_id' => $detalle->campo_id,
                        'fecha_reserva' => $detalle->fecha_reserva,
                        'hora_inicio' => $detalle->hora_inicio,
                        'hora_fin' => $detalle->hora_fin,
                        'monto_pagado' => $detalle->tarifa_aplicada,
                        'confirmado_en' => now(),
                    ]);
                }

                AuditoriaService::registrar(
                    tabla: 'solicitudes_reserva',
                    registroId: $solicitud->id,
                    accion: 'solicitud_confirmada_cobro',
                    usuarioId: null,
                    datosAnteriores: ['estado' => EstadoSolicitudReserva::Pendiente->value],
                    datosNuevos: [
                        'estado' => EstadoSolicitudReserva::Confirmada->value,
                        'monto_confirmado' => $montoConfirmado,
                        'reservas_generadas' => $solicitud->detalles->count(),
                    ],
                    origen: 'sireb',
                    nivel: 'info',
                    actorTipo: 'webhook_sireb',
                    actorNombre: 'SIREB / Recaudaciones',
                );
            });
        } catch (QueryException $e) {
            // 23505 = unique_violation: ya se procesó (idempotencia por restricción de BD)
            if ($e->getCode() === '23505') {
                return;
            }
            throw $e;
        }

        try {
            event(new SolicitudConfirmada($solicitud));
        } catch (\Throwable $e) {
            Log::warning(
                'Listener de SolicitudConfirmada falló; confirmación intacta',
                [
                    'solicitud_id' => $solicitud->id,
                    'codigo_seguimiento' => $solicitud->codigo_seguimiento,
                    'error' => $e->getMessage(),
                ],
            );
        }
    }

    /**
     * Registra una confirmación que llegó después de que la solicitud ya
     * había expirado/cancelado/rechazado. No revive la solicitud, solo
     * deja el rastro para que el administrador gestione por fuera.
     */
    private function registrarConfirmacionTardia(
        SolicitudReserva $solicitud,
        ?float $montoConfirmado
    ): void {
        AuditoriaService::registrar(
            tabla: 'solicitudes_reserva',
            registroId: $solicitud->id,
            accion: 'confirmacion_tardia_no_conciliada',
            usuarioId: null,
            datosAnteriores: ['estado' => $solicitud->estado->value],
            datosNuevos: ['monto_confirmado' => $montoConfirmado],
            origen: 'sireb',
            nivel: 'warning',
            actorTipo: 'webhook_sireb',
            actorNombre: 'SIREB / Recaudaciones',
        );
    }

    /**
     * Genera un código de reserva único: RSV-YYYYMMDD-XXXXXX
     * (alfabeto sin caracteres ambiguos, con reintento en caso de colisión).
     */
    private function generarCodigoReserva(): string
    {
        do {
            $aleatorio = '';
            for ($i = 0; $i < 6; $i++) {
                $aleatorio .= self::ALFABETO_CODIGO[random_int(0, strlen(self::ALFABETO_CODIGO) - 1)];
            }
            $codigo = 'RSV-' . now()->format('Ymd') . '-' . $aleatorio;
        } while (Reserva::where('codigo_reserva', $codigo)->exists());

        return $codigo;
    }
}
