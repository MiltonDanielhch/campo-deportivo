<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Asociacion;
use App\Models\Ciudadano;
use App\Services\AsociacionVigenteResolver;
use App\Services\AuditoriaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class CiudadanoController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Ciudadano::query()->with('asociacion');

        if ($request->filled('buscar')) {
            $termino = trim((string) $request->input('buscar'));
            $query->where(function ($q) use ($termino) {
                $q->where('ci', 'like', "%{$termino}%")
                    ->orWhere('nombre_completo', 'ilike', "%{$termino}%")
                    ->orWhere('telefono', 'like', "%{$termino}%");
            });
        }

        if ($request->filled('estado')) {
            $estado = (string) $request->input('estado');
            if ($estado === 'activos') {
                $query->where('activo', true);
            } elseif ($estado === 'inactivos') {
                $query->where('activo', false);
            }
        }

        if ($request->filled('vinculo')) {
            $vinculo = (string) $request->input('vinculo');
            if ($vinculo === 'con_asociacion') {
                $query->where('es_asociacion', true)->whereNotNull('asociacion_id');
            } elseif ($vinculo === 'sin_asociacion') {
                $query->where(function ($q) {
                    $q->where('es_asociacion', false)->orWhereNull('asociacion_id');
                });
            }
        }

        if ($request->filled('asociacion_id')) {
            $query->where('asociacion_id', $request->input('asociacion_id'));
        }

        $perPage = min(max((int) $request->input('per_page', 20), 5), 100);
        $paginado = $query->orderByDesc('creado_en')->paginate($perPage);

        return response()->json([
            'data' => $paginado->getCollection()->map(fn (Ciudadano $c) => $this->serializar($c))->values(),
            'meta' => [
                'current_page' => $paginado->currentPage(),
                'last_page' => $paginado->lastPage(),
                'per_page' => $paginado->perPage(),
                'total' => $paginado->total(),
            ],
        ]);
    }

    public function show(Ciudadano $ciudadano): JsonResponse
    {
        return response()->json([
            'data' => $this->serializar($ciudadano->loadMissing('asociacion')),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ci' => ['required', 'string', 'max:20', 'regex:/^[0-9]+$/', 'unique:ciudadanos,ci'],
            'nombre_completo' => ['required', 'string', 'max:120'],
            'telefono' => ['nullable', 'string', 'max:20'],
            'password' => ['required', 'string', 'min:8'],
            'asociacion_id' => ['nullable', 'uuid', 'exists:asociaciones,id'],
            'forzar_cambio_password' => ['nullable', 'boolean'],
        ]);

        $ciudadano = new Ciudadano();
        $ciudadano->ci = $validated['ci'];
        $ciudadano->nombre_completo = trim($validated['nombre_completo']);
        $ciudadano->telefono = $this->normalizarTelefonoNacional($validated['telefono'] ?? null);
        $ciudadano->password_hash = Hash::make($validated['password']);
        $ciudadano->activo = true;
        $ciudadano->debe_cambiar_password = (bool) ($validated['forzar_cambio_password'] ?? false);

        $asociacion = $this->resolverAsociacionInicial(
            $validated['ci'],
            $validated['asociacion_id'] ?? null
        );

        $ciudadano->es_asociacion = $asociacion !== null;
        $ciudadano->asociacion_id = $asociacion?->id;
        $ciudadano->save();

        $this->registrarAuditoria('crear', $ciudadano, null, [
            'ci' => $ciudadano->ci,
            'nombre_completo' => $ciudadano->nombre_completo,
            'telefono' => $ciudadano->telefono,
            'asociacion_id' => $ciudadano->asociacion_id,
            'activo' => $ciudadano->activo,
        ]);

        return response()->json([
            'data' => $this->serializar($ciudadano->loadMissing('asociacion')),
        ], 201);
    }

    public function update(Request $request, Ciudadano $ciudadano): JsonResponse
    {
        $validated = $request->validate([
            'ci' => [
                'sometimes',
                'required',
                'string',
                'max:20',
                'regex:/^[0-9]+$/',
                Rule::unique('ciudadanos', 'ci')->ignore($ciudadano->id),
            ],
            'nombre_completo' => ['sometimes', 'required', 'string', 'max:120'],
            'telefono' => ['nullable', 'string', 'max:20'],
            'asociacion_id' => ['nullable', 'uuid', 'exists:asociaciones,id'],
        ]);

        $antes = [
            'ci' => $ciudadano->ci,
            'nombre_completo' => $ciudadano->nombre_completo,
            'telefono' => $ciudadano->telefono,
            'asociacion_id' => $ciudadano->asociacion_id,
        ];

        $ciAnterior = $ciudadano->ci;

        if (array_key_exists('ci', $validated)) {
            $ciudadano->ci = $validated['ci'];
        }
        if (array_key_exists('nombre_completo', $validated)) {
            $ciudadano->nombre_completo = trim($validated['nombre_completo']);
        }
        if (array_key_exists('telefono', $validated)) {
            $ciudadano->telefono = $this->normalizarTelefonoNacional($validated['telefono']);
        }

        if (array_key_exists('asociacion_id', $validated)) {
            $asociacion = $validated['asociacion_id']
                ? Asociacion::find($validated['asociacion_id'])
                : null;
            $ciudadano->es_asociacion = $asociacion !== null;
            $ciudadano->asociacion_id = $asociacion?->id;
        } elseif ($ciAnterior !== $ciudadano->ci) {
            $asociacion = app(AsociacionVigenteResolver::class)->porCi($ciudadano->ci);
            $ciudadano->es_asociacion = $asociacion !== null;
            $ciudadano->asociacion_id = $asociacion?->id;
        }

        $ciudadano->save();

        $this->registrarAuditoria('actualizar', $ciudadano, $antes, [
            'ci' => $ciudadano->ci,
            'nombre_completo' => $ciudadano->nombre_completo,
            'telefono' => $ciudadano->telefono,
            'asociacion_id' => $ciudadano->asociacion_id,
        ]);

        return response()->json([
            'data' => $this->serializar($ciudadano->loadMissing('asociacion')),
        ]);
    }

    public function resetPassword(Request $request, Ciudadano $ciudadano): JsonResponse
    {
        $validated = $request->validate([
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'forzar_cambio' => ['nullable', 'boolean'],
        ]);

        $ciudadano->password_hash = Hash::make($validated['password']);
        $ciudadano->debe_cambiar_password = (bool) ($validated['forzar_cambio'] ?? false);
        $ciudadano->save();

        // Revoca sesiones activas en web-public y beni-digital
        $ciudadano->tokens()->delete();

        $this->registrarAuditoria('reset_password', $ciudadano, null, [
            'ci' => $ciudadano->ci,
            'debe_cambiar_password' => $ciudadano->debe_cambiar_password,
            'tokens_revocados' => true,
        ], 'warning');

        return response()->json([
            'message' => 'Contraseña actualizada y sesiones cerradas correctamente.',
            'data' => $this->serializar($ciudadano->loadMissing('asociacion')),
        ]);
    }

    public function cambiarEstado(Request $request, Ciudadano $ciudadano): JsonResponse
    {
        $validated = $request->validate([
            'activo' => ['required', 'boolean'],
        ]);

        $estadoAnterior = (bool) $ciudadano->activo;
        $ciudadano->activo = (bool) $validated['activo'];
        $ciudadano->save();

        if (! $ciudadano->activo) {
            $ciudadano->tokens()->delete();
        }

        $this->registrarAuditoria(
            'cambiar_estado',
            $ciudadano,
            ['activo' => $estadoAnterior],
            ['activo' => $ciudadano->activo],
            $ciudadano->activo ? 'info' : 'warning'
        );

        return response()->json([
            'data' => $this->serializar($ciudadano->loadMissing('asociacion')),
        ]);
    }

    private function resolverAsociacionInicial(string $ci, ?string $asociacionId): ?Asociacion
    {
        if ($asociacionId) {
            return Asociacion::find($asociacionId);
        }

        return app(AsociacionVigenteResolver::class)->porCi($ci);
    }

    private function normalizarTelefonoNacional(?string $raw): ?string
    {
        if ($raw === null || $raw === '') {
            return null;
        }

        $digitos = preg_replace('/\D/', '', $raw);
        if ($digitos === null || $digitos === '') {
            return null;
        }

        if (strlen($digitos) === 11 && str_starts_with($digitos, '591')) {
            return substr($digitos, 3);
        }

        return $digitos;
    }

    private function registrarAuditoria(
        string $accion,
        Ciudadano $ciudadano,
        ?array $datosAnteriores = null,
        ?array $datosNuevos = null,
        string $nivel = 'info',
    ): void {
        try {
            if (class_exists(AuditoriaService::class)) {
                AuditoriaService::registrar(
                    tabla: 'ciudadanos',
                    registroId: (string) $ciudadano->id,
                    accion: $accion,
                    datosAnteriores: $datosAnteriores,
                    datosNuevos: $datosNuevos,
                    nivel: $nivel,
                );
            }
        } catch (\Throwable) {
            // No interrumpir operación si auditoría falla
        }
    }

    private function serializar(Ciudadano $ciudadano): array
    {
        $a = $ciudadano->asociacion;

        return [
            'id' => $ciudadano->id,
            'ci' => $ciudadano->ci,
            'nombre_completo' => $ciudadano->nombre_completo,
            'telefono' => $ciudadano->telefono,
            'activo' => (bool) ($ciudadano->activo ?? true),
            'debe_cambiar_password' => (bool) ($ciudadano->debe_cambiar_password ?? false),
            'es_asociacion' => (bool) $ciudadano->es_asociacion,
            'asociacion_id' => $ciudadano->asociacion_id,
            'asociacion' => $a ? [
                'id' => $a->id,
                'nombre' => $a->nombre,
                'tipo' => $a->tipo?->value ?? $a->tipo,
                'convenio_numero' => $a->convenio_numero,
                'convenio_hasta' => $a->convenio_hasta?->toDateString(),
                'vigente' => $a->esVigente(),
            ] : null,
            'creado_en' => $ciudadano->creado_en?->toIso8601String(),
        ];
    }
}
