import { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAppContext } from '@/context';
import AdminSidebar from '@/components/admin/sidebar/AdminSidebar';
import MobileDrawer from '@/components/admin/sidebar/MobileDrawer';
import AdminTopbar from '@/components/admin/topbar/AdminTopbar';
import { PageTransition } from '@/components/ui';

const getStored = <T,>(key: string, fallback: T): T => {
  try {
    const value = localStorage.getItem(key);
    if (value === null) return fallback;
    const storedValue: unknown = JSON.parse(value);
    return storedValue as T;
  } catch {
    return fallback;
  }
};

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(() => getStored<boolean>('admin-sidebar-collapsed', false));
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, setTheme } = useAppContext();
  const darkMode = theme === 'dark';
  const sidebarWidth = collapsed ? 'w-[76px]' : 'w-[256px]';

  useEffect(() => {
    try {
      localStorage.setItem('admin-sidebar-collapsed', JSON.stringify(collapsed));
    } catch {
      // Sidebar preference is optional when storage is unavailable.
    }
  }, [collapsed]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) setMobileOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div data-theme={darkMode ? 'dark' : 'light'} className="cp-app-shell admin-shell fixed inset-0 flex min-h-0 overflow-hidden">
      <a className="cp-skip-link" href="#admin-main-content">Skip to main content</a>
      <aside className={`cp-admin-sidebar relative hidden flex-shrink-0 flex-col transition-[width] duration-300 ease-out lg:flex ${sidebarWidth}`}>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <AdminSidebar collapsed={collapsed} onNavClick={() => {}} />
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="cp-sidebar-collapse absolute -right-3 top-20 z-20 grid h-7 w-7 place-items-center rounded-full"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </aside>

      <MobileDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} />

      <div className="cp-app-main flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <AdminTopbar
          onMenuClick={() => setMobileOpen(true)}
          isMenuOpen={mobileOpen}
          darkMode={darkMode}
          onDarkToggle={() => setTheme(darkMode ? 'light' : 'dark')}
        />
        <main id="admin-main-content" tabIndex={-1} className="cp-content-scroll min-h-0 min-w-0 flex-1 overflow-y-auto">
          <div className="cp-admin-content mx-auto w-full max-w-[1680px] p-4 sm:p-5 lg:p-8">
            <div className="cp-admin-workspace">
              <PageTransition><Outlet /></PageTransition>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
