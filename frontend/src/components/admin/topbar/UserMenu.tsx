/**
 * components/admin/topbar/UserMenu.jsx
 *
 * Admin user menu dropdown triggered by clicking the avatar.
 * Features:
 *  - Shows admin name, email, role badge
 *  - Quick links: Profile, Settings
 *  - Logout with spinner
 *  - Closes on outside click
 *
 * Reads admin data from AdminAuthContext.
 */

import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, Settings, LogOut, ChevronDown, Shield, User } from 'lucide-react';
import { useAdminAuth } from '@/context';

export default function UserMenu() {
  const [open, setOpen]         = useState(false);
  const [loggingOut, setLogout] = useState(false);
  const dropdownRef             = useRef<HTMLDivElement>(null);
  const triggerRef              = useRef<HTMLButtonElement>(null);
  const navigate                = useNavigate();

  const { admin, isSuperAdmin, adminLogout } = useAdminAuth();

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event: globalThis.PointerEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleLogout = async () => {
    setLogout(true);
    await adminLogout();
    navigate('/admin/login');
  };

  const initial = admin?.name?.[0]?.toUpperCase() ?? 'A';

  return (
    <div className="relative" ref={dropdownRef}>

      {/* Trigger button */}
      <button
        ref={triggerRef}
        type="button"
        id="admin-user-menu-btn"
        onClick={() => setOpen((value) => !value)}
        className="cp-admin-user-trigger flex items-center gap-2.5 rounded-xl py-1.5 pl-2 pr-3"
        aria-label="Admin user menu"
        aria-expanded={open}
        aria-controls="admin-user-menu-panel"
        aria-haspopup="true"
      >
        {/* Avatar */}
        <div className="cp-admin-avatar flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold">
          {initial}
        </div>

        {/* Name + role (hidden on small screens) */}
        <div className="hidden sm:block text-left min-w-0">
          <p className="text-white text-xs font-semibold truncate max-w-[100px]">
            {admin?.name ?? 'Admin'}
          </p>
          <p className={`text-[10px] font-medium ${isSuperAdmin ? 'cp-admin-role-super' : 'cp-admin-role'}`}>
            {isSuperAdmin ? 'Super Admin' : 'Admin'}
          </p>
        </div>

        <ChevronDown
          size={13}
          className={`text-slate-500 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div id="admin-user-menu-panel" className="cp-admin-dropdown cp-admin-user-dropdown absolute right-0 top-full mt-2">
          {/* Profile header */}
          <div className="cp-admin-dropdown-divider border-b px-4 py-4">
            <div className="flex items-center gap-3">
              <div className="cp-admin-avatar flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold">
                {initial}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--cp-text)]">{admin?.name}</p>
                <p className="truncate text-xs text-[var(--cp-text-muted)]">{admin?.email}</p>
              </div>
            </div>

            {/* Role badge */}
            <div className="mt-3">
              {isSuperAdmin ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold cp-admin-role-super">
                  <Crown size={10} />
                  Super Admin
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/20 bg-brand-500/10 px-2.5 py-1 text-xs font-semibold cp-admin-role">
                  <Shield size={10} />
                  Admin
                </span>
              )}
            </div>
          </div>

          {/* Menu items */}
          <div className="p-1.5">
            <button
              type="button"
              onClick={() => { navigate('/admin/settings'); setOpen(false); }}
              className="cp-admin-dropdown-item text-sm"
            >
              <Settings size={15} />
              Settings
            </button>

            <div className="cp-admin-dropdown-divider mt-1 border-t pt-1">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="cp-admin-dropdown-item cp-admin-dropdown-danger text-sm disabled:opacity-60"
              >
                <LogOut size={15} />
                {loggingOut ? 'Logging out…' : 'Logout'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
