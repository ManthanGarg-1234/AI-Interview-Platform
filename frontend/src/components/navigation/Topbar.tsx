import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Menu, UserRound, FileText, LogOut } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import ThemeToggle from '@/components/ui/ThemeToggle';

const TITLES: Array<[RegExp, string]> = [
  [/^\/dashboard$/, 'Dashboard'], [/^\/interviews\/new$/, 'New interview'], [/^\/interviews\/[^/]+\/session$/, 'Interview room'],
  [/^\/interviews$/, 'Interviews'], [/^\/sessions\/[^/]+\/results$/, 'Interview results'], [/^\/sessions$/, 'Interview history'],
  [/^\/resumes$/, 'Resumes'], [/^\/profile$/, 'Profile'], [/^\/student\/coding-practice$/, 'Coding practice'],
  [/^\/applications$/, 'Job applications'], [/^\/job-match$/, 'Job match explorer'], [/^\/skill-gaps$/, 'Skill gap analyzer'],
  [/^\/copilot$/, 'Ask Pulse'],
];

interface TopbarProps {
  onMenuClick: () => void;
  sidebarOpen: boolean;
}

export default function Topbar({ onMenuClick, sidebarOpen }: TopbarProps) {
  const { user, logout } = useAuthStore();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const title = TITLES.find(([pattern]) => pattern.test(pathname))?.[1] || 'HirePulseAI';

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnOutside = (event: globalThis.PointerEvent) => { if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false); };
    const closeOnEscape = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', closeOnOutside);
    window.addEventListener('keydown', closeOnEscape);
    return () => { document.removeEventListener('pointerdown', closeOnOutside); window.removeEventListener('keydown', closeOnEscape); };
  }, [menuOpen]);

  const signOut = () => { logout(); setMenuOpen(false); navigate('/login'); };
  const initial = user?.name?.charAt(0)?.toUpperCase() || 'U';

  return (
    <header className="cp-student-topbar z-30 flex h-[72px] shrink-0 items-center justify-between border-b px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" onClick={onMenuClick} className="cp-topbar-menu -ml-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl lg:hidden" aria-label="Open navigation" aria-expanded={Boolean(sidebarOpen)} aria-controls="student-mobile-navigation"><Menu size={20} aria-hidden="true" /></button>
        <div className="min-w-0"><p className="cp-topbar-context truncate text-[11px] font-semibold uppercase tracking-[.12em]">HirePulseAI <span className="px-1 opacity-50">/</span></p><h1 className="cp-topbar-title truncate text-base font-semibold sm:text-[17px]">{title}</h1></div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <ThemeToggle />
        <div className="relative ml-1" ref={menuRef}>
          <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-haspopup="menu" aria-expanded={menuOpen} aria-controls="student-account-menu" aria-label="Open account menu" className="cp-account-trigger flex items-center gap-2 rounded-xl p-1.5 pr-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cp-brand)]">
            <span className="cp-avatar-fallback grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full text-sm font-bold">{user?.avatar ? <img src={user.avatar} alt="" className="h-full w-full object-cover" /> : initial}</span>
            <span className="hidden max-w-36 text-left sm:block"><span className="cp-account-name block truncate text-sm font-semibold">{user?.name || 'Account'}</span><span className="cp-account-role block text-xs capitalize">{user?.role || 'candidate'}</span></span>
            <ChevronDown size={15} className={`cp-account-chevron hidden transition-transform sm:block ${menuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {menuOpen && <div id="student-account-menu" role="menu" className="cp-account-menu absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-2xl border p-1.5 shadow-xl">
            <div className="cp-account-menu-header border-b px-3 py-3"><p className="cp-account-name truncate text-sm font-semibold">{user?.name || 'Account'}</p><p className="cp-account-role truncate text-xs">{user?.email}</p></div>
            <Link role="menuitem" to="/profile" onClick={() => setMenuOpen(false)} className="cp-account-menu-item flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm"><UserRound size={16} />Profile</Link>
            <Link role="menuitem" to="/resumes" onClick={() => setMenuOpen(false)} className="cp-account-menu-item flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm"><FileText size={16} />Resumes</Link>
            <button role="menuitem" type="button" onClick={signOut} className="cp-account-menu-item cp-account-menu-danger flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm"><LogOut size={16} />Sign out</button>
          </div>}
        </div>
      </div>
    </header>
  );
}
