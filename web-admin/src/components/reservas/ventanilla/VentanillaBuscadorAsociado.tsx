import { Loader2, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Asociacion } from '@/types/asociaciones';
import { useVentanillaBuscadorAsociado } from './useVentanillaBuscadorAsociado';

interface Props {
  onSelect: (a: Asociacion) => void;
}

/** Etiqueta + color del estado de convenio de una asociación. */
function estadoConvenio(a: Asociacion): { label: string; className: string } {
  if (!a.activo) {
    return {
      label: 'Inactiva',
      className: 'bg-muted text-muted-foreground',
    };
  }
  if (!a.vigente) {
    return {
      label: 'Sin convenio vigente',
      className:
        'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    };
  }
  return {
    label: 'Convenio vigente',
    className:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  };
}

/**
 * Autocompletado de asociado/responsable pa' la sección "Datos del pagador".
 * Busca por CI o nombre; al elegir un resultado el padre autocompleta los datos.
 */
export function VentanillaBuscadorAsociado({ onSelect }: Props) {
  const {
    query,
    setQuery,
    resultados,
    buscando,
    abierto,
    setAbierto,
    wrapRef,
    limpiar,
  } = useVentanillaBuscadorAsociado();

  const elegir = (a: Asociacion) => {
    onSelect(a);
    limpiar();
  };

  return (
    <div className="relative space-y-1.5 sm:col-span-2" ref={wrapRef}>
      <Label className="flex items-center gap-1.5">
        <Search className="size-3.5 text-muted-foreground" />
        Buscar asociado (CI o nombre)
      </Label>
      <div className="relative">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (resultados.length > 0) setAbierto(true);
          }}
          placeholder="Ej: 1234567 o Juana Pérez — o cargá los datos a mano"
          className="pr-8"
          aria-label="Buscar asociado por CI o nombre"
        />
        {buscando && (
          <Loader2 className="absolute right-2 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>

      {abierto && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-md border bg-background p-1 shadow-md">
          {resultados.length === 0 ? (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">
              {buscando
                ? 'Buscando…'
                : 'Sin coincidencias. Podés cargar los datos a mano.'}
            </p>
          ) : (
            resultados.map((a) => {
              const estado = estadoConvenio(a);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => elegir(a)}
                  className="flex w-full flex-col gap-0.5 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">
                      {a.responsable_nombre}
                    </span>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${estado.className}`}
                    >
                      {estado.label}
                    </span>
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    CI {a.responsable_ci} · {a.nombre} · NIT {a.nit}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
