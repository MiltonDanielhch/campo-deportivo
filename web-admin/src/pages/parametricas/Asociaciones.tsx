import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Building2,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import { asociacionesService } from '@/services/asociacionesService';
import type {
  Asociacion,
  AsociacionPayload,
  CiudadanoResumen,
  TipoAsociacion,
} from '@/types/asociaciones';
import DialogAlumnosAsociacion from '@/components/parametricas/DialogAlumnosAsociacion';

const TIPOS: { value: TipoAsociacion; label: string }[] = [
  { value: 'departamental', label: 'Departamental' },
  { value: 'municipal', label: 'Municipal' },
];

const vacio = (): AsociacionPayload => ({
  nit: '',
  nombre: '',
  tipo: null,
  convenio_numero: null,
  convenio_desde: null,
  convenio_hasta: null,
  responsable_nombre: '',
  responsable_ci: '',
  responsable_telefono: null,
});

type ErroresForm = Partial<Record<keyof AsociacionPayload, string>>;

export default function Asociaciones() {
  const [lista, setLista] = useState<Asociacion[]>([]);
  const [cargando, setCargando] = useState(false);
  const [buscar, setBuscar] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<string>('todos');

  const [open, setOpen] = useState(false);
  const [editando, setEditando] = useState<Asociacion | null>(null);
  const [form, setForm] = useState<AsociacionPayload>(vacio());
  const [archivoPdf, setArchivoPdf] = useState<File | null>(null);
  const [eliminarPdf, setEliminarPdf] = useState(false);
  const [abriendoPdfId, setAbriendoPdfId] = useState<string | null>(null);
  const [errores, setErrores] = useState<ErroresForm>({});
  const [guardando, setGuardando] = useState(false);

  // Buscador de ciudadanos registrados para autocompletar responsable
  const [queryCiudadano, setQueryCiudadano] = useState('');
  const [resultadosCiudadanos, setResultadosCiudadanos] = useState<CiudadanoResumen[]>([]);
  const [buscandoCiudadano, setBuscandoCiudadano] = useState(false);
  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const [ciudadanoVinculado, setCiudadanoVinculado] = useState<CiudadanoResumen | null>(null);
  const buscadorRef = useRef<HTMLDivElement>(null);

  const [alumnosOpen, setAlumnosOpen] = useState(false);
  const [alumnosAsociacion, setAlumnosAsociacion] = useState<Asociacion | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await asociacionesService.listar({
        buscar: buscar.trim() || undefined,
        tipo: filtroTipo !== 'todos' ? filtroTipo : undefined,
        per_page: 50,
      });
      setLista(res.data ?? []);
    } catch {
      toast.error('No se pudo cargar el listado de asociaciones.');
      setLista([]);
    } finally {
      setCargando(false);
    }
  }, [buscar, filtroTipo]);

  useEffect(() => {
    const t = setTimeout(cargar, 300); // debounce barato del buscador
    return () => clearTimeout(t);
  }, [cargar]);

  // Búsqueda con debounce de ciudadanos registrados dentro del modal
  useEffect(() => {
    if (!open) return;
    const term = queryCiudadano.trim();
    if (term.length < 2) {
      setResultadosCiudadanos([]);
      setBuscandoCiudadano(false);
      return;
    }

    let cancelado = false;
    setBuscandoCiudadano(true);
    const t = setTimeout(async () => {
      try {
        const items = await asociacionesService.buscarCiudadanos(term);
        if (!cancelado) {
          setResultadosCiudadanos(items ?? []);
          setDropdownAbierto(true);
        }
      } catch {
        if (!cancelado) {
          setResultadosCiudadanos([]);
        }
      } finally {
        if (!cancelado) {
          setBuscandoCiudadano(false);
        }
      }
    }, 250);

    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, [queryCiudadano, open]);

  // Cerrar dropdown de ciudadanos al hacer clic fuera
  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (buscadorRef.current && !buscadorRef.current.contains(e.target as Node)) {
        setDropdownAbierto(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const resetBuscadorCiudadano = () => {
    setQueryCiudadano('');
    setResultadosCiudadanos([]);
    setDropdownAbierto(false);
    setCiudadanoVinculado(null);
  };

  const abrirNueva = () => {
    setEditando(null);
    setForm(vacio());
    setArchivoPdf(null);
    setEliminarPdf(false);
    setErrores({});
    resetBuscadorCiudadano();
    setOpen(true);
  };

  const abrirEditar = (a: Asociacion) => {
    setEditando(a);
    setForm({
      nit: a.nit,
      nombre: a.nombre,
      tipo: a.tipo,
      convenio_numero: a.convenio_numero,
      convenio_desde: a.convenio_desde,
      convenio_hasta: a.convenio_hasta,
      responsable_nombre: a.responsable_nombre,
      responsable_ci: a.responsable_ci,
      responsable_telefono: a.responsable_telefono,
    });
    setArchivoPdf(null);
    setEliminarPdf(false);
    setErrores({});
    resetBuscadorCiudadano();
    setOpen(true);
  };

  const handleSeleccionPdf = (file: File | null) => {
    if (!file) {
      setArchivoPdf(null);
      return;
    }
    const esPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!esPdf) {
      toast.error('Solo se permiten archivos en formato PDF (.pdf).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('El PDF no puede superar los 10 MB.');
      return;
    }
    setArchivoPdf(file);
    setEliminarPdf(false);
  };

  const verPdfAsociacion = async (a: Asociacion) => {
    setAbriendoPdfId(a.id);
    try {
      const blob = await asociacionesService.obtenerPdfConvenioBlob(a.id);
      const pdfBlob =
        blob.type === 'application/pdf'
          ? blob
          : new Blob([blob], { type: 'application/pdf' });
      const url = URL.createObjectURL(pdfBlob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      toast.error('No se pudo abrir el PDF del convenio.');
    } finally {
      setAbriendoPdfId(null);
    }
  };

  const set = <K extends keyof AsociacionPayload>(k: K, v: AsociacionPayload[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errores[k]) {
      setErrores((prev) => ({ ...prev, [k]: undefined }));
    }
  };

  const seleccionarCiudadano = (c: CiudadanoResumen) => {
    setForm((f) => ({
      ...f,
      responsable_nombre: c.nombre_completo,
      responsable_ci: c.ci,
      responsable_telefono: c.telefono ?? null,
    }));
    setErrores((prev) => ({
      ...prev,
      responsable_nombre: undefined,
      responsable_ci: undefined,
      responsable_telefono: undefined,
    }));
    setCiudadanoVinculado(c);
    setQueryCiudadano(`${c.nombre_completo} (CI ${c.ci})`);
    setDropdownAbierto(false);
  };

  const validar = (): boolean => {
    const e: ErroresForm = {};
    if (!form.nit.trim()) e.nit = 'NIT obligatorio.';
    if (!form.nombre.trim()) e.nombre = 'Nombre obligatorio.';
    if (!form.responsable_nombre.trim()) e.responsable_nombre = 'Responsable obligatorio.';
    if (!form.responsable_ci.trim()) e.responsable_ci = 'CI del responsable obligatorio.';
    if (form.convenio_desde && form.convenio_hasta && form.convenio_hasta < form.convenio_desde)
      e.convenio_hasta = 'El fin no puede ser antes del inicio.';
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  const guardar = async () => {
    if (!validar()) return;
    setGuardando(true);
    try {
      const payloadConArchivo: AsociacionPayload = {
        ...form,
        convenio_pdf: archivoPdf,
        eliminar_convenio_pdf: eliminarPdf,
      };

      if (editando) {
        await asociacionesService.actualizar(editando.id, payloadConArchivo);
        toast.success('Asociación actualizada.');
      } else {
        await asociacionesService.crear(payloadConArchivo);
        toast.success('Asociación dada de alta.');
      }
      setOpen(false);
      await cargar();
    } catch (err: any) {
      // El backend manda 422 con errors.{campo} (Laravel FormRequest).
      const fields = err?.response?.data?.errors as Record<string, string[]> | undefined;
      if (fields) {
        const e: ErroresForm = {};
        (Object.keys(fields) as (keyof AsociacionPayload)[]).forEach((k) => {
          if (fields[k]?.[0]) e[k] = fields[k][0];
        });
        setErrores(e);
        toast.error('Revisá los campos marcados.');
      } else {
        toast.error(err?.response?.data?.message ?? 'No se pudo guardar la asociación.');
      }
    } finally {
      setGuardando(false);
    }
  };

  const toggleActivo = async (a: Asociacion) => {
    try {
      await asociacionesService.cambiarEstado(a.id, !a.activo);
      toast.success(a.activo ? 'Asociación inhabilitada.' : 'Asociación reactivada.');
      await cargar();
    } catch {
      toast.error('No se pudo cambiar el estado.');
    }
  };

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Building2 className="size-6 text-teal-600" />
            Asociaciones con convenio
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Alta de asociaciones, su tipo (departamental / municipal), vigencia de convenio y
            responsable que reserva. El tipo define qué tarifa de convenio se aplica en ventanilla.
          </p>
        </div>
        <Button onClick={abrirNueva}>
          <Plus className="mr-2 size-4" /> Nueva asociación
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            placeholder="Buscar por nombre, NIT o responsable…"
            className="pl-8"
          />
        </div>
        <Select value={filtroTipo} onValueChange={setFiltroTipo}>
          <SelectTrigger className="w-44" aria-label="Filtrar por tipo">
            <span className="text-left">
              {filtroTipo === 'todos'
                ? 'Todos los tipos'
                : TIPOS.find((t) => t.value === filtroTipo)?.label ?? filtroTipo}
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos los tipos</SelectItem>
            {TIPOS.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-xl border bg-card">
        {cargando ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Cargando…
          </div>
        ) : lista.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            Sin asociaciones que mostrar. Dad de alta la primera con «Nueva asociación».
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Asociación</TableHead>
                <TableHead>NIT</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Responsable</TableHead>
                <TableHead>Convenio</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lista.map((a) => (
                <TableRow key={a.id} className={!a.activo ? 'opacity-60' : ''}>
                  <TableCell className="font-medium">{a.nombre}</TableCell>
                  <TableCell className="font-mono text-xs">{a.nit}</TableCell>
                  <TableCell>
                    {a.tipo ? (
                      <Badge variant="secondary" className="capitalize">
                        {a.tipo}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="block text-sm">{a.responsable_nombre}</span>
                    <span className="block font-mono text-xs text-muted-foreground">
                      CI {a.responsable_ci}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="block text-xs">
                      {a.convenio_numero ? `N.º ${a.convenio_numero}` : 'sin n.º'}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {a.convenio_desde ?? '—'} → {a.convenio_hasta ?? '—'}
                    </span>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <Badge
                        variant={a.vigente ? 'default' : 'outline'}
                        className="text-[10px]"
                      >
                        {a.vigente ? 'vigente' : 'vencido/sin fecha'}
                      </Badge>
                      {a.tiene_convenio_pdf && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-5 px-1.5 text-[10px]"
                          disabled={abriendoPdfId === a.id}
                          onClick={() => verPdfAsociacion(a)}
                          title={a.convenio_pdf_nombre ?? 'Ver PDF del convenio'}
                        >
                          {abriendoPdfId === a.id ? (
                            <Loader2 className="mr-1 size-3 animate-spin" />
                          ) : (
                            <FileText className="mr-1 size-3 text-rose-600" />
                          )}
                          PDF
                        </Button>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={a.activo ? 'default' : 'secondary'}>
                      {a.activo ? 'activa' : 'inhabilitada'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setAlumnosAsociacion(a);
                          setAlumnosOpen(true);
                        }}
                        aria-label="Gestionar alumnos"
                      >
                        <Users className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => abrirEditar(a)} aria-label="Editar">
                        <Pencil className="size-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => toggleActivo(a)}>
                        {a.activo ? 'Inhabilitar' : 'Reactivar'}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] w-full overflow-y-auto" style={{ maxWidth: '40rem' }}>
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar asociación' : 'Nueva asociación'}</DialogTitle>
            <DialogDescription>
              El tipo (departamental / municipal) es lo que después empareja la variante de convenio
              en ventanilla. Dejalo vacío si la asociación está registrada pero aún sin convenio.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Nombre de la asociación *</Label>
              <Input value={form.nombre} onChange={(e) => set('nombre', e.target.value)} />
              {errores.nombre && <p className="text-xs text-destructive">{errores.nombre}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>NIT *</Label>
              <Input value={form.nit} onChange={(e) => set('nit', e.target.value)} />
              {errores.nit && <p className="text-xs text-destructive">{errores.nit}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Tipo de convenio</Label>
              <Select
                value={form.tipo ?? 'ninguno'}
                onValueChange={(v) => set('tipo', v === 'ninguno' ? null : (v as TipoAsociacion))}
              >
                <SelectTrigger aria-label="Tipo">
                  <span className="text-left">
                    {form.tipo ? TIPOS.find((t) => t.value === form.tipo)?.label : 'Sin tipo'}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ninguno">Sin tipo</SelectItem>
                  {TIPOS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <p className="text-sm font-semibold">Convenio</p>
            </div>
            <div className="space-y-1.5">
              <Label>N.º de convenio</Label>
              <Input
                value={form.convenio_numero ?? ''}
                onChange={(e) => set('convenio_numero', e.target.value || null)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>Desde</Label>
                <Input
                  type="date"
                  value={form.convenio_desde ?? ''}
                  onChange={(e) => set('convenio_desde', e.target.value || null)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Hasta</Label>
                <Input
                  type="date"
                  value={form.convenio_hasta ?? ''}
                  onChange={(e) => set('convenio_hasta', e.target.value || null)}
                />
                {errores.convenio_hasta && (
                  <p className="text-xs text-destructive">{errores.convenio_hasta}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="convenio-pdf-input">Documento de convenio (PDF, máx. 10 MB)</Label>
              <Input
                id="convenio-pdf-input"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => handleSeleccionPdf(e.target.files?.[0] ?? null)}
              />
              {archivoPdf && (
                <div className="flex items-center justify-between rounded-md border bg-muted/40 px-2.5 py-1.5 text-xs">
                  <span className="truncate font-medium">{archivoPdf.name}</span>
                  <button
                    type="button"
                    onClick={() => setArchivoPdf(null)}
                    className="ml-2 text-muted-foreground hover:text-foreground"
                  >
                    Quitar
                  </button>
                </div>
              )}
              {!archivoPdf && editando?.tiene_convenio_pdf && !eliminarPdf && (
                <div className="flex items-center justify-between rounded-md border bg-muted/40 px-2.5 py-1.5 text-xs">
                  <span className="flex items-center gap-1.5 truncate">
                    <FileText className="size-3.5 text-rose-600" />
                    <span className="truncate">
                      {editando.convenio_pdf_nombre ?? 'Convenio adjunto.pdf'}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => verPdfAsociacion(editando)}
                      className="text-teal-600 hover:underline"
                    >
                      Ver PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => setEliminarPdf(true)}
                      className="inline-flex items-center gap-1 text-destructive hover:underline"
                    >
                      <Trash2 className="size-3" /> Quitar PDF
                    </button>
                  </div>
                </div>
              )}
              {eliminarPdf && (
                <p className="text-xs text-amber-600">
                  Se eliminará el PDF actual al guardar los cambios.
                </p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">Responsable que reserva</p>
                {ciudadanoVinculado && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    <UserCheck className="size-3" />
                    Cuenta ciudadana: CI {ciudadanoVinculado.ci}
                  </span>
                )}
              </div>
            </div>

            <div ref={buscadorRef} className="relative space-y-1.5 sm:col-span-2">
              <Label className="flex items-center gap-1.5">
                <Search className="size-3.5 text-muted-foreground" />
                Buscar ciudadano registrado (CI o nombre)
              </Label>
              <div className="relative">
                <Input
                  value={queryCiudadano}
                  onChange={(e) => {
                    setQueryCiudadano(e.target.value);
                    if (ciudadanoVinculado) setCiudadanoVinculado(null);
                  }}
                  onFocus={() => {
                    if (resultadosCiudadanos.length > 0) setDropdownAbierto(true);
                  }}
                  placeholder="Ej: 98765432 o Sandra Justiniano — o cargá los datos abajo"
                  className="pr-14"
                  aria-label="Buscar ciudadano registrado por CI o nombre"
                />
                <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                  {buscandoCiudadano && (
                    <Loader2 className="size-4 animate-spin text-muted-foreground" />
                  )}
                  {queryCiudadano && (
                    <button
                      type="button"
                      onClick={resetBuscadorCiudadano}
                      className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      aria-label="Limpiar búsqueda de ciudadano"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {dropdownAbierto && queryCiudadano.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-56 overflow-y-auto rounded-md border bg-background p-1 shadow-md">
                  {resultadosCiudadanos.length === 0 ? (
                    <p className="px-2.5 py-2 text-xs text-muted-foreground">
                      {buscandoCiudadano
                        ? 'Buscando ciudadanos…'
                        : 'Sin ciudadanos registrados con ese dato. Podés completar los campos manualmente.'}
                    </p>
                  ) : (
                    resultadosCiudadanos.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => seleccionarCiudadano(c)}
                        className="flex w-full flex-col gap-0.5 rounded-sm px-2.5 py-1.5 text-left text-sm hover:bg-muted"
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium">{c.nombre_completo}</span>
                          {c.es_asociacion && (
                            <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              Ya vinculado
                            </span>
                          )}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          CI {c.ci}
                          {c.telefono ? ` · Tel ${c.telefono}` : ''}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Nombre *</Label>
              <Input
                value={form.responsable_nombre}
                onChange={(e) => set('responsable_nombre', e.target.value)}
              />
              {errores.responsable_nombre && (
                <p className="text-xs text-destructive">{errores.responsable_nombre}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>CI *</Label>
              <Input value={form.responsable_ci} onChange={(e) => set('responsable_ci', e.target.value)} />
              {errores.responsable_ci && (
                <p className="text-xs text-destructive">{errores.responsable_ci}</p>
              )}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Teléfono</Label>
              <Input
                value={form.responsable_telefono ?? ''}
                onChange={(e) => set('responsable_telefono', e.target.value || null)}
              />
              <p className="text-[11px] text-muted-foreground">
                El CI del responsable es la identidad con la que el sistema reconoce el convenio al
                crear la reserva (gate por CI + variante de convenio en ventanilla).
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={guardando}>
              Cancelar
            </Button>
            <Button onClick={guardar} disabled={guardando}>
              {guardando && <Loader2 className="mr-2 size-4 animate-spin" />}
              {editando ? 'Guardar cambios' : 'Dar de alta'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <DialogAlumnosAsociacion
        asociacion={alumnosAsociacion}
        open={alumnosOpen}
        onOpenChange={setAlumnosOpen}
      />
    </div>
  );
}
