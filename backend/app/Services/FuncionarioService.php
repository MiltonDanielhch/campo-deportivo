<?php

namespace App\Services;

use App\Models\Funcionario;
use App\Models\Rol;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class FuncionarioService
{
    public function listar(
        ?string $rolId = null,
        ?string $estado = null,
        int $perPage = 15
    ): LengthAwarePaginator {
        $query = Funcionario::with('rol:id,nombre');

        if ($rolId) {
            $query->where('rol_id', $rolId);
        }

        if ($estado) {
            $query->where('estado', $estado);
        }

        return $query->orderBy('nombre_completo')->paginate($perPage);
    }

    /**
     * Consulta el endpoint /people de la API de Datos Personales (solo lectura).
     *
     * @return array<int, array<string, mixed>>
     */
public function buscarPersonal(string $termino = ''): array
    {
        $mamoreUrl = rtrim((string) config('services.mamore.url', 'https://mamore.beni.gob.bo'), '/');
        $mamoreToken = (string) config('services.mamore.token');
        $mamoreOrigin = (string) config('services.mamore.origin');
        $timeout = (int) config('services.mamore.timeout', 30);

        Log::info('[MamorePersonalBuscar] Iniciando consulta', [
            'termino' => $termino,
            'mamore_url' => $mamoreUrl,
            'mamore_origin' => $mamoreOrigin,
            'tiene_token' => $mamoreToken !== '',
        ]);

        if ($mamoreUrl === '' || $mamoreToken === '' || $mamoreOrigin === '') {
            throw ValidationException::withMessages([
                'mamore_id' => 'Configurá MAMORE_URL, MAMORE_TOKEN y MAMORE_ORIGIN en el .env del backend y ejecutá php artisan config:clear.',
            ]);
        }

        $limpio = trim($termino);
        $query = $limpio !== ''
            ? ['search' => $limpio, 'limit' => 50]
            : ['limit' => 100];

        try {
            $response = Http::baseUrl($mamoreUrl)
                ->withToken($mamoreToken)
                ->withHeaders([
                    'Origin' => $mamoreOrigin,
                    'Accept' => 'application/json',
                ])
                ->timeout($timeout)
                ->get('api/externo/personal/funcionarios', $query);
        } catch (\Throwable $e) {
            Log::error('[MamorePersonalBuscar] Error de conexión', ['error' => $e->getMessage()]);
            throw ValidationException::withMessages([
                'mamore_id' => 'No se pudo conectar con la API de personal de MAMORE: '.$e->getMessage(),
            ]);
        }

        if (! $response->successful()) {
            $code = $response->json('code') ?? 'http_'.$response->status();
            $msg = $response->json('message') ?? substr((string) $response->body(), 0, 200);
            Log::warning('[MamorePersonalBuscar] Respuesta no exitosa', [
                'status' => $response->status(),
                'code' => $code,
                'message' => $msg,
            ]);
            throw ValidationException::withMessages([
                'mamore_id' => "MAMORE ({$response->status()} / {$code}): {$msg}",
            ]);
        }

        $items = $response->json('data', []);
        if (! is_array($items)) {
            return [];
        }

        return collect($items)
            ->filter(fn ($item) => is_array($item))
            ->map(function (array $persona): array {
                $nombreCompleto = trim((string) ($persona['full_name'] ?? ''));
                $ciRaw = (string) ($persona['ci'] ?? '');
                $ciLimpio = preg_replace('/[^A-Z0-9]/', '', strtoupper($ciRaw));

                $partesNombre = preg_split('/\s+/', Str::lower(Str::ascii($nombreCompleto))) ?: [];
                $partesNombre = array_values(array_filter(
                    $partesNombre,
                    fn (string $p) => preg_match('/^[a-z0-9._]+$/', $p) === 1
                ));
                $usuarioSugerido = count($partesNombre) >= 2
                    ? Str::limit($partesNombre[0].'.'.$partesNombre[count($partesNombre) - 1], 50, '')
                    : Str::limit($partesNombre[0] ?? '', 50, '');

                $contrato = is_array($persona['contrato'] ?? null) ? $persona['contrato'] : null;
                $mamoreId = $persona['id'] ?? null;

                return [
                    'id' => $persona['id'] ?? null,
                    'nombre_completo' => $nombreCompleto,
                    'ci' => (string) $ciLimpio,
                    'usuario_sugerido' => $usuarioSugerido,
                    'mamore_id' => $mamoreId !== null ? (string) $mamoreId : null,
                    'cargo' => $contrato['cargo_completo'] ?? $contrato['cargo'] ?? null,
                    'unidad' => $contrato['unidad']['sigla']
                        ?? $contrato['unidad']['nombre']
                        ?? ($contrato['direccion']['sigla'] ?? null),
                ];
            })
            ->filter(fn (array $p) => $p['nombre_completo'] !== '')
            ->values()
            ->all();
    }

    public function crear(array $data): Funcionario
    {
        $usuarioId = request()->attributes->get('funcionario')?->id;
        $passwordPlano = ! empty($data['password']) ? $data['password'] : Str::random(32);

        $funcionario = Funcionario::create([
            'nombre_completo' => $data['nombre_completo'],
            'ci' => $data['ci'],
            'usuario' => $data['usuario'],
            'password_hash' => Hash::make($passwordPlano),
            'mamore_id' => $data['mamore_id'] ?? null,
            'puede_login_local' => (bool) ($data['puede_login_local'] ?? false),
            'rol_id' => $data['rol_id'],
            'estado' => 'activo',
        ]);

        AuditoriaService::registrar(
            tabla: 'funcionarios',
            registroId: $funcionario->id,
            accion: 'crear',
            usuarioId: $usuarioId,
            datosAnteriores: null,
            datosNuevos: $funcionario->only([
                'nombre_completo',
                'ci',
                'usuario',
                'mamore_id',
                'puede_login_local',
                'rol_id',
                'estado',
            ]),
        );

        return $funcionario->load('rol:id,nombre');
    }

    public function actualizar(Funcionario $funcionario, array $data): Funcionario
    {
        $usuarioId = request()->attributes->get('funcionario')?->id;
        $datosAnteriores = $funcionario->only([
            'nombre_completo',
            'ci',
            'usuario',
            'mamore_id',
            'puede_login_local',
            'rol_id',
        ]);

        $payload = [
            'nombre_completo' => $data['nombre_completo'] ?? $funcionario->nombre_completo,
            'ci' => $data['ci'] ?? $funcionario->ci,
            'usuario' => $data['usuario'] ?? $funcionario->usuario,
            'rol_id' => $data['rol_id'] ?? $funcionario->rol_id,
        ];

        if (array_key_exists('mamore_id', $data)) {
            $payload['mamore_id'] = $data['mamore_id'];
        }

        if (array_key_exists('puede_login_local', $data)) {
            $payload['puede_login_local'] = (bool) $data['puede_login_local'];
        }

        $nuevoRolId = $payload['rol_id'];
        $rolActualEsAdmin = $funcionario->rol?->nombre === 'admin_parametricas';
        $nuevoRolEsAdmin = Rol::where('id', $nuevoRolId)->value('nombre') === 'admin_parametricas';

        if ($rolActualEsAdmin && ! $nuevoRolEsAdmin) {
            $hayOtroAdminActivo = Funcionario::where('rol_id', $funcionario->rol_id)
                ->where('estado', 'activo')
                ->where('id', '!=', $funcionario->id)
                ->exists();

            if (! $hayOtroAdminActivo) {
                throw ValidationException::withMessages([
                    'rol_id' => 'No se puede quitar el rol de administrador al último admin activo.',
                ]);
            }
        }

        if (! empty($data['password'])) {
            $payload['password_hash'] = Hash::make($data['password']);
        }

        $funcionario->update($payload);

        AuditoriaService::registrar(
            tabla: 'funcionarios',
            registroId: $funcionario->id,
            accion: 'actualizar',
            usuarioId: $usuarioId,
            datosAnteriores: $datosAnteriores,
            datosNuevos: $funcionario->fresh()->only([
                'nombre_completo',
                'ci',
                'usuario',
                'mamore_id',
                'puede_login_local',
                'rol_id',
            ]),
        );

        return $funcionario->fresh()->load('rol:id,nombre');
    }

    public function cambiarEstado(Funcionario $funcionario, string $nuevoEstado): Funcionario
    {
        $estadoAnterior = $funcionario->estado;
        $usuarioId = request()->attributes->get('funcionario')?->id;

        if ($nuevoEstado === 'inactivo' && $estadoAnterior === 'activo') {
            $rolNombre = Rol::where('id', $funcionario->rol_id)->value('nombre');

            if ($rolNombre === 'admin_parametricas') {
                $hayOtroAdminActivo = Funcionario::where('rol_id', $funcionario->rol_id)
                    ->where('estado', 'activo')
                    ->where('id', '!=', $funcionario->id)
                    ->exists();

                if (! $hayOtroAdminActivo) {
                    throw ValidationException::withMessages([
                        'estado' => 'No se puede inactivar al último administrador activo.',
                    ]);
                }
            }
        }

        $funcionario->update(['estado' => $nuevoEstado]);

        AuditoriaService::registrar(
            tabla: 'funcionarios',
            registroId: $funcionario->id,
            accion: 'cambiar_estado',
            usuarioId: $usuarioId,
            datosAnteriores: ['estado' => $estadoAnterior],
            datosNuevos: ['estado' => $nuevoEstado],
        );

        return $funcionario->fresh()->load('rol:id,nombre');
    }
}
