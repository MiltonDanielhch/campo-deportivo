<?php
namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\TipoAsociacion;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreAsociacionRequest;
use App\Http\Requests\Admin\UpdateAsociacionRequest;
use App\Http\Resources\AsociacionResource;
use App\Models\Asociacion;
use App\Models\AsociacionAlumno;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use App\Models\Ciudadano;
use Illuminate\Support\Facades\Storage;

class AsociacionController extends Controller
{
    public function index(Request $r)
    {
        $q = Asociacion::query()->orderBy('nombre');
        if ($r->filled('buscar')) {
            $t = '%'.$r->input('buscar').'%';
            $q->where(fn ($x) => $x->where('nombre','ILIKE',$t)->orWhere('nit','ILIKE',$t)
                ->orWhere('responsable_ci','ILIKE',$t)->orWhere('responsable_nombre','ILIKE',$t));
        }
        if ($r->filled('tipo')) $q->where('tipo', $r->input('tipo'));
        return AsociacionResource::collection($q->paginate($r->input('per_page', 15)));
    }

    public function store(StoreAsociacionRequest $r)
    {
        $datos = $r->safe()->except(['convenio_pdf']);
        $a = Asociacion::create($datos);

        if ($r->hasFile('convenio_pdf')) {
            $archivo = $r->file('convenio_pdf');
            $ruta = $archivo->store('convenios', 'local');
            $a->convenio_pdf_path = $ruta;
            $a->convenio_pdf_nombre = $archivo->getClientOriginalName();
            $a->save();
        }

        $aFresh = $a->fresh();
        $this->resincronizarCiudadanoResponsable($aFresh?->responsable_ci);

        return (new AsociacionResource($aFresh))->response()->setStatusCode(201);
    }

    public function show(Asociacion $asociacion) { return new AsociacionResource($asociacion); }

    public function update(UpdateAsociacionRequest $r, Asociacion $asociacion)
    {
        $ciAnterior = $asociacion->getOriginal('responsable_ci');
        $datos = $r->safe()->except(['convenio_pdf', 'eliminar_convenio_pdf']);
        $asociacion->update($datos);

        if ($r->boolean('eliminar_convenio_pdf') && $asociacion->convenio_pdf_path) {
            Storage::disk('local')->delete($asociacion->convenio_pdf_path);
            $asociacion->convenio_pdf_path = null;
            $asociacion->convenio_pdf_nombre = null;
            $asociacion->save();
        }

        if ($r->hasFile('convenio_pdf')) {
            if ($asociacion->convenio_pdf_path) {
                Storage::disk('local')->delete($asociacion->convenio_pdf_path);
            }
            $archivo = $r->file('convenio_pdf');
            $ruta = $archivo->store('convenios', 'local');
            $asociacion->convenio_pdf_path = $ruta;
            $asociacion->convenio_pdf_nombre = $archivo->getClientOriginalName();
            $asociacion->save();
        }

        $asociacionFresh = $asociacion->fresh();

        if ($ciAnterior && $ciAnterior !== $asociacionFresh?->responsable_ci) {
            $this->resincronizarCiudadanoResponsable($ciAnterior);
        }
        $this->resincronizarCiudadanoResponsable($asociacionFresh?->responsable_ci);

        return new AsociacionResource($asociacionFresh);
    }

