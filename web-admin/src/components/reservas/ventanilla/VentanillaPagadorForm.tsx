import { Loader2, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Asociacion } from '@/types/asociaciones';
import { VentanillaBuscadorAsociado } from './VentanillaBuscadorAsociado';

interface Props {
  nombre: string;
  onNombreChange: (v: string) => void;
  ciNit: string;
  onCiNitChange: (v: string) => void;
  telefono: string;
  onTelefonoChange: (v: string) => void;
  asociacionCargando: boolean;
  asociacionDetectada: Asociacion | null;
  /** Asociación elegida en el buscador (puede estar inactiva/sin convenio). */
  asociacionSeleccionada: Asociacion | null;
  onSelectAsociado: (a: Asociacion) => void;
}

export function VentanillaPagadorForm({
  nombre,
  onNombreChange,
  ciNit,
  onCiNitChange,
  telefono,
  onTelefonoChange,
  asociacionCargando,
  asociacionDetectada,
  asociacionSeleccionada,
  onSelectAsociado,
}: Props) {
  // La detección por CI (porResponsable) manda; si el CI no matchea ninguna
  // activa (p. ej. asociación inactiva elegida en el buscador), mostramos la
  // que el operador seleccionó para que vea su estado igual.
  const vinculada = asociacionDetectada ?? asociacionSeleccionada;

  const estadoVinculada = vinculada
    ? !vinculada.activo
      ? {
          texto: `Asociación inactiva: ${vinculada.nombre} — no aplica convenio`,
          clase: 'text-amber-700 dark:text-amber-400',
        }
      : !vinculada.vigente
        ? {
            texto: `Sin convenio vigente: ${vinculada.nombre} — no aplica descuento`,
            clase: 'text-amber-700 dark:text-amber-400',
          }
        : {
            texto: `Asociación vigente: ${vinculada.nombre}${
              vinculada.convenio_hasta ? ` · convenio hasta ${vinculada.convenio_hasta}` : ''
            }`,
            clase: 'text-emerald-700 dark:text-emerald-400',
          }
    : null;

  return (
    <div className="space-y-3 rounded-xl border bg-muted/50 p-4">
      <p className="text-sm font-semibold">Datos del pagador</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <VentanillaBuscadorAsociado onSelect={onSelectAsociado} />

        <div className="space-y-1.5">
          <Label>Nombre completo *</Label>
          <Input value={nombre} onChange={(e) => onNombreChange(e.target.value)} />
        </div>

        <div className="space-y-1.5">
          <Label>CI / NIT *</Label>
          <div className="relative">
            <Input value={ciNit} onChange={(e) => onCiNitChange(e.target.value)} />
            {asociacionCargando && (
              <Loader2 className="absolute right-2 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}
          </div>

          {estadoVinculada ? (
            <p className={`text-xs ${estadoVinculada.clase}`}>{estadoVinculada.texto}</p>
          ) : (
            !asociacionCargando && (
              <p className="text-xs text-muted-foreground">
                Tipeá el CI de un responsable con convenio: la variante se elige sola.
              </p>
            )
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label>Teléfono (opcional)</Label>
          <Input value={telefono} onChange={(e) => onTelefonoChange(e.target.value)} />
        </div>
      </div>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Search className="size-3.5" />
        Si no es un asociado, cargá los datos a mano: el flujo sigue igual.
      </p>
    </div>
  );
}
