<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Http\Middleware\VerificaTokenOAuth;
use App\Models\Auditoria;
use App\Models\Funcionario;
use App\Models\Rol;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AuditoriaControllerTest extends TestCase
{
    use RefreshDatabase;

    private function crearFuncionarioConRol(string $nombreRol, array $permisos = []): Funcionario
    {
        $rol = Rol::firstOrCreate(
            ['nombre' => $nombreRol],
            [
                'descripcion' => 'Rol '.$nombreRol,
                'permisos' => $permisos,
            ]
        );

        $sufijo = Str::lower(Str::random(6));

        return Funcionario::create([
            'nombre_completo' => 'Usuario '.$sufijo,
            'ci' => (string) random_int(1000000, 9999999),
            'usuario' => 'user.'.$sufijo,
            'password_hash' => bcrypt('secret'),
            'rol_id' => $rol->id,
            'estado' => 'activo',
            'puede_login_local' => true,
        ]);
    }

    public function test_deniega_acceso_a_roles_sin_permiso(): void
    {
        $this->withoutMiddleware(VerificaTokenOAuth::class);

        $funcionarioControl = $this->crearFuncionarioConRol('funcionario_control', ['ocupacion.ver']);
        $adminReservas = $this->crearFuncionarioConRol('admin_reservas', ['reservas.gestionar']);

        $auditoria = Auditoria::create([
            'tabla' => 'solicitudes_reserva',
            'registro_id' => (string) Str::uuid(),
            'accion' => 'crear',
            'origen' => 'web_admin',
            'nivel' => 'info',
            'actor_tipo' => 'funcionario',
            'ip' => '127.0.0.1',
            'request_id' => (string) Str::uuid(),
            'datos_anteriores' => null,
            'datos_nuevos' => ['estado' => 'pendiente'],
        ]);

        $this->actingAs($funcionarioControl)
            ->getJson('/api/v1/admin/auditoria')
            ->assertStatus(403);

        $this->actingAs($adminReservas)
            ->getJson("/api/v1/admin/auditoria/{$auditoria->id}")
            ->assertStatus(403);
    }

    public function test_filtra_por_origen_nivel_y_request_id_y_muestra_detalle(): void
    {
        $this->withoutMiddleware(VerificaTokenOAuth::class);

        $admin = $this->crearFuncionarioConRol('admin_parametricas');
        $reqIdBuscado = (string) Str::uuid();

        $objetivo = Auditoria::create([
            'tabla' => 'tarifas_campo',
            'registro_id' => (string) Str::uuid(),
            'accion' => 'sincronizar_tarifa_sireb',
            'origen' => 'sireb',
            'nivel' => 'warning',
            'actor_tipo' => 'sistema',
            'ip' => '10.0.0.5',
            'request_id' => $reqIdBuscado,
            'datos_anteriores' => ['precio_por_hora' => 50],
            'datos_nuevos' => ['precio_por_hora' => 60],
        ]);

        Auditoria::create([
            'tabla' => 'solicitudes_reserva',
            'registro_id' => (string) Str::uuid(),
            'accion' => 'confirmar_cobro',
            'origen' => 'pagos',
            'nivel' => 'info',
            'actor_tipo' => 'ciudadano',
            'ip' => '192.168.1.10',
            'request_id' => (string) Str::uuid(),
            'datos_anteriores' => null,
            'datos_nuevos' => ['estado' => 'confirmada'],
        ]);

        $response = $this->actingAs($admin)
            ->getJson("/api/v1/admin/auditoria?origen=sireb&nivel=warning&request_id={$reqIdBuscado}")
            ->assertOk();

        $response->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $objetivo->id)
            ->assertJsonPath('data.0.origen', 'sireb')
            ->assertJsonPath('data.0.nivel', 'warning')
            ->assertJsonPath('data.0.request_id', $reqIdBuscado);

        $this->actingAs($admin)
            ->getJson("/api/v1/admin/auditoria/{$objetivo->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $objetivo->id)
            ->assertJsonPath('data.accion', 'sincronizar_tarifa_sireb')
            ->assertJsonPath('data.datos_nuevos.precio_por_hora', 60);
    }
}
