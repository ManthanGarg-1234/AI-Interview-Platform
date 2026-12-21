/**
 * components/admin/topbar/NotificationDropdown.jsx
 *
 * Notification entry point. The API does not provide an admin notification
 * feed yet, so this panel communicates the empty state without demo records.
 */

import { useState, useRef, useEffect } from 'react';
import { Bell } from 'lucide-react';

export default function NotificationDropdown() {
  const [open, setOpen]             = useState(false);
  const dropdownRef                 = useRef<HTMLDivElement>(null);
  const triggerRef                  = useRef<HTMLButtonElement>(null);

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

  return (
    <div className="relative" ref={dropdownRef}>

      {/* Bell button */}
      <button
        ref={triggerRef}
        type="button"
        id="admin-notifications-btn"
        onClick={() => setOpen((value) => !value)}
        className="cp-admin-icon-button relative"
        aria-label="Notifications"
        aria-expanded={open}
        aria-controls="admin-notifications-panel"
        aria-haspopup="true"
      >
        <Bell size={16} aria-hidden="true" />
      </button>

      {/* Dropdown panel */}
      {open && (
        <div id="admin-notifications-panel" role="region" aria-label="Notifications" className="cp-admin-dropdown cp-admin-notification-dropdown absolute right-0 top-full mt-2">
          {/* Header */}
          <div className="cp-admin-dropdown-divider flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <Bell size={14} className="text-slate-500" aria-hidden="true" />
              <span className="text-sm font-semibold">Notifications</span>
            </div>
          </div>

          {/* Notification list */}
          <div className="max-h-72 overflow-y-auto">
            <div className="py-10 text-center">
              <Bell size={24} className="mx-auto mb-2 text-slate-400" aria-hidden="true" />
              <p className="text-sm font-medium text-[var(--cp-text)]">You’re all caught up</p>
              <p className="mt-1 px-5 text-xs text-[var(--cp-text-muted)]">There are no notifications to show.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
