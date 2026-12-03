<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
    use Illuminate\Support\Facades\Storage;
use Illuminate\Database\Eloquent\Casts\Attribute;
use App\Enums\ModalidadReservaCampo;
use App\Models\ArancelVariante;

class CampoDeportivo extends Model
{
    use HasUuids;

    protected $table = 'campos_deportivos';
    public $incrementing = false;
    protected $keyType = 'string';
    public $timestamps = false;

    protected $fillable = [
        'tipo_campo_id', 'codigo', 'nombre', 'direccion',
        'provincia', 'municipio',                                   // ← NUEVO
        'latitud', 'longitud', 'estado', 'imagen_url', 'hora_inicio_noche',
        'servicio_sireb_id', 'servicio_sireb_codigo', 'modalidad_reserva',
    ];

    protected function casts(): array
    {
        return [
            'latitud' => 'decimal:8',
            'longitud' => 'decimal:8',
            'creado_en' => 'datetime',
            'hora_inicio_noche' => 'string', // 'HH:MM:SS' sin parsear como datetime
            'modalidad_reserva' => ModalidadReservaCampo::class,
        ];
    }


    /**
     * La URL pública de la foto se calcula en runtime desde el path guardado.
     * Así cambiar el driver del disco (local → s3 → gcs) no requiere migrar la BD.
     *
     * Lectura híbrida: intenta S3 primero (config como en pagina-filament),
     * fallback a 'public' (fotos viejas). Así las fotos existentes siguen
     * funcionando sin re-subir.
     */
    protected function imagenUrl(): Attribute
    {
        return Attribute::make(
            get: function (?string $value) {
                if (! $value) {
                    return null;
                }

                $discoLectura = (string) config('filesystems.imagenes_campo_disk', 'public');

                // Si está configurado en S3, intentamos ahí primero
                if ($discoLectura === 's3' && env('AWS_ACCESS_KEY_ID')) {
                    try {
                        if (Storage::disk('s3')->exists($value)) {
                            return Storage::disk('s3')->url($value);
                        }
                    } catch (\Throwable) {
                        // S3 no disponible: fallback a local
                    }
                }

                // Fallback a disco 'public' (fotos viejas o config local)
                return Storage::disk('public')->url($value);
            },
        );
    }

    public function tipoCampo(): BelongsTo
    {
        return $this->belongsTo(TipoCampo::class, 'tipo_campo_id');
    }

    public function tarifas(): HasMany
    {
        return $this->hasMany(TarifaCampo::class, 'campo_id');
    }

    public function horariosAtencion(): HasMany
    {
        return $this->hasMany(HorarioAtencion::class, 'campo_id');
    }

    public function asignacionesFuncionario(): HasMany
    {
        return $this->hasMany(AsignacionFuncionario::class, 'campo_id');
    }

    public function reservas(): HasMany
    {
        return $this->hasMany(Reserva::class, 'campo_id');
    }

    public function funcionariosAsignados(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(
            Funcionario::class,
            'asignaciones_funcionario',
            'campo_id',
            'funcionario_id'
        ); // Sin withTimestamps()
    }

    public function piscinaTurnos(): HasMany
    {
        return $this->hasMany(PiscinaTurno::class, 'campo_id');
    }

    /**
     * Variantes arancelarias del campo (lado hijo de la relación).
     * Un campo con variantes activas es "padre de variantes": su precio no
     * vive en el campo sino en cada variante, y la grilla pública no puede
     * resolver un único precio (ver DisponibilidadService::calcularGrilla).
     */
    public function variantes(): HasMany
    {
        return $this->hasMany(ArancelVariante::class, 'campo_id');
    }
}
