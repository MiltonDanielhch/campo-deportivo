<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\DisponibilidadResource;
use App\Models\CampoDeportivo;
use App\Services\DisponibilidadService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class DisponibilidadRegularizacionController extends Controller
{
    private const TIMEZONE_BOLIVIA = 'America/La_Paz';
    private const MAX_DIAS_ATRAS = 30;

    public function __construct(private DisponibilidadService $service)
    {
    }

    /**
     * GET /api/v1/admin/campos/{campo}/disponibilidad-regularizacion?fecha=YYYY-MM-DD
     */
    public function show(Request $request, string $campo): DisponibilidadResource
    {
        $data = $request->validate([
            'fecha' => ['required', 'date_format:Y-m-d'],
        ]);

        $fecha = Carbon::createFromFormat('Y-m-d', $data['fecha'], self::TIMEZONE_BOLIVIA)->startOfDay();
        $hoy = Carbon::now(self::TIMEZONE_BOLIVIA)->startOfDay();
        $minima = $hoy->copy()->subDays(self::MAX_DIAS_ATRAS);

        if ($fecha->lt($minima) || $fecha->gt($hoy)) {
            throw ValidationException::withMessages([
                'fecha' => sprintf(
                    'La fecha de regularización debe estar entre hoy y %d días atrás.',
                    self::MAX_DIAS_ATRAS
                ),
            ]);
        }

        $modeloCampo = CampoDeportivo::query()
            ->with(['horariosAtencion', 'tarifas' => fn ($q) => $q->whereNull('vigente_hasta')])
            ->findOrFail($campo);

        $grilla = $this->service->calcularGrilla($modeloCampo, $fecha);

        return new DisponibilidadResource($modeloCampo, $grilla);
    }
}
