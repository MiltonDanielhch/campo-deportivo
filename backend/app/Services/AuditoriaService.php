<?php

namespace App\Services;

use App\Models\Auditoria;
use App\Models\Funcionario;
use Illuminate\Support\Facades\Request;
use Illuminate\Support\Str;

class AuditoriaService
{
    private const CLAVES_SENSIBLES = [
        'password',
        'password_confirmation',
        'token',
        'access_token',
        'refresh_token',
        'secret',
        'client_secret',
        'api_key',
    ];

    public static function registrar(
        string $tabla,
        string $registroId,
        string $accion,
        ?string $usuarioId = null,
        ?array $datosAnteriores = null,
        ?array $datosNuevos = null,
        ?string $origen = null,
        string $nivel = 'info',
        ?string $actorTipo = null,
        ?string $actorNombre = null,
        ?string $ip = null,
        ?string $requestId = null,
    ): Auditoria {
        $authUser = auth()->user();
        $funcionario = $authUser instanceof Funcionario ? $authUser : null;

        $usuarioIdResuelto = $usuarioId ?? ($funcionario?->id ? (string) $funcionario->id : null);

        if ($usuarioIdResuelto !== null && ! Funcionario::whereKey($usuarioIdResuelto)->exists()) {
            $usuarioIdResuelto = null;
        }

        $origenResuelto = $origen ?? self::detectarOrigenAutomatico();
        $actorTipoResuelto = $actorTipo ?? ($usuarioIdResuelto ? 'funcionario' : ($authUser ? 'ciudadano' : 'sistema'));
        $actorNombreResuelto = $actorNombre ?? ($funcionario?->nombre_completo ?? $authUser?->nombre_completo ?? $authUser?->name ?? null);
        $ipResuelta = $ip ?? (app()->runningInConsole() ? null : Request::ip());
        $requestIdResuelto = $requestId ?? self::resolverRequestId();

        return Auditoria::create([
            'tabla' => $tabla,
            'registro_id' => $registroId,
            'accion' => $accion,
            'origen' => $origenResuelto,
            'nivel' => $nivel,
            'usuario_id' => $usuarioIdResuelto,
            'actor_tipo' => $actorTipoResuelto,
            'actor_nombre' => $actorNombreResuelto,
            'datos_anteriores' => self::sanitizar($datosAnteriores),
            'datos_nuevos' => self::sanitizar($datosNuevos),
            'ip' => $ipResuelta,
            'request_id' => $requestIdResuelto,
        ]);
    }

    public static function registrarSireb(
        string $tabla,
        string $registroId,
        string $accion,
        ?array $datosAnteriores = null,
        ?array $datosNuevos = null,
        string $nivel = 'info',
        ?string $requestId = null,
    ): Auditoria {
        return self::registrar(
            tabla: $tabla,
            registroId: $registroId,
            accion: $accion,
            usuarioId: null,
            datosAnteriores: $datosAnteriores,
            datosNuevos: $datosNuevos,
            origen: 'sireb',
            nivel: $nivel,
            actorTipo: 'webhook_sireb',
            actorNombre: 'SIREB / Recaudaciones',
            requestId: $requestId,
        );
    }

    public static function registrarMovil(
        string $tabla,
        string $registroId,
        string $accion,
        ?array $datosAnteriores = null,
        ?array $datosNuevos = null,
        ?string $actorNombre = null,
        string $nivel = 'info',
        ?string $requestId = null,
    ): Auditoria {
        return self::registrar(
            tabla: $tabla,
            registroId: $registroId,
            accion: $accion,
            usuarioId: null,
            datosAnteriores: $datosAnteriores,
            datosNuevos: $datosNuevos,
            origen: 'mobile_app',
            nivel: $nivel,
            actorTipo: 'ciudadano',
            actorNombre: $actorNombre ?? 'App Móvil Beni Digital',
            requestId: $requestId,
        );
    }

    public static function registrarIbare(
        string $registroId,
        string $accion,
        ?string $usuarioId = null,
        ?string $actorNombre = null,
        ?array $datosAnteriores = null,
        ?array $datosNuevos = null,
        string $nivel = 'info',
        ?string $requestId = null,
    ): Auditoria {
        return self::registrar(
            tabla: 'funcionarios',
            registroId: $registroId,
            accion: $accion,
            usuarioId: $usuarioId,
            datosAnteriores: $datosAnteriores,
            datosNuevos: $datosNuevos,
            origen: 'ibare',
            nivel: $nivel,
            actorTipo: 'oauth_ibare',
            actorNombre: $actorNombre ?? 'Ibare / Mamoré',
            requestId: $requestId,
        );
    }

    private static function detectarOrigenAutomatico(): string
    {
        if (app()->runningInConsole()) {
            return 'job';
        }

        $cliente = strtoupper((string) Request::header('X-Client-App', ''));
        if (str_contains($cliente, 'MOVIL') || str_contains($cliente, 'MOBILE') || str_contains($cliente, 'BENI-DIGITAL')) {
            return 'mobile_app';
        }

        if (Request::is('api/v1/admin/*')) {
            return 'web_admin';
        }

        if (Request::is('api/v1/public/*') || Request::is('api/v1/ciudadano/*')) {
            return 'web_public';
        }

        return 'sistema';
    }

    private static function resolverRequestId(): ?string
    {
        if (app()->runningInConsole()) {
            return null;
        }

        $headerId = Request::header('X-Request-Id');
        if (is_string($headerId) && $headerId !== '') {
            return $headerId;
        }

        $attrId = request()->attributes->get('request_id');
        if (is_string($attrId) && $attrId !== '') {
            return $attrId;
        }

        return (string) Str::uuid();
    }

    private static function sanitizar(?array $datos): ?array
    {
        if ($datos === null) {
            return null;
        }

        $limpio = [];
        foreach ($datos as $clave => $valor) {
            if (is_string($clave) && in_array(strtolower($clave), self::CLAVES_SENSIBLES, true)) {
                $limpio[$clave] = '[REDACTED]';
                continue;
            }

            $limpio[$clave] = is_array($valor) ? self::sanitizar($valor) : $valor;
        }

        return $limpio;
    }
}
