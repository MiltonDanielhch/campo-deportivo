<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Auditoria extends Model
{
    use HasUuids;

    protected $table = 'auditoria';
    public $incrementing = false;
    protected $keyType = 'string';
    public $timestamps = false;

    protected $fillable = [
        'tabla',
        'registro_id',
        'accion',
        'origen',
        'nivel',
        'usuario_id',
        'actor_tipo',
        'actor_nombre',
        'datos_anteriores',
        'datos_nuevos',
        'ip',
        'request_id',
    ];

    protected function casts(): array
    {
        return [
            'datos_anteriores' => 'array',
            'datos_nuevos' => 'array',
            'fecha' => 'datetime',
        ];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Funcionario::class, 'usuario_id');
    }
}
