import { useEffect, useRef, useState } from 'react';
import { asociacionesService } from '@/services/asociacionesService';
import type { Asociacion } from '@/types/asociaciones';

/**
 * Buscador de asociado pa' la seccion "Datos del pagador" de ventanilla.
 * Debounce de 350ms; recien busca con 3+ caracteres (mismo minimo que el
 * backend). Devuelve los resultados y el estado del dropdown.
 */
export function useVentanillaBuscadorAsociado() {
  const [query, setQuery] = useState('');
  const [resultados, setResultados] = useState<Asociacion[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query.trim();

    if (q.length < 3) {
      setResultados([]);
      setBuscando(false);
      setAbierto(false);
      return;
    }

    let activo = true;
    setBuscando(true);

    const t = setTimeout(() => {
      asociacionesService
        .buscar(q)
        .then((lista) => {
          if (!activo) return;
          setResultados(lista);
          setAbierto(true);
        })
        .catch(() => {
          if (activo) setResultados([]);
        })
        .finally(() => {
          if (activo) setBuscando(false);
        });
    }, 350);

    return () => {
      activo = false;
      clearTimeout(t);
    };
  }, [query]);

  // Cerrar el dropdown al click afuera / Escape (mismo patron que el combobox de campo).
  useEffect(() => {
    if (!abierto) return;

    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setAbierto(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [abierto]);

  const limpiar = () => {
    setQuery('');
    setResultados([]);
    setBuscando(false);
    setAbierto(false);
  };

  return {
    query,
    setQuery,
    resultados,
    buscando,
    abierto,
    setAbierto,
    wrapRef,
    limpiar,
  };
}
