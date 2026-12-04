import { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  Download,
  Loader2,
  Receipt,
  Search,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ReportesNav } from '@/components/reportes/ReportesNav';

import { haceNDiasISO, hoyISO } from '@/lib/fecha';
import { formatMontoBoB } from '@/lib/moneda';
import { reportesService } from '@/services/reportesService';
import type { ItemReporteEconomico } from '@/types/reportes';

const ESTADOS = [
  { value: 'confirmada', label: 'Confirmadas' },
  { value: 'pendiente', label: 'Pendientes' },
  { value: 'cancelada', label: 'Canceladas' },
  { value: 'expirada', label: 'Expiradas' },
  { value: 'rechazada', label: 'Rechazadas' },
  { value: 'todos', label: 'Todos los estados' },
];

function formatFechaHora(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function Economico() {
  const [desde, setDesde] = useState(haceNDiasISO(30));
  const [hasta, setHasta] = useState(hoyISO());
  const [estado, setEstado] = useState('confirmada');
  const [buscar, setBuscar] = useState('');

  const [items, setItems] = useState<ItemReporteEconomico[]>([]);
  const [cantidadRegistros, setCantidadRegistros] = useState(0);
  const [montoTotalLiquidado, setMontoTotalLiquidado] = useState(0);
  const [nota, setNota] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (desde > hasta) {
      setError('La fecha "Desde" no puede ser mayor que "Hasta".');
      setCargando(false);
      return;
    }

    setCargando(true);
    setError(null);
    try {
      const res = await reportesService.economico({
        desde,
        hasta,
        estado: estado === 'todos' ? undefined : estado,
        todosEstados: estado === 'todos',
        buscar,
      });
      setItems(res.data ?? []);
      setCantidadRegistros(res.meta?.resumen?.cantidad_registros ?? res.data?.length ?? 0);
      setMontoTotalLiquidado(res.meta?.resumen?.monto_total_liquidado ?? 0);
      setNota(res.meta?.nota ?? '');
    } catch (err: any) {
      const msg =
        err?.response?.status === 403
          ? 'No tenés permisos para ver reportes económicos.'
          : err?.response?.data?.message || 'No se pudo cargar el reporte económico.';
      setError(msg);
      toast.error(msg);
      setItems([]);
    } finally {
      setCargando(false);
    }
  }, [desde, hasta, estado, buscar]);

  useEffect(() => {
    const t = setTimeout(cargar, 250);
    return () => clearTimeout(t);
  }, [cargar]);

  const exportarCsv = () => {
    if (items.length === 0) {
      toast.info('No hay registros para exportar.');
      return;
    }

    const encabezados = [
      'Cód. Liquidación',
      'Servicios Cód.',
      'Canchas',
      'Monto Liquidación (Bs)',
      'Nro. Boleta',
      'Registrado Por',
      'Fecha Depósito',
      'Tipo de Pago',
      'Depositante Nombre',
      'Depositante CI/NIT',
      'Depositante Teléfono',
      'Estado',
      'Seguimiento',
    ];

    const filas = items.map((row) => [
      row.codigo_liquidacion ?? '',
      row.servicios_cod_texto,
      (row as any).canchas ?? (row as any).dependencia ?? '',
      row.monto_liquidacion.toFixed(2),
      row.nro_boleta ?? '',
      row.registrado_por,
      row.fecha_deposito ? formatFechaHora(row.fecha_deposito) : '',
      row.tipo_pago,
      row.depositante?.nombre ?? '',
      row.depositante?.ci_nit ?? '',
      row.depositante?.telefono ?? '',
      row.estado,
      row.codigo_seguimiento,
    ]);

    const escapar = (val: unknown) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };

    const csvContent =
      '\uFEFF' +
      [encabezados.map(escapar).join(';'), ...filas.map((f) => f.map(escapar).join(';'))].join(
        '\r\n',
      );

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-economico-${desde}-a-${hasta}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 p-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Reportes</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Detalle de liquidaciones, servicios SIREB, canchas, boletas, depósitos, pagos y
              datos del depositante.
            </p>
          </div>
          <Button variant="outline" onClick={exportarCsv} disabled={cargando || items.length === 0}>
            <Download className="mr-2 size-4" />
            Exportar CSV
          </Button>
        </div>
        <ReportesNav />
      </div>

      {nota && (
        <Alert className="border-blue-200 bg-blue-50">
          <AlertDescription className="text-sm text-blue-900">⚠️ {nota}</AlertDescription>
        </Alert>
      )}

      {/* Filtros */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="size-4" />
            Filtros de consulta
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <label htmlFor="eco-desde" className="text-sm font-medium">
                Desde
              </label>
              <Input
                id="eco-desde"
                type="date"
                value={desde}
                max={hasta}
                onChange={(e) => setDesde(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="eco-hasta" className="text-sm font-medium">
                Hasta
              </label>
              <Input
                id="eco-hasta"
                type="date"
                value={hasta}
                min={desde}
                onChange={(e) => setHasta(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Estado</label>
              <Select value={estado} onValueChange={setEstado}>
                <SelectTrigger>
                  <span className="text-left">
                    {ESTADOS.find((e) => e.value === estado)?.label ?? estado}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {ESTADOS.map((e) => (
                    <SelectItem key={e.value} value={e.value}>
                      {e.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="eco-buscar" className="text-sm font-medium">
                Buscar depositante / código / CI
              </label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="eco-buscar"
                  value={buscar}
                  onChange={(e) => setBuscar(e.target.value)}
                  placeholder="CI, nombre, liquidación o boleta…"
                  className="pl-8"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Resumen */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monto total liquidado</CardTitle>
            <Wallet className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatMontoBoB(montoTotalLiquidado)}</div>
            <p className="text-xs text-muted-foreground">Según filtros activos</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Liquidaciones / Registros</CardTitle>
            <Receipt className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{cantidadRegistros}</div>
            <p className="text-xs text-muted-foreground">En el período consultado</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabla económica */}
      <div className="rounded-xl border bg-card">
        {cargando ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Cargando reporte económico…
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            No se encontraron registros económicos con los filtros seleccionados.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cód. Liquidación</TableHead>
                  <TableHead>Servicios Cód.</TableHead>
                  <TableHead>Canchas</TableHead>
                  <TableHead>Monto Liquidación</TableHead>
                  <TableHead>Nro. Boleta</TableHead>
                  <TableHead>Registrado Por</TableHead>
                  <TableHead>Fecha Depósito</TableHead>
                  <TableHead>Tipo de Pago</TableHead>
                  <TableHead>Datos del Depositante</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">
                      <span className="block font-semibold">
                        {row.codigo_liquidacion ?? '—'}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {row.codigo_seguimiento}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{row.servicios_cod_texto}</TableCell>
                    <TableCell className="text-xs">
                      {(row as any).canchas ?? (row as any).dependencia ?? '—'}
                    </TableCell>
                    <TableCell className="font-semibold">
                      {formatMontoBoB(row.monto_liquidacion)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{row.nro_boleta ?? '—'}</TableCell>
                    <TableCell className="text-xs">{row.registrado_por}</TableCell>
                    <TableCell className="text-xs">{formatFechaHora(row.fecha_deposito)}</TableCell>
                    <TableCell className="text-xs">{row.tipo_pago}</TableCell>
                    <TableCell className="text-xs">
                      <span className="block font-medium">{row.depositante?.nombre || '—'}</span>
                      <span className="block font-mono text-[11px] text-muted-foreground">
                        CI/NIT: {row.depositante?.ci_nit || '—'}
                        {row.depositante?.telefono ? ` · Tel: ${row.depositante.telefono}` : ''}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={row.estado === 'confirmada' ? 'default' : 'secondary'}>
                        {row.estado}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
