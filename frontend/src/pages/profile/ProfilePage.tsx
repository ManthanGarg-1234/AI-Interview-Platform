import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { User, BriefcaseBusiness, GraduationCap, Code2, FolderKanban, Link2, Sparkles, Camera, Trash2, Plus, Save, Loader2, ExternalLink, Eye, X, CheckCircle2, FileText } from 'lucide-react';
import { userAPI } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '@/lib/apiError';

const TABS = [
  { id: 'overview', label: 'Overview', icon: User }, { id: 'personal', label: 'Personal', icon: User },
  { id: 'education', label: 'Education', icon: GraduationCap }, { id: 'skills', label: 'Skills', icon: Code2 },
  { id: 'projects', label: 'Projects', icon: FolderKanban }, { id: 'links', label: 'Links', icon: Link2 },
  { id: 'experience', label: 'Experience', icon: BriefcaseBusiness }, { id: 'readiness', label: 'Readiness', icon: Sparkles },
];
interface ProfileRow {
  _id?: string;
  institution?: string;
  degree?: string;
  specialization?: string;
  startYear?: string;
  graduationYear?: string;
  currentYear?: string;
  grade?: string;
  coursework?: string[];
  name?: string;
  category?: string;
  proficiency?: string;
  evidenceSource?: string;
  title?: string;
  shortDescription?: string;
  description?: string;
  technologies?: string[];
  role?: string;
  repositoryUrl?: string;
  liveUrl?: string;
  status?: string;
  visibility?: string;
  featured?: boolean;
  type?: string;
  organization?: string;
  responsibilities?: string[];
  achievements?: string[];
  platform?: string;
  label?: string;
  url?: string;
  profileEvidence?: string;
  [key: string]: string | boolean | string[] | undefined;
}

interface ProfileAnalysis {
  summary?: string;
  marketPosition?: { reason?: string };
  platformEvidence?: Array<{ platform: string; status: string }>;
  strengths?: Array<string | { text?: string }>;
  gaps?: Array<string | { text?: string }>;
  recommendations?: Array<string | { text?: string }>;
}

interface ProfileReadiness {
  score?: number | null;
  status?: string;
  updatedAt?: string;
  components?: Record<string, { source: string; weight: number; score?: number | null }>;
}

interface Profile {
  headline: string;
  bio: string;
  location: string;
  phone: string;
  visibility: string;
  education: ProfileRow[];
  experience: ProfileRow[];
  skills: ProfileRow[];
  projects: ProfileRow[];
  links: ProfileRow[];
  targetRoles: string[];
  industries: string[];
  preferredLocations: string[];
  employmentPreference: string;
  analysis?: ProfileAnalysis;
  readiness?: ProfileReadiness;
}

type ProfileListKey = 'education' | 'experience' | 'skills' | 'projects' | 'links';
type ProfileValueKey = Exclude<keyof Profile, ProfileListKey>;

