import { Outlet, useLocation } from 'react-router-dom';
import { AppSidebar } from '@/components/app-sidebar';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useAuth } from '@/context/AuthContext';
import { configDeRol } from '@/lib/roles';
import { useBreadcrumbContext } from '@/context/BreadcrumbContext';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Separator } from '@/components/ui/separator';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';

const RUTA_LABELS: Record<string, string> = {
  '/panel': 'Dashboard',
  '/panel/parametricas': 'Paramétricas',
  '/panel/parametricas/tipos-campo': 'Tipos de Campo',
  '/panel/parametricas/campos': 'Campos Deportivos',
  '/panel/reservas': 'Reservas',
  '/panel/funcionarios': 'Funcionarios',
  '/panel/asignaciones': 'Asignaciones',
  '/panel/auditoria': 'Auditoría',
};

function buildBreadcrumbs(pathname: string, overrides: Record<string, string>) {
  const partes = pathname.split('/').filter(Boolean);

  // Si la ruta es solo /panel, no hay crumbs adicionales (ya está GAD Beni)
  if (partes.length === 1 && partes[0] === 'panel') return [];

  // Omitimos "panel" del inicio (ya está representado por "GAD Beni" fijo)
  const partesVisibles = partes[0] === 'panel' ? partes.slice(1) : partes;

  const crumbs: { label: string; href: string; esFinal: boolean }[] = [];
  let rutaAcumulada = '/panel';

  partesVisibles.forEach((parte, i) => {
    rutaAcumulada += '/' + parte;
    // Prioridad: 1) override del contexto, 2) mapa estático, 3) segmento tal cual
    const label = overrides[rutaAcumulada] ?? RUTA_LABELS[rutaAcumulada] ?? parte;
    const esFinal = i === partesVisibles.length - 1;
    crumbs.push({ label, href: rutaAcumulada, esFinal });
  });

  return crumbs;
}

function BreadcrumbBar() {
  const location = useLocation();
  const { overrides } = useBreadcrumbContext();
  const { funcionario } = useAuth();
  const crumbs = buildBreadcrumbs(location.pathname, overrides);

  const initials = (funcionario?.nombre_completo ?? 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const rolInfo = configDeRol((funcionario as any)?.rol);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 backdrop-blur-sm px-4 sticky top-0 z-30">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 h-4" />
      <Breadcrumb className="flex-1 min-w-0">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/panel">GAD Beni</BreadcrumbLink>
          </BreadcrumbItem>
          {crumbs.map((crumb) => (
            <span key={crumb.href} className="contents">
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {crumb.esFinal ? (
                  <BreadcrumbPage className="font-medium text-foreground">
                    {crumb.label}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink href={crumb.href}>{crumb.label}</BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </span>
          ))}
        </BreadcrumbList>
      </Breadcrumb>

      {funcionario && (
        <div className="flex items-center gap-2.5 rounded-lg border border-border/60 bg-muted/40 px-2.5 py-1">
          <Avatar className="size-7 rounded-md bg-gradient-to-br from-teal-400 to-emerald-600">
            <AvatarFallback className="rounded-md bg-transparent text-white font-semibold text-[11px]">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="hidden sm:flex flex-col text-left leading-tight">
            <span className="text-xs font-semibold text-foreground truncate max-w-[160px]">
              {funcionario.nombre_completo}
            </span>
            <span className="text-[11px] text-muted-foreground truncate max-w-[160px]">
              {rolInfo.label}
            </span>
          </div>
        </div>
      )}

      <ThemeToggle />
    </header>
  );
}

export default function AppLayout() {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0 max-w-full">
        <BreadcrumbBar />
        <div className="min-w-0 flex-1 overflow-auto">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