    public function descargarConvenio(Request $r, Asociacion $asociacion)
    {
        if (! $asociacion->convenio_pdf_path || ! Storage::disk('local')->exists($asociacion->convenio_pdf_path)) {
            return response()->json(['message' => 'La asociación no tiene un PDF de convenio adjunto.'], 404);
        }

        $nombreDescarga = $asociacion->convenio_pdf_nombre ?: "convenio-{$asociacion->id}.pdf";
        $disposicion = $r->boolean('download') ? 'attachment' : 'inline';

        return Storage::disk('local')->response($asociacion->convenio_pdf_path, $nombreDescarga, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "{$disposicion}; filename=\"{$nombreDescarga}\"",
        ]);
    }

    public function cambiarEstado(Request $r, Asociacion $asociacion)
    {
        $r->validate(['activo' => 'required|boolean']);
        $asociacion->update(['activo' => (bool) $r->input('activo')]);
        return new AsociacionResource($asociacion);
    }

    /** Pa' la ventanilla: siempre 200, asociacion|null (el dialog no trata "no es" como error). */
    public function porResponsable(string $ci)
    {
        $a = Asociacion::where('responsable_ci', $ci)->where('activo', true)->first();
        return response()->json(['asociacion' => $a ? new AsociacionResource($a) : null]);
    }

    /**
     * Buscador de asociado pa' la ventanilla (autocompletado del pagador):
     * matchea por CI o nombre del responsable, y por nombre o NIT de la
     * asociacion. Devuelve [] si la consulta tiene menos de 3 caracteres.
     *
     * NO filtra por activo: el operador debe poder ver tambien las inactivas o
     * sin convenio vigente y su estado (el front lo muestra con un badge). El
     * convenio solo se ofrece si esVigente(), igual que porResponsable.
     */
    public function buscar(Request $r): JsonResponse
    {
        $q = trim((string) $r->input('q', ''));

        if (mb_strlen($q) < 3) {
            return response()->json(['data' => []]);
        }

        $t = '%'.$q.'%';
        $asociaciones = Asociacion::query()
            ->where(fn ($x) => $x->where('nombre', 'ILIKE', $t)
                ->orWhere('nit', 'ILIKE', $t)
                ->orWhere('responsable_ci', 'ILIKE', $t)
                ->orWhere('responsable_nombre', 'ILIKE', $t))
            ->orderBy('nombre')
            ->limit(10)
            ->get();

        return AsociacionResource::collection($asociaciones)->response();
    }

    /**
     * [Fase 3] Alumnos ACTIVOS de una asociacion, pa' el multi-select de
     * ventanilla. Va bajo role:admin_parametricas|admin_reservas (mismo grupo
     * que porResponsable), no abierto a cualquier funcionario: son datos de
     * terceros (potencialmente menores).
     */
    public function alumnos(Asociacion $asociacion)
    {
        $alumnos = $asociacion->alumnos()
            ->where('activo', true)
            ->orderBy('nombre_completo')
            ->get(['id', 'ci', 'nombre_completo']);

        return response()->json(['data' => $alumnos]);
    }

    // ─── Fase 5: admin-fallback de alumnos (respaldo del presidente) ───
    // Espejo de AsociacionAlumnoController (ciudadano) con UNA diferencia de
    // fuente: asociacion_id sale del ROUTE PARAM validado por model binding
    // ($asociacion->id), no del token. Mismas defensas: asociacion_id fuera
    // de fillable (set por propiedad), scope where(asociacion_id)->findOrFail
    // (404 sin leakage de otra asociacion), CI unico por asociacion, sin
    // destroy (desactivar via /estado). NO filtra vigencia de la asociacion:
    // el GAD prepara la proxima temporada antes de reactivar; cargar alumnos
    // en una inactiva no da convenio (el descuento se valida al reservar via
    // AsociacionVigenteResolver, no aqui).

    /** Read de gestion: TODOS los alumnos (activos e inactivos) con fecha. */
    public function alumnosGestion(Asociacion $asociacion): JsonResponse
    {
        $alumnos = $asociacion->alumnos()
            ->orderBy('nombre_completo')
            ->get()
            ->map(fn (AsociacionAlumno $a) => $this->serializarAlumno($a));

        return response()->json(['data' => $alumnos]);
    }

    public function storeAlumno(Request $r, Asociacion $asociacion): JsonResponse
    {
        $aid = $asociacion->id;

        $v = $r->validate([
            'ci' => [
                'required', 'string', 'max:20', 'regex:/^[0-9]+$/',
                Rule::unique('asociacion_alumnos', 'ci')->where('asociacion_id', $aid),
            ],
            'nombre_completo' => ['required', 'string', 'max:120'],
            'fecha_nacimiento' => ['nullable', 'date', 'before_or_equal:today'],
        ]);

        $alumno = new AsociacionAlumno();
        $alumno->asociacion_id = $aid;
        $alumno->ci = $v['ci'];
        $alumno->nombre_completo = $v['nombre_completo'];
        $alumno->fecha_nacimiento = $v['fecha_nacimiento'] ?? null;
        $alumno->save();
        $alumno->refresh();

        return response()->json(['data' => $this->serializarAlumno($alumno)], 201);
    }

    public function updateAlumno(Request $r, Asociacion $asociacion, string $alumno): JsonResponse
    {
        $aid = $asociacion->id;

        // Scoped: si el id es de otra asociacion, 404 sin cargar la fila ajena.
        $modelo = AsociacionAlumno::where('asociacion_id', $aid)->findOrFail($alumno);

        $v = $r->validate([
            'ci' => [
                'required', 'string', 'max:20', 'regex:/^[0-9]+$/',
                Rule::unique('asociacion_alumnos', 'ci')->where('asociacion_id', $aid)->ignore($modelo->id),
            ],
            'nombre_completo' => ['required', 'string', 'max:120'],
            'fecha_nacimiento' => ['nullable', 'date', 'before_or_equal:today'],
        ]);

        // asociacion_id intocable: no esta en fillable y no se toca aca.
        $modelo->ci = $v['ci'];
        $modelo->nombre_completo = $v['nombre_completo'];
        $modelo->fecha_nacimiento = $v['fecha_nacimiento'] ?? null;
        $modelo->save();

        return response()->json(['data' => $this->serializarAlumno($modelo)]);
    }

    public function cambiarEstadoAlumno(Request $r, Asociacion $asociacion, string $alumno): JsonResponse
    {
        $aid = $asociacion->id;
        $modelo = AsociacionAlumno::where('asociacion_id', $aid)->findOrFail($alumno);

        $r->validate(['activo' => 'required|boolean']);
        $modelo->activo = (bool) $r->input('activo');
        $modelo->save();

        return response()->json(['data' => $this->serializarAlumno($modelo)]);
    }

    /** Mismo shape que el ciudadano (incluye fecha_nacimiento pa' editar). */
    private function serializarAlumno(AsociacionAlumno $a): array
    {
        return [
            'id' => $a->id,
            'ci' => $a->ci,
            'nombre_completo' => $a->nombre_completo,
            'fecha_nacimiento' => $a->fecha_nacimiento?->toDateString(),
            'activo' => $a->activo,
        ];
    }

    /**
     * Buscador de ciudadanos registrados para autocompletar al responsable
     * en el alta/edición de asociaciones (por CI o nombre_completo).
     */
    public function buscarCiudadanos(Request $r): JsonResponse
    {
        $q = trim((string) $r->input('q', ''));

        if (mb_strlen($q) < 2) {
            return response()->json(['data' => []]);
        }

        $t = '%'.$q.'%';

        $ciudadanos = Ciudadano::query()
            ->where(fn ($x) => $x->where('ci', 'ILIKE', $t)
                ->orWhere('nombre_completo', 'ILIKE', $t))
            ->orderBy('nombre_completo')
            ->limit(10)
            ->get(['id', 'ci', 'nombre_completo', 'telefono', 'es_asociacion', 'asociacion_id']);

        return response()->json(['data' => $ciudadanos]);
    }

    private function resincronizarCiudadanoResponsable(?string $ci): void
    {
        if (! $ci) {
            return;
        }

        $ciudadano = Ciudadano::where('ci', trim($ci))->first();
        if (! $ciudadano) {
            return;
        }

        $asociacion = app(\App\Services\AsociacionVigenteResolver::class)->porCi($ciudadano->ci);
        $ciudadano->es_asociacion = $asociacion !== null;
        $ciudadano->asociacion_id = $asociacion?->id;
        $ciudadano->save();
    }
}
