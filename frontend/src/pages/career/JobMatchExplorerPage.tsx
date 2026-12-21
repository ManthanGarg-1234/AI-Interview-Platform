import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Target } from 'lucide-react';
import { EmptyState, ErrorState, PageHeader, SkeletonBlock } from '@/components/ui';
import ResumeAtsPanel from '@/components/ResumeAtsPanel';
import { resumeAPI, userAPI } from '@/services/api';
import { getApiErrorMessage } from '@/lib/apiError';

const ROLE_PRESETS = [
  'Frontend Engineer',
  'Backend Engineer',
  'Full Stack Engineer',
  'Data Analyst',
  'DevOps Engineer',
];

interface MatchResume {
  _id: string;
  originalName?: string;
  fileName: string;
  parseStatus: string;
}

interface JobMatchExplorerPageProps {
  mode?: 'match' | 'skills';
}

export default function JobMatchExplorerPage({ mode = 'match' }: JobMatchExplorerPageProps) {
  const [resumes, setResumes] = useState<MatchResume[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profileWarning, setProfileWarning] = useState('');
  const skillsMode = mode === 'skills';

  useEffect(() => {
    let active = true;
    Promise.allSettled([resumeAPI.getAll(), userAPI.getProfile()])
      .then(([resumeResult, profileResult]) => {
        if (!active) return;
        if (resumeResult.status === 'rejected') {
          setError(getApiErrorMessage(resumeResult.reason, 'Could not load your resumes.'));
          return;
        }
        const ownedResumes: MatchResume[] = resumeResult.value.data.resumes || [];
        setResumes(ownedResumes);
        const usableResume = ownedResumes.find((resume) => resume.parseStatus === 'parsed');
        setSelectedResumeId(usableResume?._id || '');
        if (profileResult.status === 'fulfilled') {
          setTargetRole(profileResult.value.data.user?.profile?.targetRoles?.[0] || '');
        } else {
          setProfileWarning('Your saved target role could not be loaded. You can still enter one in the analysis form.');
        }
      })
      .catch((err: unknown) => {
        if (active) setError(getApiErrorMessage(err, 'Could not load career analysis data.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const usableResumes = resumes.filter((resume) => resume.parseStatus === 'parsed');

  return (
    <div className="cp-page-container space-y-6">
      <PageHeader
        eyebrow="Career intelligence"
        title={skillsMode ? 'Skill gap analyzer' : 'Job description match explorer'}
        description={skillsMode
          ? 'Compare requirements with what your selected resume documents, then review targeted practice recommendations.'
          : 'Explore how a target job description aligns with your resume and identify evidence-backed preparation priorities.'}
        action={<Link to="/resumes" className="btn-secondary"><FileText size={16} aria-hidden="true" /> Manage resumes</Link>}
      />

      <nav aria-label="Career intelligence tools" className="flex flex-wrap gap-2">
        <Link to="/job-match" aria-current={!skillsMode ? 'page' : undefined} className={`btn-secondary ${!skillsMode ? 'border-brand-600 text-brand-700' : ''}`}>
          <Target size={15} aria-hidden="true" /> Match explorer
        </Link>
        <Link to="/skill-gaps" aria-current={skillsMode ? 'page' : undefined} className={`btn-secondary ${skillsMode ? 'border-brand-600 text-brand-700' : ''}`}>
          <Target size={15} aria-hidden="true" /> Skill gaps
        </Link>
      </nav>

      {profileWarning && <p role="status" className="text-sm text-[var(--cp-warning-ink)]">{profileWarning}</p>}

      <section aria-label="Resume selection" className="card space-y-3 p-5">
        <label htmlFor="match-resume" className="form-label">Resume to compare</label>
        {loading ? (
          <SkeletonBlock className="h-11 max-w-xl" />
        ) : error ? (
          <ErrorState message={error} />
        ) : usableResumes.length ? (
          <select
            id="match-resume"
            className="form-input max-w-xl"
            value={selectedResumeId}
            onChange={(event) => setSelectedResumeId(event.target.value)}
          >
            {usableResumes.map((resume) => (
              <option key={resume._id} value={resume._id}>{resume.originalName || resume.fileName}</option>
            ))}
          </select>
        ) : (
          <EmptyState
            icon={FileText}
            title={resumes.length ? 'No parsed resume is ready' : 'Upload a resume to begin'}
            description={resumes.length
              ? 'Parse one of your saved resumes before matching it to a role.'
              : 'The analysis uses your stored resume text; it does not invent candidate experience.'}
            action={<Link to="/resumes" className="btn-primary">Open resume library</Link>}
          />
        )}
      </section>

      {!loading && !error && (
        <section aria-label="Target role shortcuts" className="card p-5 space-y-3">
          <div>
            <h2 className="font-semibold text-[var(--cp-text)]">Target role shortcuts</h2>
            <p className="text-xs text-[var(--cp-text-muted)]">Start from a common role or enter a custom role in the analysis form.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {ROLE_PRESETS.map((role) => (
              <button
                type="button"
                key={role}
                className={`btn-secondary text-xs ${targetRole === role ? 'border-brand-600 text-brand-700' : ''}`}
                aria-pressed={targetRole === role}
                onClick={() => setTargetRole(role)}
              >
                {role}
              </button>
            ))}
          </div>
        </section>
      )}

      {!loading && !error && selectedResumeId && (
        <ResumeAtsPanel
          key={`${selectedResumeId}-${targetRole}`}
          resumeId={selectedResumeId}
          defaultRole={targetRole}
          mode={skillsMode ? 'skills' : 'match'}
        />
      )}
    </div>
  );
}
