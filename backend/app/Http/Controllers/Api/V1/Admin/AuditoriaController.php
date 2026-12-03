<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Auditoria;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditoriaController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Auditoria::query()
            ->when($request->filled('tabla'), fn ($q) => $q->where('tabla', $request->string('tabla')))
            ->when($request->filled('registro_id'), fn ($q) => $q->where('registro_id', $request->string('registro_id')))
            ->when($request->filled('accion'), fn ($q) => $q->where('accion', 'ilike', '%'.$request->string('accion').'%'))
            ->when($request->filled('origen'), fn ($q) => $q->where('origen', $request->string('origen')))
            ->when($request->filled('nivel'), fn ($q) => $q->where('nivel', $request->string('nivel')))
            ->when($request->filled('actor_tipo'), fn ($q) => $q->where('actor_tipo', $request->string('actor_tipo')))
            ->when($request->filled('request_id'), fn ($q) => $q->where('request_id', $request->string('request_id')))
            ->when($request->filled('desde'), fn ($q) => $q->where('fecha', '>=', $request->date('desde')->startOfDay()))
            ->when($request->filled('hasta'), fn ($q) => $q->where('fecha', '<=', $request->date('hasta')->endOfDay()))
            ->orderByDesc('fecha')
            ->orderByDesc('id');

        $perPage = min(max((int) $request->integer('per_page', 25), 1), 100);

        return response()->json($query->paginate($perPage));
    }

    public function show(string $id): JsonResponse
    {
        $registro = Auditoria::findOrFail($id);

        return response()->json([
            'data' => $registro,
        ]);
    }
}
