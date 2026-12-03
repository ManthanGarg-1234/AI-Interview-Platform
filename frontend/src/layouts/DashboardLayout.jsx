import { useCallback, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '@/components/navigation/Sidebar';
import Topbar from '@/components/navigation/Topbar';
import { PageTransition } from '@/components/ui';

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);
  const openSidebar = useCallback(() => setSidebarOpen(true), []);

  return (
    <div className="cp-app-shell student-app-shell fixed inset-0 flex min-h-0 overflow-hidden">
      <a className="cp-skip-link" href="#student-main-content">Skip to main content</a>
      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />
      <div className="cp-app-main flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar onMenuClick={openSidebar} sidebarOpen={sidebarOpen} />
        <main id="student-main-content" tabIndex={-1} className="cp-content-scroll min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="cp-page-container page-shell">
            <PageTransition><Outlet /></PageTransition>
          </div>
        </main>
      </div>
    </div>
  );
}
