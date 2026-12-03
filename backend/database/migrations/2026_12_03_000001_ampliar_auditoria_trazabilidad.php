<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('auditoria', function (Blueprint $table) {
            $table->string('origen', 30)->default('sistema')->after('accion');
            $table->string('nivel', 15)->default('info')->after('origen');
            $table->string('actor_tipo', 30)->nullable()->after('usuario_id');
            $table->string('actor_nombre', 150)->nullable()->after('actor_tipo');
            $table->string('ip', 45)->nullable()->after('datos_nuevos');
            $table->string('request_id', 100)->nullable()->after('ip');

            $table->index('fecha');
            $table->index('origen');
            $table->index('nivel');
            $table->index('request_id');
        });
    }

    public function down(): void
    {
        Schema::table('auditoria', function (Blueprint $table) {
            $table->dropIndex(['fecha']);
            $table->dropIndex(['origen']);
            $table->dropIndex(['nivel']);
            $table->dropIndex(['request_id']);

            $table->dropColumn([
                'origen',
                'nivel',
                'actor_tipo',
                'actor_nombre',
                'ip',
                'request_id',
            ]);
        });
    }
};