const blank: Profile = { headline: '', bio: '', location: '', phone: '', visibility: 'private', education: [], experience: [], skills: [], projects: [], links: [], targetRoles: [], industries: [], preferredLocations: [], employmentPreference: '' };
function isProfileRow(value: unknown): value is ProfileRow {
  return typeof value === 'object' && value !== null;
}
const list = (value: unknown): ProfileRow[] => Array.isArray(value) ? value.filter(isProfileRow) : [];
const split = (value: string): string[] => value.split(',').map((item) => item.trim()).filter(Boolean);

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuthStore();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile>(blank); const [tab, setTab] = useState<string>('overview');
  const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [photoBusy, setPhotoBusy] = useState(false);
  const [preview, setPreview] = useState(false); const [analysisBusy, setAnalysisBusy] = useState(false);
  const [accountBusy, setAccountBusy] = useState(false); const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [resumeNames, setResumeNames] = useState<Array<{ _id: string; originalName: string; parseStatus: string }>>([]);
  const previewTriggerRef = useRef<HTMLButtonElement>(null); const previewCloseRef = useRef<HTMLButtonElement>(null); const previewDialogRef = useRef<HTMLElement>(null);
  useEffect(() => { userAPI.getProfile().then(({ data }) => { setProfile({ ...blank, ...(data.user.profile || {}) }); setResumeNames(data.user.resumes || []); updateUser({ ...data.user, profile: undefined, resumes: undefined }); }).catch(() => toast.error('Could not load your profile')).finally(() => setLoading(false)); }, []);
  const set = <K extends ProfileValueKey>(key: K, value: Profile[K]) => setProfile((current) => ({ ...current, [key]: value }));
  const updateRow = (key: ProfileListKey, index: number, field: string, value: string | boolean | string[]) =>
    setProfile((current) => ({ ...current, [key]: list(current[key]).map((row, i) => i === index ? { ...row, [field]: value } : row) }));
  const addRow = (key: ProfileListKey, row: ProfileRow) =>
    setProfile((current) => ({ ...current, [key]: [...list(current[key]), row] }));
  const removeRow = (key: ProfileListKey, index: number) =>
    setProfile((current) => ({ ...current, [key]: list(current[key]).filter((_, i) => i !== index) }));
  const completeness = useMemo(() => Math.round([user?.name, profile.headline, profile.bio, profile.education.length, profile.skills.length, profile.projects.length, profile.links.length, resumeNames.length].filter(Boolean).length / 8 * 100), [user, profile, resumeNames]);
  const save = async () => { setSaving(true); try { const { data } = await userAPI.updateProfile({ name: user?.name || '', profile }); setProfile({ ...blank, ...data.user.profile }); updateUser({ name: data.user.name, avatar: data.user.avatar }); toast.success('Profile saved'); } catch (err: unknown) { toast.error(getApiErrorMessage(err, 'Could not save profile')); } finally { setSaving(false); } };
  const cancel = async () => { try { const { data } = await userAPI.getProfile(); setProfile({ ...blank, ...(data.user.profile || {}) }); updateUser({ name: data.user.name, avatar: data.user.avatar }); toast('Unsaved changes discarded'); } catch { toast.error('Could not reload your saved profile'); } };
  const uploadPhoto = async (file?: File) => { if (!file) return; if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) { toast.error('Use a JPEG, PNG, or WebP image under 5 MB'); return; } const form = new FormData(); form.append('avatar', file); setPhotoBusy(true); try { const { data } = await userAPI.uploadAvatar(form); updateUser({ avatar: data.avatar }); toast.success('Profile photo updated'); } catch (err: unknown) { toast.error(getApiErrorMessage(err, 'Photo upload failed')); } finally { setPhotoBusy(false); } };
  const removePhoto = async () => { setPhotoBusy(true); try { await userAPI.removeAvatar(); updateUser({ avatar: null }); toast.success('Profile photo removed'); } catch { toast.error('Could not remove photo'); } finally { setPhotoBusy(false); } };
  const analyze = async () => { setAnalysisBusy(true); try { const { data } = await userAPI.analyzeProfile(); set('analysis', data.analysis); set('readiness', data.readiness); toast.success('Profile analysis updated'); } catch (err: unknown) { toast.error(getApiErrorMessage(err, 'Analysis unavailable')); } finally { setAnalysisBusy(false); } };
  const exportAccountData = async () => {
    setAccountBusy(true);
    try {
      const { data } = await userAPI.exportData();
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'hirepulseai-data-export.json';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('Your data export has been downloaded');
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Could not export your data'));
    } finally {
      setAccountBusy(false);
    }
  };
  const requestDeletion = async () => {
    if (deleteConfirmation !== 'DELETE') return;
    setAccountBusy(true);
    try {
      const { data } = await userAPI.requestAccountDeletion({ confirmation: deleteConfirmation });
      toast.success(data.message);
      await logout();
      navigate('/', { replace: true });
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Could not request account deletion'));
    } finally {
      setAccountBusy(false);
    }
  };
  useEffect(() => {
    if (!preview) return undefined;
    previewCloseRef.current?.focus();
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPreview(false);
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = [...(previewDialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]') || [])];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previewTriggerRef.current?.focus();
    };
  }, [preview]);
  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === undefined) return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    if (!nextTab) return;
    setTab(nextTab.id);
    event.currentTarget.parentElement
      ?.querySelector<HTMLElement>(`[data-profile-tab="${nextTab.id}"]`)
      ?.focus();
  };

  if (loading) return <div className="cp-profile-loading card mx-auto max-w-5xl p-12 text-center text-slate-400"><Loader2 className="mx-auto mb-3 animate-spin" />Loading your profile…</div>;
  const currentTab = TABS.find((x) => x.id === tab);
  const analysisSections: Array<{ heading: string; items?: ProfileAnalysis['strengths'] }> = [
    { heading: 'Strengths', items: profile.analysis?.strengths },
    { heading: 'Gaps', items: profile.analysis?.gaps },
    { heading: 'Recommendations', items: profile.analysis?.recommendations },
  ];
  return <div className="cp-profile-page mx-auto max-w-6xl space-y-6 animate-fade-in">
    <header className="cp-profile-header flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-medium text-brand-300">Career profile</p><h1 className="mt-1 text-3xl font-display font-bold text-white">Your professional story</h1><p className="mt-2 max-w-2xl text-sm text-slate-400">Build a profile that connects your experience, projects and preparation progress.</p></div><div className="flex flex-wrap gap-2"><button className="btn-secondary" onClick={cancel}>Cancel edits</button><button ref={previewTriggerRef} className="btn-secondary" onClick={() => setPreview(true)}><Eye className="h-4 w-4" />Preview</button><button className="btn-primary" disabled={saving} onClick={save}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{saving ? 'Saving…' : 'Save changes'}</button></div></header>
    <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
      <aside className="cp-profile-sidebar space-y-5"><div className="cp-profile-summary card p-5"><div className="flex items-center gap-4"><div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-gradient-brand text-center text-2xl font-bold leading-[4rem] text-white">{user?.avatar ? <img src={user.avatar} alt={`${user.name}'s profile`} className="h-full w-full object-cover" /> : user?.name?.[0]?.toUpperCase()}<label htmlFor="profile-photo-input" className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/50 opacity-0 transition-opacity hover:opacity-100 focus-within:opacity-100" title="Upload photo"><Camera className="h-5 w-5" aria-hidden="true" /><input id="profile-photo-input" aria-label="Upload profile photo" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusy} onChange={(e) => uploadPhoto(e.target.files?.[0])} /></label></div><div className="min-w-0"><h2 className="truncate font-semibold text-white">{user?.name}</h2><p className="truncate text-sm text-slate-400">{profile.headline || 'Add a professional headline'}</p></div></div><div className="mt-5 flex items-center justify-between text-sm"><span className="text-slate-400">Profile completeness</span><b className="text-white">{completeness}%</b></div><div className="mt-2 h-2 rounded-full bg-surface-hover" role="meter" aria-label="Profile completeness" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completeness}><div className="h-full rounded-full bg-gradient-brand transition-all" style={{ width: `${completeness}%` }} /></div><div className="mt-4 flex gap-3">{photoBusy && <span className="text-xs text-brand-300">Uploading…</span>}{user?.avatar && <button onClick={removePhoto} disabled={photoBusy} className="text-xs text-slate-400 hover:text-red-300">Remove photo</button>}</div></div>
      <nav className="cp-profile-tabs card flex gap-1 overflow-x-auto p-2 lg:block lg:space-y-1" role="tablist" aria-label="Profile sections">{TABS.map(({ id, label, icon: Icon }, index) => <button key={id} id={`profile-tab-${id}`} data-profile-tab={id} type="button" role="tab" aria-selected={tab === id} aria-controls="profile-tab-panel" tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)} onKeyDown={(event) => handleTabKeyDown(event, index)} className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition lg:w-full ${tab === id ? 'bg-brand-600/20 text-brand-300' : 'text-slate-400 hover:bg-surface-hover hover:text-white'}`}><Icon className="h-4 w-4" aria-hidden="true" />{label}</button>)}</nav></aside>
      <motion.main id="profile-tab-panel" role="tabpanel" aria-labelledby={`profile-tab-${tab}`} tabIndex={0} key={tab} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="cp-profile-tabpanel space-y-5">
        {tab === 'overview' && <><Card title="Profile overview"><p className="text-sm leading-6 text-slate-300">{profile.bio || 'Add a short introduction to help employers understand your interests and strengths.'}</p><div className="grid gap-3 sm:grid-cols-3"><Stat label="Projects" value={profile.projects.length} /><Stat label="Skills" value={profile.skills.length} /><Stat label="Education" value={profile.education.length} /></div><div><p className="form-label">Target roles</p><p className="text-sm text-slate-300">{profile.targetRoles.join(' · ') || 'Add target roles in Personal Information'}</p></div></Card><Card title="Resume"><p className="text-sm text-slate-400">Your existing resume library is connected to this profile.</p>{resumeNames.length ? resumeNames.map((r) => <div key={r._id} className="flex items-center justify-between border-t border-surface-border py-3 text-sm text-slate-300"><span>{r.originalName}</span><span className="text-xs text-slate-500">{r.parseStatus}</span></div>) : <a className="text-sm text-brand-300" href="/resumes">Upload a resume →</a>}</Card></>}
        {tab === 'personal' && <Card title="Personal information"><div className="grid gap-4 sm:grid-cols-2"><Field label="Full name" value={user?.name} onChange={(v) => updateUser({ name: v })} /><Field label="Email" value={user?.email} onChange={() => {}} disabled /><Field label="Professional headline" value={profile.headline} onChange={(v) => set('headline', v)} placeholder="Computer science student · Frontend developer" /><Field label="Location" value={profile.location} onChange={(v) => set('location', v)} placeholder="City, Country" /><Area label="About" value={profile.bio} onChange={(v) => set('bio', v)} /><div className="grid gap-4 sm:grid-cols-2"><Field label="Target roles (comma separated)" value={profile.targetRoles.join(', ')} onChange={(v) => set('targetRoles', split(v))} /><Field label="Preferred locations" value={profile.preferredLocations.join(', ')} onChange={(v) => set('preferredLocations', split(v))} /></div><Field label="Preferred industries" value={profile.industries.join(', ')} onChange={(v) => set('industries', split(v))} /><label><span className="form-label">Opportunity type</span><select className="form-input" value={profile.employmentPreference} onChange={(e) => set('employmentPreference', e.target.value)}><option value="">Choose preference</option><option>Internship</option><option>Full-time</option><option>Both</option></select></label><label><span className="form-label">Profile visibility</span><select className="form-input" value={profile.visibility} onChange={(e) => set('visibility', e.target.value)}><option value="private">Private</option><option value="recruiter">Approved recruiters</option><option value="public">Public portfolio</option></select><p className="mt-1 text-xs text-slate-500">Recruiter access is not currently exposed through a public candidate endpoint.</p></label></div></Card>}
        {tab === 'education' && <Card title="Education" action={<Add onClick={() => addRow('education', { institution: '', degree: '', specialization: '', startYear: '', graduationYear: '', grade: '', coursework: [] })}>Add education</Add>}>{profile.education.length === 0 && <Empty text="Add your college, degree and relevant coursework." />}{profile.education.map((row, i) => <div key={row._id || i} className="space-y-4 rounded-xl border border-surface-border p-4"><div className="flex justify-end"><Delete onClick={() => removeRow('education', i)} /></div><div className="grid gap-4 sm:grid-cols-2">{([['institution','College / university'],['degree','Degree'],['specialization','Branch / specialization'],['startYear','Start year'],['graduationYear','Graduation year'],['currentYear','Current semester / year'],['grade','CGPA / percentage']] as Array<[ 'institution' | 'degree' | 'specialization' | 'startYear' | 'graduationYear' | 'currentYear' | 'grade', string]>).map(([key,label]) => <Field key={key} label={label} value={row[key]} onChange={(v) => updateRow('education',i,key,v)} />)}</div><Field label="Relevant coursework (comma separated)" value={list(row.coursework).join(', ')} onChange={(v) => updateRow('education',i,'coursework',split(v))} /></div>)}</Card>}
        {tab === 'skills' && <Card title="Skills and evidence" action={<Add onClick={() => addRow('skills', { name: '', category: 'Programming languages', proficiency: 'Beginner', evidenceSource: 'self-reported' })}>Add skill</Add>}><p className="text-xs text-slate-500">Self-reported levels are separate from project, resume and practice evidence.</p>{profile.skills.length === 0 && <Empty text="Add skills with a proficiency level and evidence source." />}{profile.skills.map((row,i) => <div key={row._id || i} className="grid items-end gap-3 rounded-xl border border-surface-border p-4 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]"><Field label="Skill" value={row.name} onChange={(v) => updateRow('skills',i,'name',v)} placeholder="React" />{selectField('Category', row.category, (v) => updateRow('skills',i,'category',v), ['Programming languages','Frontend development','Backend development','Databases','DevOps and cloud','Data science and AI','Core computer science','Tools and technologies','Soft skills'])}{selectField('Proficiency', row.proficiency, (v) => updateRow('skills',i,'proficiency',v), ['Beginner','Intermediate','Advanced','Expert'])}{selectField('Evidence', row.evidenceSource, (v) => updateRow('skills',i,'evidenceSource',v), ['self-reported','project','practice','resume'])}<Delete onClick={() => removeRow('skills',i)} /></div>)}</Card>}
        {tab === 'projects' && <Card title="Project portfolio" action={<Add onClick={() => addRow('projects', { title: '', shortDescription: '', description: '', technologies: [], role: '', repositoryUrl: '', liveUrl: '', status: 'Completed', visibility: 'private', featured: false })}>Add project</Add>}>{profile.projects.length === 0 && <Empty text="Showcase projects with real links and your specific contributions." />}{profile.projects.map((row,i) => <div key={row._id || i} className="space-y-4 rounded-xl border border-surface-border p-4"><div className="flex items-center justify-between"><span className="text-sm font-medium text-white">Project {i+1}</span><Delete onClick={() => removeRow('projects',i)} /></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Project title" value={row.title} onChange={(v) => updateRow('projects',i,'title',v)} /><Field label="Your role" value={row.role} onChange={(v) => updateRow('projects',i,'role',v)} /><Field label="Technologies (comma separated)" value={list(row.technologies).join(', ')} onChange={(v) => updateRow('projects',i,'technologies',split(v))} /><Field label="Repository URL" value={row.repositoryUrl} onChange={(v) => updateRow('projects',i,'repositoryUrl',v)} placeholder="https://github.com/..." /><Field label="Live project URL" value={row.liveUrl} onChange={(v) => updateRow('projects',i,'liveUrl',v)} placeholder="https://..." /><label><span className="form-label">Status</span><select className="form-input" value={row.status} onChange={(e) => updateRow('projects',i,'status',e.target.value)}>{['Completed','In Progress','Archived'].map((s) => <option key={s}>{s}</option>)}</select></label><label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={row.featured || false} onChange={(e) => updateRow('projects',i,'featured',e.target.checked)} />Featured project</label><label><span className="form-label">Visibility</span><select className="form-input" value={row.visibility} onChange={(e) => updateRow('projects',i,'visibility',e.target.value)}><option value="private">Private</option><option value="recruiter">Recruiter-visible</option><option value="public">Public</option></select></label></div><Field label="Short description" value={row.shortDescription} onChange={(v) => updateRow('projects',i,'shortDescription',v)} /><Area label="Detailed description and your contribution" value={row.description} onChange={(v) => updateRow('projects',i,'description',v)} /></div>)}</Card>}
        {tab === 'links' && <Card title="Professional links" action={<Add onClick={() => addRow('links', { platform: 'custom', label: '', url: '', profileEvidence: '', visibility: 'private' })}>Add link</Add>}><p className="text-xs text-slate-500">Links are URL-validated, not automatically verified. The analyzer reads public GitHub, GitLab, Codeforces and Stack Overflow metadata through their official public APIs; other sites are not scraped. Add exported stats or evidence below for those platforms.</p>{profile.links.length === 0 && <Empty text="Add LinkedIn, GitHub, coding profiles or a personal portfolio." />}{profile.links.map((row,i) => <div key={row._id || i} className="space-y-3 rounded-xl border border-surface-border p-4"><div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_2fr_auto]"><label><span className="form-label">Platform</span><select className="form-input" value={row.platform} onChange={(e) => updateRow('links',i,'platform',e.target.value)}>{['linkedin','github','gitlab','bitbucket','leetcode','hackerrank','codechef','codeforces','geeksforgeeks','code360','atcoder','kaggle','stackoverflow','behance','dribbble','portfolio','website','custom'].map((x) => <option key={x} value={x}>{x}</option>)}</select></label><Field label="Display label" value={row.label} onChange={(v) => updateRow('links',i,'label',v)} placeholder="My GitHub" /><Field label="HTTPS URL" value={row.url} onChange={(v) => updateRow('links',i,'url',v)} placeholder="https://..." /><Delete onClick={() => removeRow('links',i)} /></div><Area label="Profile evidence or exported metrics (optional)" value={row.profileEvidence} onChange={(v) => updateRow('links',i,'profileEvidence',v)} rows={3} maxLength={5000} placeholder="Paste public stats, achievements, project details, or a short export. Do not include passwords, tokens, or private messages." /></div>)}</Card>}
        {tab === 'experience' && <Card title="Experience and achievements" action={<Add onClick={() => addRow('experience', { type: 'Internship', organization: '', role: '', description: '', responsibilities: [], technologies: [], achievements: [] })}>Add experience</Add>}>{profile.experience.length === 0 && <Empty text="Add internships, work, freelance, research, open-source or volunteer experience." />}{profile.experience.map((row,i) => <div key={row._id || i} className="space-y-4 rounded-xl border border-surface-border p-4"><div className="flex justify-end"><Delete onClick={() => removeRow('experience',i)} /></div><div className="grid gap-4 sm:grid-cols-2"><label><span className="form-label">Experience type</span><select className="form-input" value={row.type} onChange={(e) => updateRow('experience',i,'type',e.target.value)}>{['Internship','Full-time','Freelance','Research','Open source','Volunteer'].map((x) => <option key={x}>{x}</option>)}</select></label><Field label="Organization" value={row.organization} onChange={(v) => updateRow('experience',i,'organization',v)} /><Field label="Role" value={row.role} onChange={(v) => updateRow('experience',i,'role',v)} /><Field label="Technologies" value={list(row.technologies).join(', ')} onChange={(v) => updateRow('experience',i,'technologies',split(v))} /></div><Area label="Description, responsibilities and achievements" value={row.description} onChange={(v) => updateRow('experience',i,'description',v)} /></div>)}</Card>}
        {tab === 'readiness' && <Card title="Placement readiness" action={<button disabled={analysisBusy} onClick={analyze} className="btn-primary">{analysisBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{analysisBusy ? 'Analyzing…' : 'Analyze profile'}</button>}><p className="text-sm text-slate-400">Readiness combines available evidence from your profile, resume, HirePulseAI practice and completed interviews. Missing data is excluded; optional external accounts are not penalized. GitHub, GitLab, Codeforces and Stack Overflow use public API metadata; other profiles need evidence you provide.</p>{profile.readiness ? <><div className="flex items-center gap-4 rounded-xl bg-surface-hover p-5"><div className="text-4xl font-bold text-white">{profile.readiness.score ?? '—'}<span className="text-lg text-slate-400">/100</span></div><div><p className="font-medium text-white">{profile.readiness.status === 'assessed' ? 'Evidence-based snapshot' : 'Not enough data'}</p><p className="text-xs text-slate-400">Updated {profile.readiness.updatedAt ? new Date(profile.readiness.updatedAt).toLocaleString() : '—'}</p></div></div><div className="space-y-3">{Object.entries(profile.readiness.components || {}).map(([name,item]) => <div key={name} className="flex items-center justify-between gap-3 border-b border-surface-border py-3"><div><p className="text-sm capitalize text-white">{name.replace(/([A-Z])/g,' $1')}</p><p className="text-xs text-slate-500">{item.source} · weight {item.weight}%</p></div><span className="text-sm text-slate-300">{item.score == null ? 'Not assessed' : `${item.score}/100`}</span></div>)}</div></> : <Empty text="Run the analysis to see evidence, strengths, gaps and an explainable readiness snapshot." />}{profile.analysis && <div className="space-y-4 border-t border-surface-border pt-5"><h3 className="font-semibold text-white">AI profile analysis</h3>{profile.analysis.summary && <p className="text-sm text-slate-300">{profile.analysis.summary}</p>}{profile.analysis.marketPosition && <p className="rounded-lg bg-surface-hover p-3 text-xs text-slate-400">{profile.analysis.marketPosition.reason}</p>}{(profile.analysis.platformEvidence?.length || 0) > 0 && <p className="text-xs text-slate-500">Profile evidence coverage: {profile.analysis.platformEvidence?.map((item) => `${item.platform}: ${item.status}`).join(' · ')}</p>}{analysisSections.map(({ heading, items }) => (items?.length || 0) > 0 && <div key={heading}><p className="mb-2 text-sm font-medium text-brand-300">{heading}</p><ul className="space-y-2">{items?.map((item,i) => <li key={i} className="flex gap-2 text-sm text-slate-300"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />{typeof item === 'string' ? item : item.text || JSON.stringify(item)}</li>)}</ul></div>)}</div>}<p className="text-xs text-slate-500">No live cross-country labor-market dataset is connected. This score is a preparation snapshot—not a market percentile or hiring prediction. Select target roles and preferred locations to focus the qualitative analysis.</p></Card>}
        {tab === 'personal' && <Card title="Privacy and account controls"><p className="text-sm text-slate-400">Export your saved profile and preparation history at any time. If you request account deletion, access is disabled immediately and the account is permanently erased after 30 days. Sign in again before then to cancel deletion. Billing and append-only security/audit records may be retained where required.</p><button type="button" className="btn-secondary" disabled={accountBusy} onClick={exportAccountData}>{accountBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}Download my data</button><div className="border-t border-surface-border pt-4"><label className="block max-w-sm"><span className="form-label">Type DELETE to request account deletion</span><input className="form-input" value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} autoComplete="off" /></label><button type="button" className="btn-danger mt-3" disabled={accountBusy || deleteConfirmation !== 'DELETE'} onClick={requestDeletion}>{accountBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}Delete account (30-day recovery)</button></div></Card>}
      </motion.main>
    </div>
    {preview && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setPreview(false)}><section ref={previewDialogRef} role="dialog" aria-modal="true" aria-labelledby="profile-preview-title" className="cp-profile-preview card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}><div className="mb-5 flex items-center justify-between"><h2 id="profile-preview-title" className="text-xl font-bold text-white">Profile preview</h2><button ref={previewCloseRef} type="button" aria-label="Close profile preview" onClick={() => setPreview(false)}><X className="h-5 w-5 text-slate-400" /></button></div><h3 className="text-2xl font-bold text-white">{user?.name}</h3><p className="mt-1 text-brand-300">{profile.headline}</p><p className="mt-4 whitespace-pre-wrap text-sm text-slate-300">{profile.bio}</p><h4 className="mt-6 font-semibold text-white">Projects</h4>{profile.projects.map((p,i) => <div key={p._id || i} className="mt-3 rounded-xl border border-surface-border p-4"><p className="font-medium text-white">{p.title || 'Untitled project'}</p><p className="mt-1 text-sm text-slate-400">{p.shortDescription}</p><p className="mt-2 text-xs text-brand-300">{list(p.technologies).join(' · ')}</p>{p.repositoryUrl && <a className="mt-2 inline-flex text-sm text-brand-300" href={p.repositoryUrl} target="_blank" rel="noopener noreferrer">Repository <ExternalLink className="ml-1 h-4 w-4" /></a>}</div>)}</section></div>}
  </div>;
}

function Stat({ label, value }: { label: string; value: ReactNode }) { return <div className="rounded-xl bg-surface-hover p-4"><p className="text-2xl font-bold text-white">{value}</p><p className="text-xs text-slate-400">{label}</p></div>; }
function Empty({ text }: { text: string }) { return <div className="rounded-xl border border-dashed border-surface-border px-5 py-8 text-center text-sm text-slate-500">{text}</div>; }
function Field({ label, value, onChange, placeholder = '', type = 'text', ...props }: { label: string; value?: string; onChange: (value: string) => void; placeholder?: string; type?: string; disabled?: boolean; required?: boolean }) { return <label className="block"><span className="form-label">{label}</span><input className="form-input" type={type} value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} {...props} /></label>; }
function Area({ label, value, onChange, placeholder = '', rows = 3, maxLength }: { label: string; value?: string; onChange: (value: string) => void; placeholder?: string; rows?: number; maxLength?: number }) { return <label className="block"><span className="form-label">{label}</span><textarea className="form-input min-h-24" rows={rows} maxLength={maxLength} value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} /></label>; }
function Card({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) { return <section className="card space-y-5 p-5 sm:p-7"><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold text-white">{title}</h2>{action}</div>{children}</section>; }
function Add({ onClick, children }: { onClick: () => void; children: ReactNode }) { return <button type="button" onClick={onClick} className="btn-secondary !px-3 !py-2 text-sm"><Plus className="h-4 w-4" />{children}</button>; }
function Delete({ onClick }: { onClick: () => void }) { return <button type="button" onClick={onClick} aria-label="Remove item" className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-400"><Trash2 className="h-4 w-4" /></button>; }
function selectField(label: string, value: string | undefined, onChange: (value: string) => void, options: string[]) { return <label><span className="form-label">{label}</span><select className="form-input" value={value || options[0]} onChange={(e) => onChange(e.target.value)}>{options.map((x) => <option key={x}>{x}</option>)}</select></label>; }
