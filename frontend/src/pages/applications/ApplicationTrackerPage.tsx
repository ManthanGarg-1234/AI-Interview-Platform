import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase, CalendarClock, ExternalLink, FileText, History, LayoutGrid,
  List, Pencil, Plus, Search, Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  Button, Card, ConfirmationDialog, EmptyState, ErrorState, MetricCard,
  PageHeader, SkeletonBlock, StatusBadge,
} from '@/components/ui';
import { applicationAPI, resumeAPI, sessionAPI } from '@/services/api';
import type { FormEvent } from 'react';
import { getApiErrorMessage } from '@/lib/apiError';

const STATUSES = [
  { value: 'saved', label: 'Saved' },
  { value: 'applied', label: 'Applied' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

interface InterviewRound {
  _id?: string;
  roundName: string;
  scheduledAt: string;
  notes: string;
  status: string;
}

interface ApplicationForm {
  companyName: string;
  jobTitle: string;
  location: string;
  jobUrl: string;
  status: string;
  applicationDate: string;
  deadline: string;
  reminderAt: string;
  notes: string;
  resumeId: string;
  linkedSessionIds: string[];
  interviewSchedule: InterviewRound[];
}

interface Application {
  _id: string;
  companyName: string;
  jobTitle: string;
  location?: string;
  jobUrl?: string;
  status: string;
  applicationDate?: string;
  deadline?: string;
  reminderAt?: string;
  notes?: string;
  resumeId?: string;
  linkedSessionIds?: Array<string | { _id: string }>;
  interviewSchedule?: InterviewRound[];
}

interface ResumeOption {
  _id: string;
  originalName?: string;
  fileName?: string;
}

interface SessionOption {
  _id: string;
  createdAt: string;
  interviewId?: { jobTitle?: string };
}

interface ApplicationSummary extends Record<string, number | undefined> {
  applied?: number;
  assessment?: number;
  interview?: number;
  dueSoon?: number;
  overdue?: number;
  followUpsDue?: number;
}

const EMPTY_FORM: ApplicationForm = {
  companyName: '',
  jobTitle: '',
  location: '',
  jobUrl: '',
  status: 'saved',
  applicationDate: '',
  deadline: '',
  reminderAt: '',
  notes: '',
  resumeId: '',
  linkedSessionIds: [],
  interviewSchedule: [],
};

const dateForInput = (value: string | Date | null | undefined, includeTime = false) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString();
  return localDate.slice(0, includeTime ? 16 : 10);
};

const dateLabel = (value: string | null | undefined) => value
  ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  : null;

export default function ApplicationTrackerPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [summary, setSummary] = useState<ApplicationSummary>({});
  const [resumes, setResumes] = useState<ResumeOption[]>([]);
  const [sessions, setSessions] = useState<SessionOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [referenceWarning, setReferenceWarning] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('updatedAt');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [view, setView] = useState('list');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState<ApplicationForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyStatusId, setBusyStatusId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Application | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { data } = await applicationAPI.getAll({
        page,
        limit: 50,
        status: statusFilter,
        sort,
        search,
      });
      setApplications(data.applications || []);
      setSummary(data.summary || {});
      setTotalPages(data.totalPages || 1);

      const references = await Promise.allSettled([
        resumeAPI.getAll(),
        sessionAPI.getAll({ page: 1, limit: 100 }),
      ]);
      setResumes(references[0].status === 'fulfilled' ? references[0].value.data.resumes || [] : []);
      setSessions(references[1].status === 'fulfilled' ? references[1].value.data.sessions || [] : []);
      const failedReferences = references
        .map((result, index) => result.status === 'rejected' ? (index === 0 ? 'resumes' : 'interviews') : null)
        .filter(Boolean);
      setReferenceWarning(failedReferences.length
        ? `Could not load ${failedReferences.join(' and ')} for linking. You can still manage applications.`
        : '');
    } catch (error) {
      setLoadError(getApiErrorMessage(error, 'Could not load your job applications.'));
    } finally {
      setLoading(false);
    }
  }, [page, search, sort, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const openNewForm = () => {
    setEditingId('');
    setForm({ ...EMPTY_FORM, interviewSchedule: [] });
    setFormOpen(true);
  };

  const openEditForm = (application: Application) => {
    setEditingId(application._id);
    setForm({
      companyName: application.companyName || '',
      jobTitle: application.jobTitle || '',
      location: application.location || '',
      jobUrl: application.jobUrl || '',
      status: application.status || 'saved',
      applicationDate: dateForInput(application.applicationDate),
      deadline: dateForInput(application.deadline),
      reminderAt: dateForInput(application.reminderAt, true),
      notes: application.notes || '',
      resumeId: application.resumeId || '',
      linkedSessionIds: (application.linkedSessionIds || []).map((id) => typeof id === 'string' ? id : id._id),
      interviewSchedule: (application.interviewSchedule || []).map((round) => ({
        roundName: round.roundName || '',
        scheduledAt: dateForInput(round.scheduledAt, true),
        notes: round.notes || '',
        status: round.status || 'scheduled',
      })),
    });
    setFormOpen(true);
  };

  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        applicationDate: form.applicationDate || null,
        deadline: form.deadline || null,
        reminderAt: form.reminderAt || null,
        resumeId: form.resumeId || null,
        interviewSchedule: form.interviewSchedule.filter((round) => round.scheduledAt),
      };
      if (editingId) {
        await applicationAPI.update(editingId, payload);
        toast.success('Application updated.');
      } else {
        await applicationAPI.create(payload);
        toast.success('Application saved.');
        setPage(1);
      }
      setFormOpen(false);
      setEditingId('');
      await load();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not save this application.'));
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (application: Application, status: string) => {
    setBusyStatusId(application._id);
    try {
      await applicationAPI.update(application._id, { status });
      await load();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not update the application status.'));
    } finally {
      setBusyStatusId('');
    }
  };

  const removeApplication = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await applicationAPI.delete(deleteTarget._id);
      setDeleteTarget(null);
      toast.success('Application removed.');
      await load();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not remove this application.'));
    } finally {
      setDeleting(false);
    }
  };

  const sessionLabels = useMemo(() => new Map(sessions.map((session) => [
    String(session._id),
    session.interviewId?.jobTitle || 'Mock interview',
  ])), [sessions]);

  const renderApplication = (application: Application) => (
    <Card key={application._id} className="space-y-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-[var(--cp-text)]">{application.jobTitle}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--cp-text-muted)]">
            <Briefcase size={14} aria-hidden="true" /> {application.companyName}
          </p>
        </div>
        {application.jobUrl && (
          <a href={application.jobUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${application.jobTitle} job posting`} className="cp-icon-button shrink-0">
            <ExternalLink size={16} aria-hidden="true" />
          </a>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <StatusBadge tone={application.status === 'offer' ? 'success' : application.status === 'rejected' ? 'danger' : 'brand'}>
          {STATUSES.find((item) => item.value === application.status)?.label || application.status}
        </StatusBadge>
        {application.location && <span className="text-[var(--cp-text-muted)]">{application.location}</span>}
      </div>

      <div className="grid gap-1 text-xs text-[var(--cp-text-muted)]">
        {application.applicationDate && <span>Applied {dateLabel(application.applicationDate)}</span>}
        {application.deadline && <span>Deadline {dateLabel(application.deadline)}</span>}
        {application.reminderAt && <span>Reminder date {new Date(application.reminderAt).toLocaleString()}</span>}
        {application.resumeId && <span className="flex items-center gap-1"><FileText size={13} aria-hidden="true" /> Resume linked</span>}
        {(application.linkedSessionIds?.length ?? 0) > 0 && (
          <span className="flex items-center gap-1"><History size={13} aria-hidden="true" />
            {application.linkedSessionIds?.map((id) => sessionLabels.get(typeof id === 'string' ? id : id._id) || 'Interview session').join(', ')}
          </span>
        )}
        {application.interviewSchedule?.map((round) => (
          <span key={round._id || `${round.roundName}-${round.scheduledAt}`} className="flex items-center gap-1">
            <CalendarClock size={13} aria-hidden="true" /> {round.roundName}: {new Date(round.scheduledAt).toLocaleString()}
          </span>
        ))}
      </div>

      {application.notes && <p className="whitespace-pre-wrap border-t border-[rgb(var(--cp-border))] pt-3 text-sm text-[var(--cp-text-muted)]">{application.notes}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgb(var(--cp-border))] pt-3">
        <label className="sr-only" htmlFor={`application-status-${application._id}`}>Change {application.companyName} status</label>
        <select
          id={`application-status-${application._id}`}
          className="form-input min-h-9 w-auto text-xs"
          value={application.status}
          disabled={busyStatusId === application._id}
          onChange={(event) => changeStatus(application, event.target.value)}
        >
          {STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <div className="flex gap-1">
          <button type="button" className="cp-icon-button" aria-label={`Edit ${application.companyName} application`} onClick={() => openEditForm(application)}><Pencil size={16} aria-hidden="true" /></button>
          <button type="button" className="cp-icon-button" aria-label={`Delete ${application.companyName} application`} onClick={() => setDeleteTarget(application)}><Trash2 size={16} aria-hidden="true" /></button>
        </div>
      </div>
    </Card>
  );

  return (
    <div className="cp-page-container space-y-6">
      <PageHeader
        eyebrow="Career workspace"
        title="Job applications"
        description="Keep applications, deadlines, interviews, and the preparation tied to each opportunity in one place."
        action={<Button icon={<Plus size={16} aria-hidden="true" />} onClick={openNewForm}>Add application</Button>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <MetricCard label="Total applications" value={STATUSES.reduce((sum, item) => sum + Number(summary[item.value] || 0), 0)} icon={Briefcase} />
        <MetricCard label="In progress" value={Number(summary.applied || 0) + Number(summary.assessment || 0) + Number(summary.interview || 0)} detail="Applied, assessment, or interview" icon={CalendarClock} tone="amber" />
        <MetricCard label="Due in 7 days" value={summary.dueSoon || 0} detail="Upcoming deadlines" icon={CalendarClock} tone="amber" />
        <MetricCard label="Overdue" value={summary.overdue || 0} detail="Needs attention" icon={CalendarClock} tone="amber" />
        <MetricCard label="Follow-ups due" value={summary.followUpsDue || 0} detail="Saved reminder dates" icon={History} tone="brand" />
        <MetricCard label="Interviews" value={summary.interview || 0} icon={History} tone="green" />
      </div>

      {formOpen && (
        <Card className="p-5">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[var(--cp-text)]">{editingId ? 'Edit application' : 'Add an application'}</h2>
              <p className="mt-1 text-sm text-[var(--cp-text-muted)]">Track only information you enter; no job listings are fetched or inferred. Reminder dates are saved for planning, but automated notifications are not configured.</p>
            </div>
            <button type="button" className="cp-icon-button" aria-label="Close application form" onClick={() => setFormOpen(false)}>×</button>
          </div>
          <form onSubmit={submitForm} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label><span className="form-label">Company *</span><input required maxLength={120} className="form-input" value={form.companyName} onChange={(event) => setForm({ ...form, companyName: event.target.value })} /></label>
              <label><span className="form-label">Job title *</span><input required maxLength={160} className="form-input" value={form.jobTitle} onChange={(event) => setForm({ ...form, jobTitle: event.target.value })} /></label>
              <label><span className="form-label">Location</span><input maxLength={120} className="form-input" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} /></label>
              <label><span className="form-label">Job posting URL (HTTPS)</span><input type="url" className="form-input" value={form.jobUrl} onChange={(event) => setForm({ ...form, jobUrl: event.target.value })} placeholder="https://…" /></label>
              <label><span className="form-label">Status</span><select className="form-input" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>{STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <label><span className="form-label">Application date</span><input type="date" className="form-input" value={form.applicationDate} onChange={(event) => setForm({ ...form, applicationDate: event.target.value })} /></label>
              <label><span className="form-label">Deadline</span><input type="date" className="form-input" value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} /></label>
              <label><span className="form-label">Reminder</span><input type="datetime-local" className="form-input" value={form.reminderAt} onChange={(event) => setForm({ ...form, reminderAt: event.target.value })} /></label>
              <label><span className="form-label">Resume version</span><select className="form-input" value={form.resumeId} onChange={(event) => setForm({ ...form, resumeId: event.target.value })}><option value="">No resume linked</option>{resumes.map((resume) => <option key={resume._id} value={resume._id}>{resume.originalName || resume.fileName}</option>)}</select></label>
              <label className="sm:col-span-2"><span className="form-label">Related interview sessions</span><select multiple className="form-input min-h-24" value={form.linkedSessionIds} onChange={(event) => setForm({ ...form, linkedSessionIds: Array.from(event.target.selectedOptions, (option) => option.value) })}>{sessions.map((session) => <option key={session._id} value={session._id}>{session.interviewId?.jobTitle || 'Mock interview'} · {new Date(session.createdAt).toLocaleDateString()}</option>)}</select><span className="mt-1 block text-xs text-[var(--cp-text-muted)]">Use Ctrl or Command to select multiple sessions.</span></label>
              <label className="sm:col-span-2 lg:col-span-3"><span className="form-label">Notes</span><textarea maxLength={4000} rows={3} className="form-input" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
            </div>

            <section aria-labelledby="interview-schedule-heading" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="interview-schedule-heading" className="text-sm font-semibold text-[var(--cp-text)]">Interview schedule</h3>
                <Button variant="secondary" onClick={() => setForm({ ...form, interviewSchedule: [...form.interviewSchedule, { roundName: '', scheduledAt: '', notes: '', status: 'scheduled' }] })}>Add round</Button>
              </div>
              {form.interviewSchedule.map((round, index) => (
                <div key={index} className="grid items-end gap-3 rounded-xl border border-[rgb(var(--cp-border))] p-3 sm:grid-cols-3">
                  <label><span className="form-label">Round name</span><input className="form-input" maxLength={80} value={round.roundName} onChange={(event) => setForm({ ...form, interviewSchedule: form.interviewSchedule.map((item, i) => i === index ? { ...item, roundName: event.target.value } : item) })} /></label>
                  <label><span className="form-label">Date and time</span><input type="datetime-local" className="form-input" value={round.scheduledAt} onChange={(event) => setForm({ ...form, interviewSchedule: form.interviewSchedule.map((item, i) => i === index ? { ...item, scheduledAt: event.target.value } : item) })} /></label>
                  <label><span className="form-label">Notes</span><input className="form-input" maxLength={500} value={round.notes} onChange={(event) => setForm({ ...form, interviewSchedule: form.interviewSchedule.map((item, i) => i === index ? { ...item, notes: event.target.value } : item) })} /></label>
                  <button type="button" className="cp-button cp-button-ghost sm:col-span-3 sm:justify-self-end" onClick={() => setForm({ ...form, interviewSchedule: form.interviewSchedule.filter((_, i) => i !== index) })}>Remove round</button>
                </div>
              ))}
            </section>

            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Save application'}</Button>
            </div>
          </form>
        </Card>
      )}

      {referenceWarning && <p role="status" className="text-sm text-[var(--cp-warning-ink)]">{referenceWarning}</p>}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <form className="flex min-w-0 flex-1 flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
          <label className="sr-only" htmlFor="application-search">Search applications</label>
          <div className="relative min-w-[min(100%,16rem)] flex-1 sm:max-w-sm">
            <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cp-text-muted)]" />
            <input id="application-search" className="form-input pl-9" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search company, role, or location" />
          </div>
          <Button type="submit" variant="secondary">Search</Button>
          <label><span className="sr-only">Filter by application status</span><select className="form-input min-w-36" value={statusFilter} onChange={(event) => { setPage(1); setStatusFilter(event.target.value); }}><option value="all">All statuses</option>{STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label><span className="sr-only">Sort applications</span><select className="form-input min-w-40" value={sort} onChange={(event) => { setPage(1); setSort(event.target.value); }}><option value="updatedAt">Recently updated</option><option value="applicationDate">Application date</option><option value="deadline">Deadline</option><option value="companyName">Company name</option><option value="createdAt">Recently added</option></select></label>
        </form>
        <div className="flex gap-1 rounded-xl border border-[rgb(var(--cp-border))] p-1" role="group" aria-label="Application display">
          <button type="button" className={`cp-icon-button ${view === 'list' ? 'cp-nav-link-active' : ''}`} aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')}><List size={17} aria-hidden="true" /></button>
          <button type="button" className={`cp-icon-button ${view === 'board' ? 'cp-nav-link-active' : ''}`} aria-label="Kanban view" aria-pressed={view === 'board'} onClick={() => setView('board')}><LayoutGrid size={17} aria-hidden="true" /></button>
          <button type="button" className={`cp-icon-button ${view === 'calendar' ? 'cp-nav-link-active' : ''}`} aria-label="Calendar view" aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}><CalendarClock size={17} aria-hidden="true" /></button>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((item) => <SkeletonBlock key={item} className="h-48 rounded-2xl" />)}</div>
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={search || statusFilter !== 'all' ? 'No matching applications' : 'Your tracker is ready'}
          description={search || statusFilter !== 'all' ? 'Try another search or status filter.' : 'Add an opportunity to track its status, reminders, interview rounds, resume, and practice sessions.'}
          action={!search && statusFilter === 'all' ? <Button icon={<Plus size={16} aria-hidden="true" />} onClick={openNewForm}>Add your first application</Button> : null}
        />
      ) : view === 'list' ? (
        <div className="grid gap-3 xl:grid-cols-2">{applications.map(renderApplication)}</div>
      ) : view === 'calendar' ? (
        <div className="space-y-3" aria-label="Application calendar schedule">
          {(() => {
            const events: Array<{ date: string; kind: string; label: string }> = [];
            for (const app of applications) {
              if (app.deadline) events.push({ date: app.deadline, kind: 'Deadline', label: `${app.companyName} — ${app.jobTitle}` });
              if (app.reminderAt) events.push({ date: app.reminderAt, kind: 'Follow-up', label: `${app.companyName} — ${app.jobTitle}` });
              for (const r of app.interviewSchedule || []) {
                if (r.status !== 'cancelled') events.push({ date: r.scheduledAt, kind: r.roundName, label: `${app.companyName} — ${app.jobTitle}` });
              }
            }
            events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
            if (!events.length) {
              return <Card className="p-6 text-center text-sm text-[var(--cp-text-muted)]">No deadlines, follow-up reminders, or scheduled interview rounds yet.</Card>;
            }
            return events.map((ev, idx) => (
              <Card key={idx} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[var(--cp-text)]">{ev.kind}: {ev.label}</p>
                  <p className="text-xs text-[var(--cp-text-muted)]">{new Date(ev.date).toLocaleString()}</p>
                </div>
                <StatusBadge tone={ev.kind === 'Deadline' ? 'warning' : 'brand'}>{ev.kind}</StatusBadge>
              </Card>
            ));
          })()}
        </div>
      ) : (
        <div className="grid auto-cols-[minmax(17rem,1fr)] grid-flow-col gap-3 overflow-x-auto pb-3">
          {STATUSES.map((status) => {
            const rows = applications.filter((application) => application.status === status.value);
            return (
              <section key={status.value} aria-label={`${status.label} applications`} className="min-w-0 space-y-3 rounded-2xl bg-[rgb(var(--cp-surface-elevated))] p-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[var(--cp-text)]">{status.label}</h2>
                  <span className="text-xs text-[var(--cp-text-muted)]">{rows.length}</span>
                </div>
                {rows.length ? rows.map(renderApplication) : <p className="rounded-xl border border-dashed border-[rgb(var(--cp-border))] p-4 text-xs text-[var(--cp-text-muted)]">No applications</p>}
              </section>
            );
          })}
        </div>
      )}

      {!loading && !loadError && totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
          <span className="text-sm text-[var(--cp-text-muted)]">Page {page} of {totalPages}</span>
          <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</Button>
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Remove this application?"
        description={deleteTarget ? `${deleteTarget.companyName} · ${deleteTarget.jobTitle} will be removed from your tracker.` : ''}
        confirmLabel="Remove application"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={removeApplication}
      />
    </div>
  );
}
