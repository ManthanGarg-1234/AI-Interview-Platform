/**
 * components/admin/topbar/AdminTopbar.jsx
 *
 * The top navigation bar of the admin panel.
 * Composed of:
 *  - Left: Mobile hamburger menu + Breadcrumb
 *  - Right: Dark mode toggle + NotificationDropdown + UserMenu
 *
 * Props:
 *  onMenuClick  — fn       — called when hamburger is clicked (mobile)
 *  darkMode     — boolean  — current dark mode state
 *  onDarkToggle — fn       — toggles dark mode
 */

import { Menu, Sun, Moon } from 'lucide-react';
import Breadcrumb            from './Breadcrumb';
import NotificationDropdown  from './NotificationDropdown';
import UserMenu              from './UserMenu';
import GlobalAdminSearch     from './GlobalAdminSearch';

interface AdminTopbarProps {
  onMenuClick: () => void;
  darkMode: boolean;
  onDarkToggle: () => void;
  isMenuOpen: boolean;
}

export default function AdminTopbar({ onMenuClick, darkMode, onDarkToggle, isMenuOpen }: AdminTopbarProps) {
  return (
    <header className="cp-admin-topbar z-20 flex h-16 flex-shrink-0 items-center justify-between px-4 lg:px-6">

      {/* ── Left section ──────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        {/* Mobile hamburger */}
        <button
          type="button"
          id="admin-mobile-menu-btn"
          onClick={onMenuClick}
          className="cp-admin-icon-button lg:hidden"
          aria-label="Open sidebar"
          aria-expanded={Boolean(isMenuOpen)}
          aria-controls="admin-mobile-navigation"
        >
          <Menu size={18} aria-hidden="true" />
        </button>

        {/* Breadcrumb */}
        <Breadcrumb />
      </div>

      {/* ── Right section ─────────────────────────────────────── */}
      <div className="flex items-center gap-2">
        <GlobalAdminSearch />

        {/* Dark mode toggle */}
        <button
          type="button"
          id="admin-dark-mode-btn"
          onClick={onDarkToggle}
          className="cp-admin-icon-button"
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={darkMode}
          title={darkMode ? 'Light mode' : 'Dark mode'}
        >
          {darkMode
            ? <Sun size={16} className="text-amber-400" aria-hidden="true" />
            : <Moon size={16} aria-hidden="true" />
          }
        </button>

        {/* Notification bell */}
        <NotificationDropdown />

        {/* User menu */}
        <UserMenu />
      </div>
    </header>
  );
}
