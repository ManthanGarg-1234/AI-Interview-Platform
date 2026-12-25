import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BrainCircuit, LayoutDashboard, MessageSquarePlus, ClipboardList, FileText,
  History, UserRound, LogOut, X, Code2, Briefcase, Target, ChevronLeft, ChevronRight,
  Network, Github, BookOpen, Boxes,
  LifeBuoy,
} from 'lucide-react';
import { useAuthStore, type CandidateUser } from '@/store/authStore';

const NAV_GROUPS = [
  { label: 'Overview', items: [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', end: true },
    { to: '/readiness', icon: Target, label: 'Readiness center', candidateOnly: true },
    { to: '/copilot', icon: BrainCircuit, label: 'Ask Pulse', candidateOnly: true },
  ] },
  { label: 'Practice', items: [
    { to: '/interviews', icon: ClipboardList, label: 'Interviews', end: true },
    { to: '/interviews/new', icon: MessageSquarePlus, label: 'New interview' },
    { to: '/student/coding-practice', icon: Code2, label: 'Coding practice', candidateOnly: true },
    { to: '/assessments', icon: ClipboardList, label: 'CS assessments', candidateOnly: true },
    { to: '/sessions', icon: History, label: 'Interview history' },
    { to: '/system-design', icon: Network, label: 'System design studio', candidateOnly: true },
    { to: '/github', icon: Github, label: 'GitHub portfolio', candidateOnly: true },
    { to: '/story-bank', icon: BookOpen, label: 'STAR story bank', candidateOnly: true },
    { to: '/preparation-packs', icon: Boxes, label: 'Preparation packs', candidateOnly: true },
    { to: '/support', icon: LifeBuoy, label: 'Support', candidateOnly: true },
  ] },
  { label: 'Your workspace', items: [
    { to: '/applications', icon: Briefcase, label: 'Job applications', candidateOnly: true },
    { to: '/job-match', icon: Target, label: 'Job match explorer', candidateOnly: true },
    { to: '/skill-gaps', icon: Target, label: 'Skill gap analyzer', candidateOnly: true },
    { to: '/resumes', icon: FileText, label: 'Resumes' },
    { to: '/profile', icon: UserRound, label: 'Profile' },
  ] },
];

const loadCollapsed = () => {
  try { return localStorage.getItem('hirepulse-sidebar-collapsed') === 'true'; }
  catch { return false; }
};

interface SidebarProps {
  isOpen: boolean;
  onClose?: () => void;
}

