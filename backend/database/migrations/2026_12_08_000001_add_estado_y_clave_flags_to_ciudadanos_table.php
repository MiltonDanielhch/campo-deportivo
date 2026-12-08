<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ciudadanos', function (Blueprint $table) {
            $table->boolean('activo')->default(true)->after('asociacion_id');
            $table->boolean('debe_cambiar_password')->default(false)->after('activo');
        });
    }

    public function down(): void
    {
        Schema::table('ciudadanos', function (Blueprint $table) {
            $table->dropColumn(['activo', 'debe_cambiar_password']);
        });
    }
};
