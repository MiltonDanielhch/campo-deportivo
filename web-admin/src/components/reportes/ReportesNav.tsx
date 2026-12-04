import { BarChart3, FileSpreadsheet, Users } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

const REPORTES_TABS = [
  {
    to: '/panel/reportes',
    label: 'Resumen Gerencial',
    icon: BarChart3,
    exact: true,
  },
  {
    to: '/panel/reportes/economico',
    label: 'Reporte Económico',
    icon: FileSpreadsheet,
    exact: false,
  },
  {
    to: '/panel/reportes/clientes-frecuentes',
    label: 'Clientes Frecuentes',
    icon: Users,
    exact: false,
  },
];

export function ReportesNav() {
  const { pathname } = useLocation();

  return (
    <div className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1 w-fit">
      {REPORTES_TABS.map((tab) => {
        const activo = tab.exact
          ? pathname === tab.to
          : pathname.startsWith(tab.to);
        const Icon = tab.icon;

        return (
          <Link
            key={tab.to}
            to={tab.to}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              activo
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-background/60 hover:text-foreground'
            }`}
          >
            <Icon className={`size-4 ${activo ? 'text-teal-600' : ''}`} />
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