interface SidebarContentProps {
  user: CandidateUser | null;
  collapsed: boolean;
  pathname: string;
  onNavigate?: () => void;
  onLogout: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(loadCollapsed);
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    try { localStorage.setItem('hirepulse-sidebar-collapsed', String(collapsed)); }
    catch { /* Sidebar preference is optional. */ }
  }, [collapsed]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose?.();
      if (event.key !== 'Tab') return;
      const controls = [...(drawerRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') || [])];
      if (!controls.length) return;
      if (event.shiftKey && document.activeElement === controls[0]) {
        event.preventDefault(); controls[controls.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === controls[controls.length - 1]) {
        event.preventDefault(); controls[0].focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      const trigger = document.querySelector<HTMLElement>('[aria-label="Open navigation"]');
      const returnFocus = trigger || (previousFocus instanceof HTMLElement ? previousFocus : null);
      returnFocus?.focus();
    };
  }, [isOpen, onClose]);

  const handleLogout = () => { logout(); onClose?.(); navigate('/login'); };
  const content = <SidebarContent user={user} collapsed={collapsed} pathname={location.pathname} onNavigate={onClose} onLogout={handleLogout} />;

  return (
    <>
      <aside className={`cp-student-sidebar relative hidden shrink-0 flex-col border-r transition-[width] duration-300 lg:flex ${collapsed ? 'w-[76px]' : 'w-[264px]'}`} aria-label="Student workspace sidebar">
        {content}
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          className="cp-sidebar-collapse absolute bottom-24 right-[-14px] z-20 hidden h-7 w-7 items-center justify-center rounded-full border shadow-sm transition hover:text-brand-700 lg:flex"
        >
          {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>
      </aside>

      {isOpen && (
        <div className="cp-student-drawer-layer fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close navigation" onClick={onClose} className="cp-student-drawer-backdrop absolute inset-0 h-full w-full" />
          <aside id="student-mobile-navigation" ref={drawerRef} role="dialog" aria-modal="true" aria-label="Main navigation" className="cp-mobile-sidebar relative z-10 flex h-full w-[min(88vw,320px)] flex-col border-r shadow-2xl">
            <button ref={closeRef} type="button" onClick={onClose} className="cp-drawer-close absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-xl" aria-label="Close navigation"><X size={18} /></button>
            <SidebarContent user={user} collapsed={false} pathname={location.pathname} onNavigate={onClose} onLogout={handleLogout} />
          </aside>
        </div>
      )}
    </>
  );
}

function SidebarContent({ user, collapsed, pathname, onNavigate, onLogout }: SidebarContentProps) {
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.candidateOnly || user?.role === 'candidate'),
  }));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={`cp-sidebar-brand flex h-[76px] shrink-0 items-center gap-3 border-b px-5 ${collapsed ? 'justify-center px-2' : ''}`}>
        <span className="cp-sidebar-mark grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white"><BrainCircuit size={21} aria-hidden="true" /></span>
        {!collapsed && <span className="min-w-0"><span className="block font-display text-base font-bold tracking-tight">Hire<span className="cp-brand-wordmark">PulseAI</span></span><span className="cp-sidebar-subtitle block text-[11px]">Interview preparation</span></span>}
      </div>

      <nav aria-label="Main navigation" className="cp-sidebar-nav min-h-0 flex-1 overflow-y-auto px-3 py-5">
        {groups.map((group) => (
          <section key={group.label} className="cp-sidebar-nav-section">
            {!collapsed && <h2 className="cp-sidebar-group-label mb-2 px-3 text-[10px] font-bold uppercase tracking-[.14em]">{group.label}</h2>}
            <div className="flex flex-col gap-1">
              {group.items.map(({ to, icon: Icon, label, end }) => (
                <NavLink key={to} to={to} end={end} title={collapsed ? label : undefined} onClick={onNavigate}
                  className={({ isActive }) => `cp-nav-link cp-sidebar-nav-item group flex items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${collapsed ? 'justify-center px-2' : ''} ${isActive ? 'cp-nav-link-active' : 'cp-nav-link-idle'}`}>
                  {({ isActive }) => <>
                    <Icon size={18} className="shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="truncate">{label}</span>}
                    <span className="sr-only">{pathname === to ? ', current page' : ''}</span>
                  </>}
                </NavLink>
              ))}
            </div>
          </section>
        ))}
      </nav>

      <div className={`cp-sidebar-account shrink-0 border-t p-3 ${collapsed ? 'flex justify-center' : ''}`}>
        {!collapsed && <div className="mb-3 flex min-w-0 items-center gap-3 px-1">
          <div className="cp-avatar-fallback grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full text-sm font-semibold">
            {user?.avatar ? <img src={user.avatar} alt="" className="h-full w-full object-cover" /> : user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="min-w-0"><p className="cp-sidebar-user-name truncate text-sm font-semibold">{user?.name || 'Account'}</p><p className="cp-sidebar-user-email truncate text-xs">{user?.email}</p></div>
        </div>}
        <button type="button" onClick={onLogout} title={collapsed ? 'Sign out' : undefined} className={`cp-sidebar-logout flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${collapsed ? 'w-10 justify-center px-0' : ''}`}>
          <LogOut size={17} aria-hidden="true" />{!collapsed && 'Sign out'}
        </button>
      </div>
    </div>
  );
}
