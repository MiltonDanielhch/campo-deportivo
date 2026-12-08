import * as React from 'react';
import {
  HomeIcon,
  LogOutIcon,
  MapIcon,
  MapPinIcon,
  UsersIcon,
  CalendarRangeIcon,
  CalendarCheck,
  LayoutDashboard,
  Link2Icon,
  Building2 as Building2Icon,
  Shapes,
  FileSearch,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useAuth } from '@/context/AuthContext';

type NavItem = {
  title: string;
  url: string;
  icon: React.ElementType;
  permiso?: string | null;
  roles?: string[];
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

const navGroups: NavGroup[] = [
  {
    label: 'Operación',
    items: [
      { title: 'Dashboard', url: '/panel', icon: HomeIcon, permiso: null },
      {
        title: 'Ocupación',
        url: '/panel/ocupacion',
        icon: CalendarCheck,
        roles: ['admin_parametricas', 'admin_reservas', 'funcionario_control'],
      },
      {
        title: 'Reservas',
        url: '/panel/reservas',
        icon: CalendarRangeIcon,
        roles: ['admin_parametricas', 'admin_reservas', 'funcionario_control'],
      },
    ],
  },
  {
    label: 'Paramétricas',
    items: [
      {
        title: 'Campos',
        url: '/panel/parametricas/campos',
        icon: MapPinIcon,
        permiso: 'gestionar-campos',
      },
      {
        title: 'Tipos de Campo',
        url: '/panel/parametricas/tipos-campo',
        icon: Shapes,
        permiso: 'gestionar-tipos-campo',
      },
      {
        title: 'Asociaciones',
        url: '/panel/parametricas/asociaciones',
        icon: Building2Icon,
        roles: ['admin_parametricas'],
      },
    ],
  },
  {
    label: 'Acceso',
    items: [
      {
        title: 'Funcionarios',
        url: '/panel/funcionarios',
        icon: UsersIcon,
        permiso: 'gestionar-funcionarios',
      },
      {
        title: 'Asignaciones',
        url: '/panel/asignaciones',
        icon: Link2Icon,
        permiso: 'gestionar-funcionarios',
      },
      {
        title: 'Ciudadanos',
        url: '/panel/ciudadanos',
        icon: UsersIcon,
        roles: ['admin_parametricas', 'admin_reservas'],
      },
    ],
  },
  {
    label: 'Análisis',
    items: [
      {
        title: 'Mapa Global',
        url: '/panel/ocupacion/mapa',
        icon: MapIcon,
        roles: ['admin_parametricas', 'gerencia'],
      },
      {
        title: 'Reportes',
        url: '/panel/reportes',
        icon: LayoutDashboard,
        roles: ['admin_parametricas', 'gerencia'],
      },
      {
        title: 'Auditoría',
        url: '/panel/auditoria',
        icon: FileSearch,
        roles: ['admin_parametricas', 'gerencia'],
      },
    ],
  },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { funcionario, tienePermiso, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const pasaItem = (item: NavItem): boolean => {
    if (item.roles) {
      const rol = (funcionario as any)?.rol?.nombre as string | undefined;
      const esGerencia = (funcionario as any)?.rol?.permisos?.includes('*');
      return (!!rol && item.roles.includes(rol)) || esGerencia;
    }
    return !item.permiso || tienePermiso(item.permiso);
  };

  const gruposFiltrados = navGroups
    .map((grupo) => ({ ...grupo, items: grupo.items.filter(pasaItem) }))
    .filter((grupo) => grupo.items.length > 0);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border" {...props}>
      <SidebarHeader className="border-b border-sidebar-border py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="h-9 data-[slot=sidebar-menu-button]:p-1.5 group-data-[collapsible=icon]:p-0!"
              render={<Link to="/panel" />}
            >
              <div className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-400 to-emerald-600 text-white group-data-[collapsible=icon]:size-5">
                <MapIcon className="size-4" />
              </div>
              <div className="flex flex-col text-left leading-tight group-data-[collapsible=icon]:hidden">
                <span className="text-sm font-bold">GAD Beni</span>
                <span className="text-[10px] text-sidebar-foreground/60 uppercase tracking-wider">
                  Canchas deportivas
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="py-2">
        {gruposFiltrados.map((grupo) => (
          <SidebarGroup key={grupo.label} className="py-1">
            <SidebarGroupLabel className="h-6 px-3 text-[11px] uppercase tracking-wider text-sidebar-foreground/55">
              {grupo.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1 px-2">
                {grupo.items.map((item) => {
                  const activo =
                    location.pathname === item.url ||
                    (item.url !== '/panel' && location.pathname.startsWith(item.url));
                  return (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton
                        isActive={activo}
                        tooltip={item.title}
                        render={<Link to={item.url} />}
                        className={`h-8 rounded-md px-2.5 py-1.5 text-sm transition-colors ${
                          activo
                            ? 'bg-teal-500/15 text-teal-300 data-[active=true]:bg-teal-500/15 data-[active=true]:text-teal-300'
                            : 'text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                        }`}
                      >
                        <item.icon className={`size-4 ${activo ? 'text-teal-400' : ''}`} />
                        <span className="font-medium">{item.title}</span>
                        {activo && (
                          <span className="ml-auto size-1.5 rounded-full bg-teal-400 group-data-[collapsible=icon]:hidden" />
                        )}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border py-2">
        <SidebarMenu className="px-2">
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={handleLogout}
              tooltip="Cerrar sesión"
              className="h-8 rounded-md px-2.5 py-1.5 text-sm text-sidebar-foreground/75 hover:bg-red-500/10 hover:text-red-300"
            >
              <LogOutIcon className="size-4" />
              <span className="group-data-[collapsible=icon]:hidden">Cerrar sesión</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
