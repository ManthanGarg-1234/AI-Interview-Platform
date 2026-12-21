import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { searchAdminGlobal } from '@/services/admin.service';
import { getApiErrorMessage } from '@/lib/apiError';

interface AdminSearchItem {
  _id: string;
  name?: string;
  email?: string;
  originalName?: string;
  subject?: string;
  transactionId?: string;
  userId?: { email?: string };
  status?: string;
  parseStatus?: string;
}

type AdminSearchType = 'users' | 'resumes' | 'supportCases' | 'transactions';

const RESULT_LINKS: Record<AdminSearchType, string> = {
  users: '/admin/users',
  resumes: '/admin/resumes',
  supportCases: '/admin/support',
  transactions: '/admin/payments',
};

export default function GlobalAdminSearch() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Partial<Record<AdminSearchType, AdminSearchItem[]>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  useEffect(() => {
    const currentRequest = ++requestId.current;
    if (query.trim().length < 2) {
      setResults(null);
      setError('');
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    setError('');
    const timeout = window.setTimeout(async () => {
      try {
        const response = await searchAdminGlobal(query.trim());
        if (currentRequest === requestId.current) setResults(response.results || {});
      } catch (err: unknown) {
        if (currentRequest === requestId.current) {
          setError(getApiErrorMessage(err, 'Search is unavailable.'));
          setResults(null);
        }
      } finally {
        if (currentRequest === requestId.current) setLoading(false);
      }
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [query]);

  const sections = Object.entries(results || {})
    .filter((entry): entry is [AdminSearchType, AdminSearchItem[]] =>
      entry[0] in RESULT_LINKS && Array.isArray(entry[1]) && entry[1].length > 0);

  function openResult(type: AdminSearchType, item: AdminSearchItem) {
    setQuery('');
    setResults(null);
    navigate(`${RESULT_LINKS[type]}?search=${encodeURIComponent(item.name || item.email || item.originalName || item.subject || item.transactionId || item._id)}`);
  }

  return (
    <div className="relative hidden md:block">
      <label htmlFor="admin-global-search" className="sr-only">Search users, resumes, support cases, and transactions</label>
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
      <input
        id="admin-global-search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search platform…"
        autoComplete="off"
        className="cp-admin-search-input"
      />
      {query && (
        <button type="button" onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500" aria-label="Clear search">
          <X size={14} aria-hidden="true" />
        </button>
      )}
      {query.trim().length >= 2 && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[28rem] rounded-xl border border-surface-border bg-surface-card p-3 shadow-xl">
          {loading && <p role="status" className="text-xs text-slate-500">Searching…</p>}
          {!loading && error && <p role="alert" className="text-xs text-red-400">{error}</p>}
          {!loading && !error && sections.length === 0 && <p className="text-xs text-slate-500">No matching records.</p>}
          {!loading && !error && sections.map(([type, rows]) => (
            <section key={type} aria-label={type} className="mb-3 last:mb-0">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{type}</p>
              <div className="space-y-1">
                {rows.slice(0, 5).map((item) => (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => openResult(type, item)}
                    className="w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-surface-hover"
                  >
                    <span className="block font-medium text-ink">{item.name || item.originalName || item.subject || item.transactionId}</span>
                    <span className="block truncate text-slate-500">{item.email || item.userId?.email || item.status || item.parseStatus}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
