import { Link } from 'react-router-dom';
import { ArrowLeft, BrainCircuit } from 'lucide-react';

type PolicyType = 'privacy' | 'terms';

interface Policy {
  title: string;
  intro: string;
  sections: Array<[string, string]>;
}

const POLICIES: Record<PolicyType, Policy> = {
  privacy: {
    title: 'Privacy notice',
    intro: 'This notice describes the information HirePulseAI uses to provide interview practice and career-preparation features. It is an implementation summary, not legal advice; the operator should have it reviewed for the jurisdictions where the service is offered.',
    sections: [
      ['Information you provide', 'Account and profile details, resumes and extracted resume text, professional links and evidence you enter, job descriptions, interview answers, practice activity, and support messages. Avoid entering passwords, API keys, or other secrets in profile evidence or interview answers.'],
      ['How features use information', 'The service stores your profile and preparation history, generates interview questions and feedback, and calculates readiness signals from the saved evidence. Profile links alone are not proof that an external account or contribution was verified.'],
      ['External services', 'AI requests are sent to the configured model provider when you use AI features. Optional resume embeddings may use the configured OpenAI service. Uploaded resumes and avatars may be stored by Cloudinary. Profile analysis may call the official public GitHub, GitLab, Codeforces, and Stack Exchange APIs; other sites are not scraped. Those providers process requests under their own terms and privacy notices.'],
      ['Sharing and controls', 'Your profile is private by default. Report sharing is an explicit feature and may create a public link. You can edit profile links, delete resumes, and request a JSON export of your saved account data from Profile → Personal Information.'],
      ['Account deletion and retention', 'A deletion request disables account access immediately. Signing in again within 30 days cancels the request and restores access. After the recovery window, the service purges account data and stored resume/avatar files when the service and storage provider are available. Billing and append-only security/audit records may be retained where required.'],
      ['Automated feedback', 'AI feedback and readiness scores are preparation aids, not objective hiring decisions, market percentiles, or guarantees of employment. No live worldwide labor-market dataset is currently connected.'],
      ['Questions', 'For privacy requests or questions, use the support channel provided in the application.'],
    ],
  },
  terms: {
    title: 'Terms of use',
    intro: 'By using HirePulseAI, you agree to use the service lawfully and to review AI-generated material before relying on it. The operator should obtain legal review before treating this summary as final terms.',
    sections: [
      ['Your account and content', 'Keep your account credentials secure and submit only information you are authorized to use. Do not submit another person’s private profile, resume, or account data without their permission.'],
      ['External profiles', 'Only public metadata from supported official APIs is fetched. Other platform links are not scraped or authenticated. You are responsible for ensuring any exported or manually entered profile evidence may be shared for analysis.'],
      ['AI output', 'Generated questions, scores, recommendations, and readiness signals can be incomplete or incorrect. They are for practice and career preparation only; they do not establish professional qualifications, predict hiring outcomes, or replace your own judgment.'],
      ['Acceptable use', 'Do not use the service to upload malware, bypass access controls, harass others, misrepresent another candidate’s work, or interfere with the service or its providers.'],
      ['Deletion', 'You may request account deletion from your profile. Access is disabled immediately, and you may restore the account by signing in during the 30-day recovery period. Data is purged after that period subject to required billing and security-record retention.'],
      ['Availability and changes', 'The service and third-party integrations may be unavailable or change. We may update these terms and will publish the revised version here.'],
    ],
  },
};

interface LegalPageProps {
  type?: PolicyType;
}

export default function LegalPage({ type = 'privacy' }: LegalPageProps) {
  const policy = POLICIES[type] || POLICIES.privacy;
  return (
    <main className="min-h-screen bg-surface px-4 py-10 text-ink sm:px-6">
      <article className="mx-auto max-w-3xl">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft size={16} aria-hidden="true" /> Back to HirePulseAI
        </Link>
        <div className="mt-8 flex items-center gap-3">
          <BrainCircuit className="text-[var(--cp-primary)]" aria-hidden="true" />
          <span className="font-display font-bold">HirePulseAI</span>
        </div>
        <h1 className="mt-6 font-display text-3xl font-bold">{policy.title}</h1>
        <p className="mt-3 text-sm leading-7 text-ink-muted">{policy.intro}</p>
        <div className="mt-8 space-y-7">
          {policy.sections.map(([heading, content]) => (
            <section key={heading}>
              <h2 className="font-display text-lg font-semibold">{heading}</h2>
              <p className="mt-2 text-sm leading-7 text-ink-muted">{content}</p>
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
