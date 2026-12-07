<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Estado público de una solicitud de reserva (HU-D7).
 * NO expone: telefono_pagador (dato interno del solicitante, no público).
 *
 * nombre_pagador y ci_nit_pagador se incluyen SOLO cuando la solicitud está
 * 'confirmada': el comprobante de reserva los muestra y quien posee el código
 * de seguimiento es el propio solicitante. En 'pendiente' se siguen omitiendo.
 *
 * datos_cobro_pendiente solo viaja mientras el estado es 'pendiente':
 * permite reabrir el link de pago y ver el mismo QR/código.
 * Una vez resuelta la solicitud, ya no tiene sentido.
 *
 * SIREB v1: El QR se genera localmente a partir del código público (referencia_recaudaciones).
 * No hay checkout_url ni imágenes QR pre-renderizadas.
 */
class SolicitudEstadoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'codigo_seguimiento' => $this->codigo_seguimiento,
            'estado' => $this->estado->value,
            'monto_total' => (float) $this->monto_total,
            // [3b] monto_confirmado: lo que SIREB reportó al confirmar (autoritativo
            // post-pago, KB SIREB). Es dato PUBLICO (el ciudadano necesita saber cuanto
            // pago), no PII del solicitante como nombre/telefono que este resource omite
            // a proposito. Solo viaja en confirmada (en pendiente aun no hay pago
            // confirmado). Front (ComprobantePDF) lo consume cuando exista; mientras
            // tanto es inofensivo: un campo extra en el JSON no rompe nada en JS.
            'monto_confirmado' => $this->when(
                $this->estado->value === 'confirmada' && $this->monto_confirmado !== null,
                fn () => (float) $this->monto_confirmado,
            ),
            'expira_en' => $this->expira_en?->toIso8601String(),

            // Datos del pagador que el comprobante (estado 'confirmada') muestra.
            // Solo se exponen una vez confirmada: antes son datos internos.
            'nombre_pagador' => $this->when(
                $this->estado->value === 'confirmada',
                fn () => $this->nombre_pagador,
            ),
            'ci_nit_pagador' => $this->when(
                $this->estado->value === 'confirmada',
                fn () => $this->ci_nit_pagador,
            ),
            'referencia_recaudaciones' => $this->when(
                $this->estado->value === 'confirmada' && $this->referencia_recaudaciones,
                fn () => $this->referencia_recaudaciones,
            ),

            // SIREB v1: Construimos el objeto de cobro solo si está pendiente Y hay referencia_recaudaciones
            'datos_cobro_pendiente' => $this->when(
                $this->estado->value === 'pendiente' && $this->referencia_recaudaciones,
                fn () => [
                    'qr_string' => $this->datos_cobro_pendiente['qr_string'] ?? "SIREB:{$this->referencia_recaudaciones}",
                    'qr_image_base64' => $this->datos_cobro_pendiente['qr_image_base64'] ?? null,
                    'codigo_publico' => $this->referencia_recaudaciones,
                    'checkout_url' => null, // SIREB v1 no usa checkout
                ],
            ),

            'reservas' => $this->when(
                $this->estado->value === 'confirmada',
                fn () => $this->reservas
                    ->unique(fn ($reserva) => implode('|', [
                        $reserva->codigo_reserva ?? '',
                        $reserva->fecha_reserva?->format('Y-m-d') ?? '',
                        substr((string) $reserva->hora_inicio, 0, 5),
                        substr((string) $reserva->hora_fin, 0, 5),
                    ]))
                    ->values()
                    ->map(fn ($reserva) => [
                        'codigo_reserva' => $reserva->codigo_reserva,
                        'campo_nombre' => $reserva->campo->nombre,
                        'fecha' => $reserva->fecha_reserva->format('Y-m-d'),
                        'hora_inicio' => substr($reserva->hora_inicio, 0, 5),
                        'hora_fin' => substr($reserva->hora_fin, 0, 5),
                        'confirmado_en' => $reserva->confirmado_en?->toIso8601String(),
                    ]),
            ),
        ];
    }
}
