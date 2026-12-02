import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useCiudadanoAuth } from '@/context/CiudadanoAuthProvider';
import { ciudadanoService, type Alumno } from '@/services/ciudadanoService';

export default function MiAsociacion() {
  const { ciudadano, logout } = useCiudadanoAuth();
  const [alumnos, setAlumnos] = useState<Alumno[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ ci: '', nombre_completo: '', fecha_nacimiento: '' });
  const [guardando, setGuardando] = useState(false);

  const esAsociacion = !!ciudadano?.es_asociacion;

  useEffect(() => {
    if (!esAsociacion) {
      setAlumnos([]);
      setError(null);
      return;
    }

    let cancelled = false;
    setCargando(true);
    setError(null);

    ciudadanoService
      .listarAlumnos()
      .then((lista) => {
        if (!cancelled) {
          setAlumnos(lista);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('No se pudo cargar la lista de alumnos.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCargando(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [esAsociacion]);

  if (!ciudadano) return null;
  const a = ciudadano.asociacion;

  const cargar = async () => {
    const lista = await ciudadanoService.listarAlumnos();
    setAlumnos(lista);
  };

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      await ciudadanoService.crearAlumno({
        ci: form.ci,
        nombre_completo: form.nombre_completo,
        fecha_nacimiento: form.fecha_nacimiento || undefined,
      });
      setForm({ ci: '', nombre_completo: '', fecha_nacimiento: '' });
      await cargar();
    } catch (err: any) {
      const data = err?.response?.data;
      const first = data?.errors ? Object.values(data.errors).flat()[0] : null;
      setError((first as string) ?? data?.message ?? 'No se pudo agregar el alumno.');
    } finally {
      setGuardando(false);
    }
  };

  const alternar = async (alumno: Alumno) => {
    setError(null);
    try {
      await ciudadanoService.desactivarAlumno(alumno.id, !alumno.activo);
      await cargar();
    } catch {
      setError('No se pudo cambiar el estado del alumno.');
    }
  };

  return (
    <div className="container mx-auto max-w-2xl px-4 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-teal-800 dark:text-teal-200">
          Mi asociación
        </h1>
        <Button variant="outline" size="sm" onClick={() => logout()}>
          Cerrar sesión
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">
            {ciudadano.nombre_completo} · CI {ciudadano.ci}
          </p>
          {esAsociacion && a ? (
            <div className="mt-4 space-y-1">
              <p className="font-semibold text-teal-800 dark:text-teal-200">{a.nombre}</p>
              <p className="text-sm text-muted-foreground">
                Tipo: {a.tipo ?? '—'} · Convenio {a.convenio_numero ?? 's/n'}
              </p>
              <p className="text-sm text-muted-foreground">
                Vigencia: {a.convenio_hasta ?? '—'} ·{' '}
                {a.vigente ? (
                  <span className="text-green-700 dark:text-green-400">vigente</span>
                ) : (
                  <span className="text-amber-700 dark:text-amber-400">vencido</span>
                )}
              </p>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              Tu cuenta no está vinculada a ninguna asociación con convenio
              vigente. El convenio lo otorga el GAD al dar de alta la asociación.
            </p>
          )}
        </CardContent>
      </Card>

      {esAsociacion && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg text-teal-800 dark:text-teal-200">
              Alumnos
            </CardTitle>
            <CardDescription>
              Cargá tu lista antes de ir a ventanilla. Al reservar, el
              funcionario elige quiénes asisten a cada franja.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={agregar} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="alumno-ci">CI del alumno</Label>
                <Input
                  id="alumno-ci"
                  value={form.ci}
                  onChange={(e) => setForm((f) => ({ ...f, ci: e.target.value }))}
                  inputMode="numeric"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="alumno-nombre">Nombre completo</Label>
                <Input
                  id="alumno-nombre"
                  value={form.nombre_completo}
                  onChange={(e) => setForm((f) => ({ ...f, nombre_completo: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="alumno-nacimiento">Fecha de nacimiento (opcional)</Label>
                <Input
                  id="alumno-nacimiento"
                  type="date"
                  value={form.fecha_nacimiento}
                  onChange={(e) => setForm((f) => ({ ...f, fecha_nacimiento: e.target.value }))}
                  max={new Date().toISOString().slice(0, 10)}
                />
              </div>
              <Button
                type="submit"
                disabled={guardando}
                className="bg-teal-700 hover:bg-teal-800 sm:col-span-2"
              >
                {guardando ? 'Agregando…' : 'Agregar alumno'}
              </Button>
            </form>

            {error && <p className="text-sm text-destructive">{error}</p>}

            {cargando ? (
              <p className="text-sm text-muted-foreground">Cargando…</p>
            ) : alumnos.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Todavía no cargaste alumnos.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {alumnos.map((al) => (
                  <li
                    key={al.id}
                    className={`flex items-center justify-between gap-3 py-2.5 px-2.5 transition-colors ${
                      al.activo
                        ? ''
                        : 'bg-amber-50/50 dark:bg-amber-950/15'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p
                          className={`truncate text-sm font-medium ${
                            al.activo
                              ? 'text-foreground'
                              : 'text-muted-foreground line-through'
                          }`}
                        >
                          {al.nombre_completo}
                        </p>
                        {al.activo ? (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                            Activo
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                            Inactivo
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        CI {al.ci}
                        {al.fecha_nacimiento ? ` · nace ${al.fecha_nacimiento}` : ''}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => alternar(al)}
                      className={
                        al.activo
                          ? 'shrink-0 border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/40'
                          : 'shrink-0 border-teal-600 bg-teal-50/70 font-medium text-teal-800 hover:bg-teal-100 hover:text-teal-900 dark:border-teal-700 dark:bg-teal-950/40 dark:text-teal-200 dark:hover:bg-teal-900/50'
                      }
                    >
                      {al.activo ? 'Desactivar' : 'Reactivar'}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
