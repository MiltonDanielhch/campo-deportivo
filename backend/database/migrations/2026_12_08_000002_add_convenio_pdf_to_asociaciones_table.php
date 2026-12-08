<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('asociaciones', function (Blueprint $table) {
            $table->string('convenio_pdf_path', 255)->nullable()->after('convenio_hasta');
            $table->string('convenio_pdf_nombre', 255)->nullable()->after('convenio_pdf_path');
        });
    }

    public function down(): void
    {
        Schema::table('asociaciones', function (Blueprint $table) {
            $table->dropColumn(['convenio_pdf_path', 'convenio_pdf_nombre']);
        });
    }
};
