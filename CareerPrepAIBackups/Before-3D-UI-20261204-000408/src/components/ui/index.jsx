import { cloneElement, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';

const buttonStyles = {
  primary: 'cp-button cp-button-primary',
  secondary: 'cp-button cp-button-secondary',
  ghost: 'cp-button cp-button-ghost',
  danger: 'cp-button cp-button-danger',
};

export function Button({ variant = 'primary', icon, className = '', children, type = 'button', ...props }) {
  return (
    <button type={type} className={`${buttonStyles[variant] || buttonStyles.primary} ${className}`} {...props}>
      {icon}{children}
    </button>
  );
}

export function IconButton({ icon, label, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`cp-icon-button ${className}`}
      {...props}
    >
      {cloneElement(icon, { 'aria-hidden': true, size: 18 })}
    </button>
  );
}

export function Card({ className = '', children, ...props }) {
  return (
    <div className={`cp-card ${className}`} {...props}>
      {children}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, action, className = '' }) {
  return (
    <header className={`cp-page-header ${className}`}>
      <div className="min-w-0">
        {eyebrow && <p className="cp-eyebrow">{eyebrow}</p>}
        <h1 className="cp-page-title">{title}</h1>
        {description && <p className="cp-page-description">{description}</p>}
      </div>
      {action && <div className="cp-page-actions">{action}</div>}
    </header>
  );
}

const metricTones = {
  brand: 'cp-tone-brand',
  green: 'cp-tone-green',
  amber: 'cp-tone-amber',
  slate: 'cp-tone-slate',
};

export function MetricCard({ label, value, detail, icon: Icon, tone = 'brand' }) {
  return (
    <article className="cp-metric-card">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="cp-metric-label">{label}</p>
          <p className="cp-metric-value">{value ?? '—'}</p>
        </div>
        {Icon && (
          <span className={`cp-metric-icon ${metricTones[tone] || metricTones.brand}`}>
            <Icon size={18} aria-hidden="true" />
          </span>
        )}
      </div>
      {detail && <p className="cp-metric-detail">{detail}</p>}
    </article>
  );
}

export function StatusBadge({ children, tone = 'slate' }) {
  const allowedTones = ['success', 'warning', 'danger', 'brand', 'info', 'slate'];
  const safeTone = allowedTones.includes(tone) ? tone : 'slate';
  return <span className={`cp-status-badge cp-status-${safeTone}`}>{children}</span>;
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="cp-empty-state">
      {Icon && <span className="cp-empty-icon"><Icon size={22} aria-hidden="true" /></span>}
      <h3 className="cp-empty-title">{title}</h3>
      {description && <p className="cp-empty-description">{description}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Unable to load this section', message, onRetry, retryLabel = 'Retry', className = '' }) {
  return (
    <div role="alert" className={`card p-5 border-l-4 border-l-[var(--cp-danger)] ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--cp-danger-soft)] text-[var(--cp-danger-ink)]">
            <AlertCircle size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{title}</p>
            {message && <p className="mt-1 text-xs leading-relaxed text-ink-muted">{message}</p>}
          </div>
        </div>
        {onRetry && (
          <button type="button" onClick={onRetry} className="btn-secondary text-xs shrink-0">
            <RefreshCw size={14} aria-hidden="true" /> {retryLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export function Pagination({ page, totalPages, onPageChange, className = '' }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className={`flex items-center justify-between gap-4 px-4 py-3 border-t border-surface-border ${className}`}>
      <p className="text-xs text-ink-muted">Page {page} of {totalPages}</p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
          className="btn-secondary !min-h-9 !px-3 !py-1.5 text-xs"
        >
          <ChevronLeft size={14} aria-hidden="true" /> Prev
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
          className="btn-secondary !min-h-9 !px-3 !py-1.5 text-xs"
        >
          Next <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

export function ProgressBar({ value = 0, label, className = '' }) {
  const safeValue = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={className}>
      {label && <div className="cp-progress-label"><span>{label}</span><span>{safeValue}%</span></div>}
      <div className="cp-progress-track" role="progressbar" aria-label={label || 'Progress'} aria-valuemin="0" aria-valuemax="100" aria-valuenow={safeValue}>
        <div className="cp-progress-value" style={{ width: `${safeValue}%` }} />
      </div>
    </div>
  );
}

export function SkeletonBlock({ className = '' }) {
  return <div aria-hidden="true" className={`cp-skeleton ${className}`} />;
}

export function PageTransition({ children, className = '' }) {
  const { pathname } = useLocation();
  const reducedMotion = useReducedMotion();
  return (
    <motion.div
      key={pathname}
      className={className}
      initial={reducedMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function ConfirmationDialog({ open, title, description, confirmLabel = 'Confirm', cancelLabel = 'Cancel', busy = false, onConfirm, onCancel }) {
  const cancelRef = useRef(null);
  const dialogRef = useRef(null);
  const callbacksRef = useRef({ onCancel, busy });
  callbacksRef.current = { onCancel, busy };

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cancelRef.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !callbacksRef.current.busy) callbacksRef.current.onCancel();
      if (event.key !== 'Tab') return;
      const controls = [...(dialogRef.current?.querySelectorAll('button:not([disabled])') || [])];
      if (!controls.length) {
        event.preventDefault();
        dialogRef.current?.focus();
      } else if (event.shiftKey && document.activeElement === controls[0]) {
        event.preventDefault();
        controls[controls.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === controls[controls.length - 1]) {
        event.preventDefault();
        controls[0].focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (open && busy) dialogRef.current?.focus();
  }, [open, busy]);

  const reducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="cp-dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) onCancel();
          }}
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.14, ease: 'easeOut' }}
        >
          <motion.section
            ref={dialogRef}
            tabIndex={-1}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirmation-title"
            aria-describedby="confirmation-description"
            className="cp-dialog"
            initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 4, scale: 0.995 }}
            transition={{ duration: reducedMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 id="confirmation-title" className="cp-dialog-title">{title}</h2>
            <p id="confirmation-description" className="cp-dialog-description">{description}</p>
            <div className="mt-6 flex justify-end gap-3">
              <button ref={cancelRef} type="button" className="cp-button cp-button-secondary" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
              <button type="button" className="cp-button cp-button-danger" disabled={busy} onClick={onConfirm}>{busy ? 'Working…' : confirmLabel}</button>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
