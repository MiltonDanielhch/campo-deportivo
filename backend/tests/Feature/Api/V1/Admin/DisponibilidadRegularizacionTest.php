<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Models\CampoDeportivo;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DisponibilidadRegularizacionTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_puede_consultar_disponibilidad_de_ayer(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 12, 20, 15, 0, 0, 'America/La_Paz'));

        $admin = User::factory()->create(); // ajusta rol/permiso según tu auth
        $campo = CampoDeportivo::factory()->create();

        $ayer = Carbon::now('America/La_Paz')->subDay()->toDateString();

        $this->actingAs($admin)
            ->getJson("/api/v1/admin/campos/{$campo->id}/disponibilidad-regularizacion?fecha={$ayer}")
            ->assertOk()
            ->assertJsonPath('data.fecha', $ayer);
    }

    public function test_endpoint_publico_sigue_rechazando_fecha_pasada_con_422(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 12, 20, 15, 0, 0, 'America/La_Paz'));

        $campo = CampoDeportivo::factory()->create();
        $ayer = Carbon::now('America/La_Paz')->subDay()->toDateString();

        $this->getJson("/api/v1/public/campos/{$campo->id}/disponibilidad?fecha={$ayer}")
            ->assertStatus(422);
    }
}
