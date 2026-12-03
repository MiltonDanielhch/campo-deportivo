import * as React from 'react';
import {
  Search,
  RotateCcw,
  Eye,
  Copy,
  Check,
  ShieldAlert,
  Info,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';

import { auditoriaService } from '@/services/auditoriaService';
import type { FiltrosAuditoria, PaginacionAuditoria, RegistroAuditoria } from '@/types/auditoria';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const FILTROS_INICIALES: FiltrosAuditoria = {
  origen: '',
  nivel: '',
  tabla: '',
  request_id: '',
  desde: '',
  hasta: '',
  page: 1,
  per_page: 25,
};

function renderBadgeNivel(nivel: string | null) {
  switch (nivel) {
    case 'error':
      return (
        <Badge variant="destructive" className="gap-1">
          <ShieldAlert className="size-3" />
          error
        </Badge>
      );
    case 'warning':
      return (
        <Badge
          variant="outline"
          className="gap-1 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
        >
          <AlertTriangle className="size-3" />
          warning
        </Badge>
      );
    default:
      return (
        <Badge
          variant="outline"
          className="gap-1 border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400"
        >
          <Info className="size-3" />
          {nivel || 'info'}
        </Badge>
      );
  }
}

export default function AuditoriaPage() {
  const [borrador, setBorrador] = React.useState<FiltrosAuditoria>(FILTROS_INICIALES);
  const [filtrosActivos, setFiltrosActivos] = React.useState<FiltrosAuditoria>(FILTROS_INICIALES);
  const [resultado, setResultado] = React.useState<PaginacionAuditoria | null>(null);
  const [cargando, setCargando] = React.useState<boolean>(false);
  const [seleccionado, setSeleccionado] = React.useState<RegistroAuditoria | null>(null);
  const [copiadoId, setCopiadoId] = React.useState<string | null>(null);

  const cargarRegistros = React.useCallback(async (params: FiltrosAuditoria) => {
    setCargando(true);
    try {
      const data = await auditoriaService.listar(params);
      setResultado(data);
    } catch {
      toast.error('No se pudieron cargar los registros de auditoría.');
    } finally {
      setCargando(false);
    }
  }, []);

  React.useEffect(() => {
    void cargarRegistros(filtrosActivos);
  }, [cargarRegistros, filtrosActivos]);

  const handleBuscar = (e: React.FormEvent) => {
    e.preventDefault();
    setFiltrosActivos({ ...borrador, page: 1 });
  };

  const handleLimpiar = () => {
    setBorrador(FILTROS_INICIALES);
    setFiltrosActivos(FILTROS_INICIALES);
  };

  const handleCambiarPagina = (nuevaPagina: number) => {
    if (!resultado) return;
    if (nuevaPagina < 1 || nuevaPagina > resultado.last_page) return;
    setFiltrosActivos((prev) => ({ ...prev, page: nuevaPagina }));
  };

  const handleCopiarRequestId = async (reqId: string, rowId: string) => {
    try {
      await navigator.clipboard.writeText(reqId);
      setCopiadoId(rowId);
      toast.success('Request ID copiado al portapapeles');
      setTimeout(() => setCopiadoId(null), 1500);
    } catch {
      toast.error('No se pudo copiar el Request ID');
    }
  };

  const filas = resultado?.data ?? [];

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Auditoría del Sistema</h1>
        <p className="text-sm text-muted-foreground">
          Trazabilidad de cambios, sincronizaciones SIREB, pagos y correlación por request_id.
        </p>
      </div>

      {/* Filtros */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Filtros de búsqueda</CardTitle>
          <CardDescription>
            Filtra eventos por origen, severidad, tabla afectada, fecha o identificador de petición.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleBuscar} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1.5">
              <Label htmlFor="filtro-origen">Origen</Label>
              <Select
                value={borrador.origen || '__all__'}
                onValueChange={(val) =>
                  setBorrador((prev) => ({ ...prev, origen: val === '__all__' ? '' : val }))
                }
              >
                <SelectTrigger id="filtro-origen">
                  <SelectValue placeholder="Todos">
                    {borrador.origen ? borrador.origen : 'Todos'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todos</SelectItem>
                  <SelectItem value="sireb">sireb</SelectItem>
                  <SelectItem value="pagos">pagos</SelectItem>
                  <SelectItem value="ibare">ibare</SelectItem>
                  <SelectItem value="web_admin">web_admin</SelectItem>
                  <SelectItem value="mobile_app">mobile_app</SelectItem>
                  <SelectItem value="job">job</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="filtro-nivel">Nivel</Label>
              <Select
                value={borrador.nivel || '__all__'}
                onValueChange={(val) =>
                  setBorrador((prev) => ({ ...prev, nivel: val === '__all__' ? '' : val }))
                }
              >
                <SelectTrigger id="filtro-nivel">
                  <SelectValue placeholder="Todos">
                    {borrador.nivel ? borrador.nivel : 'Todos'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todos</SelectItem>
                  <SelectItem value="info">info</SelectItem>
                  <SelectItem value="warning">warning</SelectItem>
                  <SelectItem value="error">error</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="filtro-tabla">Tabla</Label>
              <Input
                id="filtro-tabla"
                placeholder="ej. tarifas_campo"
                value={borrador.tabla ?? ''}
                onChange={(e) => setBorrador((prev) => ({ ...prev, tabla: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="filtro-request-id">Request ID</Label>
              <Input
                id="filtro-request-id"
                placeholder="UUID de trazabilidad"
                value={borrador.request_id ?? ''}
                onChange={(e) => setBorrador((prev) => ({ ...prev, request_id: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="filtro-desde">Desde</Label>
              <Input
                id="filtro-desde"
                type="date"
                value={borrador.desde ?? ''}
                onChange={(e) => setBorrador((prev) => ({ ...prev, desde: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="filtro-hasta">Hasta</Label>
              <Input
                id="filtro-hasta"
                type="date"
                value={borrador.hasta ?? ''}
                onChange={(e) => setBorrador((prev) => ({ ...prev, hasta: e.target.value }))}
              />
            </div>

            <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-6">
              <Button type="submit" disabled={cargando} className="gap-2">
                <Search className="size-4" />
                Filtrar
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleLimpiar}
                disabled={cargando}
                className="gap-2"
              >
                <RotateCcw className="size-4" />
                Limpiar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Tabla de eventos */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base">Eventos registrados</CardTitle>
            <CardDescription>
              {resultado ? `Total: ${resultado.total} registros` : 'Cargando registros...'}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Nivel</TableHead>
                  <TableHead>Origen</TableHead>
                  <TableHead>Tabla</TableHead>
                  <TableHead>Acción</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Request ID</TableHead>
                  <TableHead className="text-right">Detalle</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cargando ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                      Cargando auditoría...
                    </TableCell>
                  </TableRow>
                ) : filas.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                      No se encontraron registros con los filtros aplicados.
                    </TableCell>
                  </TableRow>
                ) : (
                  filas.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {item.fecha ? new Date(item.fecha).toLocaleString() : '—'}
                      </TableCell>
                      <TableCell>{renderBadgeNivel(item.nivel)}</TableCell>
                      <TableCell className="text-xs font-medium">{item.origen || '—'}</TableCell>
                      <TableCell className="font-mono text-xs">{item.tabla}</TableCell>
                      <TableCell className="text-xs">{item.accion}</TableCell>
                      <TableCell className="text-xs">
                        {item.actor_nombre || item.actor_tipo || '—'}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {item.request_id ? (
                          <div className="flex items-center gap-1.5">
                            <span className="max-w-[130px] truncate" title={item.request_id}>
                              {item.request_id}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-6"
                              onClick={() => handleCopiarRequestId(item.request_id!, item.id)}
                              title="Copiar request_id"
                            >
                              {copiadoId === item.id ? (
                                <Check className="size-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                            </Button>
                          </div>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setSeleccionado(item)}
                          className="gap-1"
                        >
                          <Eye className="size-4" />
                          Ver
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Paginación */}
          {resultado && resultado.last_page > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
              <span>
                Página {resultado.current_page} de {resultado.last_page}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={resultado.current_page <= 1 || cargando}
                  onClick={() => handleCambiarPagina(resultado.current_page - 1)}
                >
                  <ChevronLeft className="size-4" />
                  Anterior
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={resultado.current_page >= resultado.last_page || cargando}
                  onClick={() => handleCambiarPagina(resultado.current_page + 1)}
                >
                  Siguiente
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

{/* Modal de detalle JSON */}
      <Dialog open={!!seleccionado} onOpenChange={(open) => !open && setSeleccionado(null)}>
        <DialogContent className="max-h-[88vh] sm:max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalle de Auditoría</DialogTitle>
            <DialogDescription className="break-all">
              {seleccionado
                ? `${seleccionado.tabla} · ${seleccionado.accion} (${seleccionado.id})`
                : ''}
            </DialogDescription>
          </DialogHeader>

          {seleccionado && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <span className="text-muted-foreground">Registro ID:</span>
                  <p className="mt-0.5 break-all font-mono">{seleccionado.registro_id || '—'}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">IP origen:</span>
                  <p className="mt-0.5 font-mono">{seleccionado.ip || '—'}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Request ID:</span>
                  <p className="mt-0.5 break-all font-mono">{seleccionado.request_id || '—'}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Fecha / Actor:</span>
                  <p className="mt-0.5 font-medium">
                    {seleccionado.fecha ? new Date(seleccionado.fecha).toLocaleString() : '—'}
                  </p>
                  <p className="text-muted-foreground">
                    {seleccionado.actor_nombre || seleccionado.actor_tipo || '—'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5 min-w-0">
                  <Label>Datos anteriores</Label>
                  <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-md border bg-muted/50 p-3 font-mono text-[11px]">
                    {JSON.stringify(seleccionado.datos_anteriores ?? null, null, 2)}
                  </pre>
                </div>
                <div className="space-y-1.5 min-w-0">
                  <Label>Datos nuevos</Label>
                  <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-md border bg-muted/50 p-3 font-mono text-[11px]">
                    {JSON.stringify(seleccionado.datos_nuevos ?? null, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
