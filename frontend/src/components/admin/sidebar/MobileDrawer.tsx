/**
 * components/admin/sidebar/MobileDrawer.jsx
 *
 * Mobile sidebar drawer — slides in from the left on small screens.
 * Features:
 *  - Animated slide-in with backdrop overlay
 *  - Full sidebar content (via AdminSidebar)
 *  - Close button in header
 *  - Closes on backdrop click
 *  - Body scroll lock while open
 *
 * Props:
 *  open    — boolean — whether the drawer is open
 *  onClose — fn      — called to close the drawer
 */

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import AdminSidebar from './AdminSidebar';

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
}

export default function MobileDrawer({ open, onClose }: MobileDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    closeRef.current?.focus();
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab') return;
      const panel = closeRef.current?.closest('[role="dialog"]');
      const items = [...(panel?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') || [])];
      if (!items.length) return;
      const lastItem = items.at(-1);
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); lastItem?.focus(); }
      else if (!event.shiftKey && document.activeElement === lastItem) { event.preventDefault(); items[0]?.focus(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      const menuTrigger = document.getElementById('admin-mobile-menu-btn');
      const returnFocus = menuTrigger || (previousFocus instanceof HTMLElement ? previousFocus : null);
      returnFocus?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <button
        type="button"
        className="cp-admin-drawer-backdrop lg:hidden"
        onClick={onClose}
        aria-label="Close admin navigation"
      />

      <aside
        id="admin-mobile-navigation"
        role="dialog" aria-modal="true" aria-label="Admin navigation"
        className="cp-admin-mobile-drawer fixed left-0 top-0 h-full lg:hidden"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="cp-admin-drawer-close"
          aria-label="Close sidebar"
        ><X size={16} aria-hidden="true" /></button>
        <AdminSidebar collapsed={false} onNavClick={onClose} />
      </aside>
    </>
  );
}
