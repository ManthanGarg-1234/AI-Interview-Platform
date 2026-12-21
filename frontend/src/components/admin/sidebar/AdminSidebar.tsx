import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Users, MessageSquare, FileText, Target, CreditCard,
  DollarSign, BarChart2, Settings, Shield, Crown, LogOut, Terminal, LifeBuoy, Cpu,
} from 'lucide-react';
import { useAdminAuth } from '@/context';
import type { LucideIcon } from 'lucide-react';

interface NavItemProps {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  collapsed: boolean;
  onClick?: () => void;
}

interface AdminSidebarProps {
  collapsed: boolean;
  onNavClick?: () => void;
}

const NAV_GROUPS = [
  { label: 'Main', items: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/users', label: 'Users', icon: Users, permission: 'view:users' },
    { to: '/admin/interviews', label: 'Interviews', icon: MessageSquare, permission: 'view:templates' },
    { to: '/admin/resumes', label: 'Resumes', icon: FileText, permission: 'view:users' },
    { to: '/admin/support', label: 'Support Cases', icon: LifeBuoy, permission: 'view:support' },
  ] },
  { label: 'AI tools', items: [
    { to: '/admin/ats', label: 'ATS', icon: Target, permission: 'view:templates' },
    { to: '/admin/ai-ops', label: 'AI Ops', icon: Cpu, permission: 'view:analytics' },
  ] },
  { label: 'Finance', items: [
    { to: '/admin/subscription', label: 'Subscription', icon: CreditCard, permission: 'view:settings' },
    { to: '/admin/payments', label: 'Payments', icon: DollarSign, permission: 'view:payments' },
  ] },
  { label: 'System', items: [
    { to: '/admin/prompts', label: 'Prompt Editor', icon: FileText, permission: 'view:prompts' },
    { to: '/admin/logs', label: 'System Logs', icon: Terminal, permission: 'view:logs' },
    { to: '/admin/analytics', label: 'Analytics', icon: BarChart2, permission: 'view:analytics' },
    { to: '/admin/settings', label: 'Settings', icon: Settings, permission: 'view:settings' },
  ] },
];

function NavItem({ to, label, icon: Icon, end, collapsed, onClick }: NavItemProps) {
  return (
    <NavLink to={to} end={end} onClick={onClick} title={collapsed ? label : undefined}
      className={({ isActive }) => `cp-admin-nav-link group relative flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${collapsed ? 'justify-center' : ''} ${isActive ? 'cp-admin-nav-active' : 'cp-admin-nav-idle'}`}>
      {({ isActive }) => <>
        {isActive && <span className="cp-admin-nav-indicator absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full" />}
        <Icon size={17} className="shrink-0 transition-transform duration-200 group-hover:scale-105" aria-hidden="true" />
        {!collapsed && <span className="truncate">{label}</span>}
        {collapsed && <span className="cp-admin-nav-tooltip pointer-events-none absolute left-full z-50 ml-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium opacity-0 shadow-lg transition-opacity group-hover:opacity-100">{label}</span>}
      </>}
    </NavLink>
  );
}

export default function AdminSidebar({ collapsed, onNavClick }: AdminSidebarProps) {
  const { admin, isSuperAdmin, adminLogout, hasPermission } = useAdminAuth();
  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.permission || hasPermission(item.permission)),
  })).filter((group) => group.items.length > 0);

  const handleLogout = async () => {
    await adminLogout();
    window.location.href = '/admin/login';
  };

  return (
    <div className="cp-admin-sidebar-inner flex h-full flex-col">
      <div className={`cp-admin-brand flex h-[76px] shrink-0 items-center gap-3 border-b px-4 ${collapsed ? 'justify-center' : ''}`}>
        <span className="cp-admin-brand-mark grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white"><Shield size={17} aria-hidden="true" /></span>
        {!collapsed && <div className="min-w-0"><p className="cp-admin-brand-name truncate text-sm font-bold">HirePulseAI</p><div className="mt-1 flex items-center gap-1.5">{isSuperAdmin ? <><Crown size={10} className="text-amber-500" /><span className="cp-admin-role-label text-[10px] font-semibold">Super Admin</span></> : <span className="cp-admin-role-label text-[10px] font-semibold">Admin workspace</span>}</div></div>}
      </div>

      <nav aria-label="Admin navigation" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {visibleGroups.map((group) => <section key={group.label}>
          {!collapsed && <p className="cp-admin-nav-heading mb-2 px-3 text-[10px] font-bold uppercase tracking-[.14em]">{group.label}</p>}
          {collapsed && <div className="cp-admin-nav-divider mb-2 border-t" />}
          <div className="space-y-1">{group.items.map((item) => <NavItem key={item.to} {...item} collapsed={collapsed} onClick={onNavClick} />)}</div>
        </section>)}
      </nav>

      <div className="cp-admin-account shrink-0 border-t p-3">
        {!collapsed && <div className="cp-admin-account-card mb-2 flex min-w-0 items-center gap-2.5 rounded-xl px-2.5 py-2">
          <span className="cp-admin-avatar grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold">{admin?.name?.[0]?.toUpperCase() ?? 'A'}</span>
          <div className="min-w-0"><p className="cp-admin-account-name truncate text-xs font-semibold">{admin?.name ?? 'Admin'}</p><p className="cp-admin-account-email truncate text-[10px]">{admin?.email}</p></div>
        </div>}
        <button type="button" onClick={handleLogout} title={collapsed ? 'Logout' : undefined} className={`cp-admin-logout flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${collapsed ? 'justify-center px-0' : ''}`}>
          <LogOut size={16} className="shrink-0" aria-hidden="true" />{!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );
}
