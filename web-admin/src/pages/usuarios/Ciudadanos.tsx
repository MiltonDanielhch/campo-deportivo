import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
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

import { ciudadanosService } from '@/services/ciudadanosService';
import { asociacionesService } from '@/services/asociacionesService';
import type { CiudadanoAdmin } from '@/types/ciudadanos';
import type { Asociacion } from '@/types/asociaciones';

function generarClaveTemporal(longitud = 10): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#';
  let out = '';
  for (let i = 0; i < longitud; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

export default function CiudadanosPage() {
  const [lista, setLista] = useState<CiudadanoAdmin[]>([]);
  const [asociaciones, setAsociaciones] = useState<Asociacion[]>([]);
  const [cargando, setCargando] = useState(false);

  const [buscar, setBuscar] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'activos' | 'inactivos'>('todos');
  const [filtroVinculo, setFiltroVinculo] = useState<
    'todos' | 'con_asociacion' | 'sin_asociacion'
  >('todos');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  // Modal crear / editar
  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<CiudadanoAdmin | null>(null);
  const [ci, setCi] = useState('');
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [telefono, setTelefono] = useState('');
  const [password, setPassword] = useState('');
  const [asociacionId, setAsociacionId] = useState<string>('ninguna');
  const [guardando, setGuardando] = useState(false);

  // Modal reset contraseña
  const [passOpen, setPassOpen] = useState(false);
  const [passTarget, setPassTarget] = useState<CiudadanoAdmin | null>(null);
  const [nuevaPass, setNuevaPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [forzarCambio, setForzarCambio] = useState(false);
  const [guardandoPass, setGuardandoPass] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const cargarAsociaciones = useCallback(async () => {
    try {
      const res = await asociacionesService.listar({ per_page: 100 });
      setAsociaciones(res.data ?? []);
    } catch {
      // No bloquear si falla el catálogo auxiliar
    }
  }, []);

  useEffect(() => {
    cargarAsociaciones();
  }, [cargarAsociaciones]);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await ciudadanosService.listar({
        buscar: buscar.trim() || undefined,
        estado: filtroEstado,
        vinculo: filtroVinculo,
        page,
        per_page: 20,
      });
      setLista(res.data ?? []);
      setLastPage(res.meta?.last_page ?? 1);
      setTotal(res.meta?.total ?? res.data?.length ?? 0);
    } catch {
      toast.error('No se pudo cargar el listado de ciudadanos.');
      setLista([]);
    } finally {
      setCargando(false);
    }
  }, [buscar, filtroEstado, filtroVinculo, page]);

  useEffect(() => {
    const t = setTimeout(cargar, 250);
    return () => clearTimeout(t);
  }, [cargar]);

  const abrirNuevo = () => {
    setEditando(null);
    setCi('');
    setNombreCompleto('');
    setTelefono('');
    setPassword(generarClaveTemporal(10));
    setAsociacionId('ninguna');
    setFormOpen(true);
  };

  const abrirEditar = (c: CiudadanoAdmin) => {
    setEditando(c);
    setCi(c.ci);
    setNombreCompleto(c.nombre_completo);
    setTelefono(c.telefono ?? '');
    setPassword('');
    setAsociacionId(c.asociacion_id ?? 'ninguna');
    setFormOpen(true);
  };

  const guardarCiudadano = async () => {
    if (!ci.trim() || !/^[0-9]+$/.test(ci.trim())) {
      toast.error('Ingresá un CI numérico válido.');
      return;
    }
    if (!nombreCompleto.trim()) {
      toast.error('El nombre completo es obligatorio.');
      return;
    }
    if (!editando && password.length < 8) {
      toast.error('La contraseña inicial debe tener al menos 8 caracteres.');
      return;
    }

    setGuardando(true);
    try {
      const asocFinal = asociacionId === 'ninguna' ? null : asociacionId;
      if (editando) {
        await ciudadanosService.actualizar(editando.id, {
          ci: ci.trim(),
          nombre_completo: nombreCompleto.trim(),
          telefono: telefono.trim() || null,
          asociacion_id: asocFinal,
        });
        toast.success('Datos del ciudadano actualizados.');
      } else {
        await ciudadanosService.crear({
          ci: ci.trim(),
          nombre_completo: nombreCompleto.trim(),
          telefono: telefono.trim() || null,
          password,
          asociacion_id: asocFinal,
        });
        toast.success('Ciudadano creado. Ya puede ingresar a Beni Digital / Portal.');
      }
      setFormOpen(false);
      await cargar();
    } catch (err: any) {
      const errors = (err?.response?.data?.errors ?? {}) as Record<string, string[]>;
      const firstErrorList = Object.values(errors)[0];
      const msg =
        err?.response?.data?.message ||
        firstErrorList?.[0] ||
        'No se pudo guardar el ciudadano.';
      toast.error(String(msg));
    } finally {
      setGuardando(false);
    }
  };

  const abrirResetPassword = (c: CiudadanoAdmin) => {
    const temp = generarClaveTemporal(10);
    setPassTarget(c);
    setNuevaPass(temp);
    setConfirmPass(temp);
    setForzarCambio(false);
    setCopiado(false);
    setPassOpen(true);
  };

  const copiarClave = async () => {
    if (!nuevaPass) return;
    await navigator.clipboard.writeText(nuevaPass);
    setCopiado(true);
    toast.success('Contraseña copiada al portapapeles.');
    setTimeout(() => setCopiado(false), 2000);
  };

  const guardarPassword = async () => {
    if (!passTarget) return;
    if (nuevaPass.length < 8) {
      toast.error('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (nuevaPass !== confirmPass) {
      toast.error('La confirmación no coincide con la nueva contraseña.');
      return;
    }

    setGuardandoPass(true);
    try {
      await ciudadanosService.resetPassword(passTarget.id, {
        password: nuevaPass,
        password_confirmation: confirmPass,
        forzar_cambio: forzarCambio,
      });
      toast.success('Contraseña restablecida y sesiones activas cerradas.');
      setPassOpen(false);
      await cargar();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'No se pudo restablecer la contraseña.');
    } finally {
      setGuardandoPass(false);
    }
  };

  const toggleEstado = async (c: CiudadanoAdmin) => {
    try {
      await ciudadanosService.cambiarEstado(c.id, !c.activo);
      toast.success(
        c.activo
          ? 'Ciudadano inhabilitado (sus sesiones fueron cerradas).'
          : 'Ciudadano habilitado nuevamente.',
      );
      await cargar();
    } catch {
      toast.error('No se pudo cambiar el estado del ciudadano.');
    }
  };

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Users className="size-6 text-teal-600" />
            Ciudadanos / Asociados
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Cuentas ciudadanas de Beni Digital y portal web. Consultá registros, creá usuarios en
            ventanilla, vinculá asociaciones y restablecé contraseñas por olvido.
          </p>
        </div>
        <Button onClick={abrirNuevo}>
          <Plus className="mr-2 size-4" /> Nuevo ciudadano
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={buscar}
            onChange={(e) => {
              setBuscar(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por CI, nombre o teléfono…"
            className="pl-8"
          />
        </div>

        <Select
          value={filtroEstado}
          onValueChange={(v) => {
            setFiltroEstado(v as 'todos' | 'activos' | 'inactivos');
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40" aria-label="Filtrar por estado">
            <span>
              {filtroEstado === 'todos'
                ? 'Todos los estados'
                : filtroEstado === 'activos'
                  ? 'Activos'
                  : 'Inhabilitados'}
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos los estados</SelectItem>
            <SelectItem value="activos">Activos</SelectItem>
            <SelectItem value="inactivos">Inhabilitados</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={filtroVinculo}
          onValueChange={(v) => {
            setFiltroVinculo(v as 'todos' | 'con_asociacion' | 'sin_asociacion');
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48" aria-label="Filtrar por asociación">
            <span>
              {filtroVinculo === 'todos'
                ? 'Con o sin asociación'
                : filtroVinculo === 'con_asociacion'
                  ? 'Con asociación'
                  : 'Sin asociación'}
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Con o sin asociación</SelectItem>
            <SelectItem value="con_asociacion">Con asociación</SelectItem>
            <SelectItem value="sin_asociacion">Sin asociación</SelectItem>
          </SelectContent>
        </Select>

        <span className="ml-auto text-xs text-muted-foreground">{total} registrados</span>
      </div>

      <div className="rounded-xl border bg-card">
        {cargando ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Cargando ciudadanos…
          </div>
        ) : lista.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            No se encontraron ciudadanos con los filtros actuales.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ciudadano</TableHead>
                <TableHead>CI</TableHead>
                <TableHead>Teléfono</TableHead>
                <TableHead>Asociación</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lista.map((c) => (
                <TableRow key={c.id} className={!c.activo ? 'opacity-60' : ''}>
                  <TableCell className="font-medium">{c.nombre_completo}</TableCell>
                  <TableCell className="font-mono text-xs">{c.ci}</TableCell>
                  <TableCell className="font-mono text-xs">{c.telefono ?? '—'}</TableCell>
                  <TableCell>
                    {c.es_asociacion && c.asociacion ? (
                      <div className="flex flex-col gap-0.5">
                        <span className="inline-flex items-center gap-1 text-xs font-medium">
                          <UserCheck className="size-3.5 text-emerald-600" />
                          {c.asociacion.nombre}
                        </span>
                        <Badge
                          variant={c.asociacion.vigente ? 'default' : 'outline'}
                          className="w-fit text-[10px]"
                        >
                          {c.asociacion.vigente ? 'convenio vigente' : 'sin convenio / vencido'}
                        </Badge>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Sin asociación</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={c.activo ? 'default' : 'secondary'}>
                      {c.activo ? 'activo' : 'inhabilitado'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => abrirEditar(c)}
                        title="Editar datos / asociación"
                        aria-label="Editar ciudadano"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => abrirResetPassword(c)}
                        title="Restablecer contraseña"
                        aria-label="Restablecer contraseña"
                      >
                        <KeyRound className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleEstado(c)}
                        title={c.activo ? 'Inhabilitar cuenta' : 'Habilitar cuenta'}
                      >
                        {c.activo ? (
                          <>
                            <ShieldAlert className="mr-1 size-3.5 text-amber-600" /> Inhabilitar
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="mr-1 size-3.5 text-emerald-600" /> Habilitar
                          </>
                        )}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {lastPage > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || cargando}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Anterior
          </Button>
          <span className="text-xs text-muted-foreground">
            Página {page} de {lastPage}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= lastPage || cargando}
            onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
          >
            Siguiente
          </Button>
        </div>
      )}

      {/* Modal Crear / Editar Ciudadano */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar ciudadano' : 'Nuevo ciudadano'}</DialogTitle>
            <DialogDescription>
              {editando
                ? 'Actualizá los datos personales o el vínculo con una asociación.'
                : 'Creá la cuenta del ciudadano para que pueda iniciar sesión en Beni Digital y el portal web.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Cédula de identidad (CI) *</Label>
              <Input
                value={ci}
                onChange={(e) => setCi(e.target.value.replace(/\D/g, ''))}
                placeholder="Ej: 4587961"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Nombre completo *</Label>
              <Input
                value={nombreCompleto}
                onChange={(e) => setNombreCompleto(e.target.value)}
                placeholder="Nombre y apellidos"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Teléfono (8 dígitos)</Label>
              <Input
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Ej: 71234567"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Asociación vinculada</Label>
              <Select value={asociacionId} onValueChange={setAsociacionId}>
                <SelectTrigger>
                  <span>
                    {asociacionId === 'ninguna'
                      ? 'Sin asociación (o resolver por CI)'
                      : asociaciones.find((a) => a.id === asociacionId)?.nombre ?? 'Seleccionar'}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ninguna">Sin asociación (o resolver por CI)</SelectItem>
                  {asociaciones.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.nombre} (CI {a.responsable_ci})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {!editando && (
              <div className="space-y-1.5">
                <Label>Contraseña inicial (mín. 8 caracteres) *</Label>
                <div className="flex gap-1.5">
                  <Input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setPassword(generarClaveTemporal(10))}
                    title="Generar contraseña"
                  >
                    <RefreshCw className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={guardando}>
              Cancelar
            </Button>
            <Button onClick={guardarCiudadano} disabled={guardando}>
              {guardando && <Loader2 className="mr-2 size-4 animate-spin" />}
              {editando ? 'Guardar cambios' : 'Crear ciudadano'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Restablecer Contraseña */}
      <Dialog open={passOpen} onOpenChange={setPassOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Restablecer contraseña</DialogTitle>
            <DialogDescription>
              {passTarget
                ? `Nueva clave para ${passTarget.nombre_completo} (CI ${passTarget.ci}). Se cerrarán sus sesiones activas.`
                : 'Asigná una nueva contraseña.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nueva contraseña *</Label>
              <div className="flex gap-1.5">
                <Input
                  type="text"
                  value={nuevaPass}
                  onChange={(e) => {
                    setNuevaPass(e.target.value);
                    setConfirmPass(e.target.value);
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => {
                    const g = generarClaveTemporal(10);
                    setNuevaPass(g);
                    setConfirmPass(g);
                  }}
                  title="Generar clave temporal"
                >
                  <RefreshCw className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={copiarClave}
                  title="Copiar contraseña"
                >
                  {copiado ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Confirmar contraseña *</Label>
              <Input
                type="password"
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={forzarCambio}
                onChange={(e) => setForzarCambio(e.target.checked)}
                className="rounded border-input"
              />
              Marcar clave temporal para seguimiento interno
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setPassOpen(false)} disabled={guardandoPass}>
              Cancelar
            </Button>
            <Button onClick={guardarPassword} disabled={guardandoPass}>
              {guardandoPass && <Loader2 className="mr-2 size-4 animate-spin" />}
              Guardar nueva clave
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
