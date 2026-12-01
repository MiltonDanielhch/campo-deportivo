<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Http\Middleware\VerificaTokenOAuth;
use App\Models\ArancelVariante;
use App\Models\CampoDeportivo;
use App\Models\Funcionario;
use App\Models\Rol;
use App\Models\TipoCampo;
use App\Services\CatalogoSirebService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Mockery;
use Tests\TestCase;

class CatalogoSirebControllerTest extends TestCase
{
    use RefreshDatabase;

    public function test_index_unifica_vinculos_directos_por_variante_y_contadores(): void
    {
        $rol = Rol::firstOrCreate(
            ['nombre' => 'admin_parametricas'],
            [
                'descripcion' => 'Administrador de paramétricas',
                'permisos' => ['*'],
            ]
        );

        $funcionario = Funcionario::create([
            'nombre_completo' => 'Admin Test',
            'ci' => '1234567',
            'usuario' => 'admin.test',
            'password_hash' => bcrypt('secret'),
            'rol_id' => $rol->id,
            'estado' => 'activo',
            'puede_login_local' => true,
        ]);

        $this->withoutMiddleware(VerificaTokenOAuth::class);

        $tipo = TipoCampo::create(['nombre' => 'Polideportivo', 'estado' => 'activo']);

        $idDirecto = (string) Str::uuid();
        $idVariante = (string) Str::uuid();
        $idSinVincular = (string) Str::uuid();

        $campoDirecto = CampoDeportivo::create([
            'tipo_campo_id' => $tipo->id,
            'codigo' => 'CD-DIR-01',
            'nombre' => 'Cancha Directa',
            'direccion' => 'Av. Principal',
            'latitud' => -14.84,
            'longitud' => -64.90,
            'estado' => 'activo',
            'servicio_sireb_id' => $idDirecto,
            'servicio_sireb_codigo' => 'SEDEDE-001',
        ]);

        $campoVariante = CampoDeportivo::create([
            'tipo_campo_id' => $tipo->id,
            'codigo' => 'PAL-01',
            'nombre' => 'Coliseo / Palacio',
            'direccion' => 'Av. Ganadera',
            'latitud' => -14.84,
            'longitud' => -64.90,
            'estado' => 'activo',
        ]);

        ArancelVariante::create([
            'campo_id' => $campoVariante->id,
            'codigo' => 'CONV-MUNI',
            'nombre' => 'Convenio Municipal',
            'tipo_uso' => 'asociacion',
            'unidad_medida' => 'hora',
            'servicio_sireb_id' => $idVariante,
            'servicio_sireb_codigo' => 'SEDEDE-002',
            'visible_publico' => false,
            'activo' => true,
            'orden' => 1,
        ]);

        $catalogoMock = [
            [
                'id' => $idDirecto,
                'codigo' => 'SEDEDE-001',
                'nombre' => 'Alquiler Cancha Directa',
                'estado' => 'ACTIVO',
                'tarifario' => 'liquidable',
                'tarifas' => [['monto' => 100]],
            ],
            [
                'id' => $idVariante,
                'codigo' => 'SEDEDE-002',
                'nombre' => 'Servicio Variante Palacio',
                'estado' => 'ACTIVO',
                'tarifario' => 'liquidable',
                'tarifas' => [['monto' => 80]],
            ],
            [
                'id' => $idSinVincular,
                'codigo' => 'SEDEDE-999',
                'nombre' => 'Servicio Sin Vincular',
                'estado' => 'ACTIVO',
                'tarifario' => 'liquidable',
                'tarifas' => [['monto' => 50]],
            ],
        ];

        $serviceMock = Mockery::mock(CatalogoSirebService::class);
        $serviceMock->shouldReceive('catalogoCacheado')->once()->andReturn($catalogoMock);
        $serviceMock->shouldReceive('ultimaActualizacion')->once()->andReturn('2026-12-01T10:00:00-04:00');
        $this->app->instance(CatalogoSirebService::class, $serviceMock);

        $response = $this->actingAs($funcionario)->getJson('/api/v1/admin/catalogo-sireb/campos');

        $response->assertStatus(200)
            ->assertJsonPath('meta.total_servicios', 3)
            ->assertJsonPath('meta.vinculados', 2)
            ->assertJsonPath('meta.vinculados_directos', 1)
            ->assertJsonPath('meta.vinculados_por_variante', 1)
            ->assertJsonPath('meta.sin_vincular', 1);

        $items = collect($response->json('data'))->keyBy('sireb.codigo');

        $this->assertEquals('vinculado', $items['SEDEDE-001']['vinculacion']);
        $this->assertEquals('directo', $items['SEDEDE-001']['tipo_vinculacion']);
        $this->assertEquals($campoDirecto->id, $items['SEDEDE-001']['campo_local']['id']);

        $this->assertEquals('vinculado', $items['SEDEDE-002']['vinculacion']);
        $this->assertEquals('variante', $items['SEDEDE-002']['tipo_vinculacion']);
        $this->assertEquals($campoVariante->id, $items['SEDEDE-002']['campo_local']['id']);

        $this->assertEquals('sin_vincular', $items['SEDEDE-999']['vinculacion']);
        $this->assertNull($items['SEDEDE-999']['campo_local']);
    }
}
