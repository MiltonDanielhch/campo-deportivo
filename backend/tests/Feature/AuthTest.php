<?php

namespace Tests\Feature;

use Tests\TestCase;

class AuthTest extends TestCase
{
    public function test_logout_cierra_la_sesion(): void
    {
        $this->withSession([
            'oauth_state' => 'estado-de-prueba',
        ])
            ->postJson('/api/v1/auth/logout')
            ->assertOk()
            ->assertJsonPath('message', 'Sesion cerrada');
    }
}
