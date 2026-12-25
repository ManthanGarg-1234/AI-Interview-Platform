/**
 * App.jsx — Route definitions only
 *
 * No UI, no components — just routing structure.
 * Auth state comes from Zustand (authStore) via useAuth().
 *
 * Route categories:
 *  - Public      → accessible to everyone
 *  - GuestOnly   → redirect to /dashboard if already logged in
 *  - Protected   → redirect to the public landing page if not authenticated
 *  - AdminOnly   → redirect to /dashboard if not admin
 */

import { lazy, Suspense, useEffect } from 'react';
import type { ReactNode } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '@/hooks';
import { useAdminAuth } from '@/context';

import ErrorBoundary from '@/components/admin/ErrorBoundary';
import SuspenseLoader from '@/components/admin/SuspenseLoader';
  
// ─── Layouts ─────────────────────────────────────────────────────
// Layouts are route-scoped too: keep auth, student-workspace and admin
// shell code out of the initial entry chunk until their route is visited.
const AuthLayout      = lazy(() => import('@/layouts/AuthLayout'));
const DashboardLayout = lazy(() => import('@/layouts/DashboardLayout'));
const AdminLayout     = lazy(() => import('@/layouts/AdminLayout'));

// ─── Pages ───────────────────────────────────────────────────────
const LandingPage          = lazy(() => import('@/pages/LandingPage'));
const LegalPage            = lazy(() => import('@/pages/LegalPage'));
const NotFoundPage         = lazy(() => import('@/pages/NotFoundPage'));
const LoginPage            = lazy(() => import('@/pages/auth/LoginPage'));
const RegisterPage         = lazy(() => import('@/pages/auth/RegisterPage'));
const AuthCallbackPage     = lazy(() => import('@/pages/auth/AuthCallbackPage'));
const DashboardPage        = lazy(() => import('@/pages/dashboard/DashboardPage'));
const NewInterviewPage     = lazy(() => import('@/pages/interview/NewInterviewPage'));
const InterviewListPage    = lazy(() => import('@/pages/interview/InterviewListPage'));
const InterviewSessionPage = lazy(() => import('@/pages/interview/InterviewSessionPage'));
const SessionResultPage    = lazy(() => import('@/pages/interview/SessionResultPage'));
const SessionHistoryPage   = lazy(() => import('@/pages/session/SessionHistoryPage'));
const ResumesPage          = lazy(() => import('@/pages/resume/ResumesPage'));
const ProfilePage          = lazy(() => import('@/pages/profile/ProfilePage'));
const CodingPracticePage   = lazy(() => import('@/pages/practice/CodingPracticePage'));
const TechnicalAssessmentPage = lazy(() => import('@/pages/practice/TechnicalAssessmentPage'));
const ApplicationTrackerPage = lazy(() => import('@/pages/applications/ApplicationTrackerPage'));
const JobMatchExplorerPage = lazy(() => import('@/pages/career/JobMatchExplorerPage'));
const PlacementReadinessPage = lazy(() => import('@/pages/career/PlacementReadinessPage'));
const CareerCopilotPage = lazy(() => import('@/pages/career/CareerCopilotPage'));
const SystemDesignStudioPage = lazy(() => import('@/pages/system-design/SystemDesignStudioPage'));
const GithubPortfolioPage = lazy(() => import('@/pages/github/GithubPortfolioPage'));
const StoryBankPage = lazy(() => import('@/pages/stories/StoryBankPage'));
const PreparationPacksPage = lazy(() => import('@/pages/packs/PreparationPacksPage'));
const SupportPage = lazy(() => import('@/pages/support/SupportPage'));
const PublicReportPage     = lazy(() => import('@/pages/PublicReportPage'));
const AdminAccessDeniedPage = lazy(() => import('@/pages/admin/AdminAccessDeniedPage'));

// ─── Admin Pages ──────────────────────────────────────────────────
const AdminLoginPage       = lazy(() => import('@/pages/admin/AdminLoginPage'));
const AdminDashboardPage   = lazy(() => import('@/pages/admin/AdminDashboardPage'));
const AdminUsersPage       = lazy(() => import('@/pages/admin/AdminUsersPage'));
const AdminInterviewsPage  = lazy(() => import('@/pages/admin/AdminInterviewsPage'));
const AdminSessionsPage    = lazy(() => import('@/pages/admin/AdminSessionsPage'));
const AdminResumesPage     = lazy(() => import('@/pages/admin/AdminResumesPage'));
const AdminAtsPage         = lazy(() => import('@/pages/admin/AdminAtsPage'));
const AdminSubscriptionPage = lazy(() => import('@/pages/admin/AdminSubscriptionPage'));
const AdminPaymentsPage    = lazy(() => import('@/pages/admin/AdminPaymentsPage'));
const AdminAnalyticsPage   = lazy(() => import('@/pages/admin/AdminAnalyticsPage'));
const AdminSettingsPage    = lazy(() => import('@/pages/admin/AdminSettingsPage'));
const AdminPromptsPage     = lazy(() => import('@/pages/admin/AdminPromptsPage'));
const AdminLogsPage        = lazy(() => import('@/pages/admin/AdminLogsPage'));
const AdminSupportPage     = lazy(() => import('@/pages/admin/AdminSupportPage'));
const AdminAiOpsPage       = lazy(() => import('@/pages/admin/AdminAiOpsPage'));

// ─── Route Guards ─────────────────────────────────────────────────

/**
 * ProtectedRoute — Requires authentication.
 * Unauthorized visits return to the public landing page.
 */
const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, isInitialized } = useAuth();
  if (!isInitialized) return <SuspenseLoader />;
  return isAuthenticated
    ? children
    : <Navigate to="/" replace />;
};

/**
 * GuestRoute — Only for non-authenticated users.
 * Redirects to /dashboard if already logged in as a user.
 */
const GuestRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, isInitialized } = useAuth();
  if (!isInitialized) return <SuspenseLoader />;
  if (!isAuthenticated) return children;
  return <Navigate to="/dashboard" replace />;
};

/**
 * AdminRoute — Only for authenticated admins (via AdminAuthContext).
 * Unauthorized visits return to the public landing page.
 */
const AdminRoute = ({ children }: { children: ReactNode }) => {
  const { isAdminAuthenticated, isLoading } = useAdminAuth();
  if (isLoading) return <SuspenseLoader />;
  if (!isAdminAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return children;
};

const AdminPermissionRoute = ({ permission, children }: { permission: string; children: ReactNode }) => {
  const { hasPermission, isLoading } = useAdminAuth();
  if (isLoading) return <SuspenseLoader />;
  if (!hasPermission(permission)) {
    return <AdminAccessDeniedPage requiredPermission={permission} />;
  }
  return children;
};

/**
 * AdminGuestRoute — /admin/login page.
 * If already authenticated as admin, redirect to /admin.
 */
const AdminGuestRoute = ({ children }: { children: ReactNode }) => {
  const { isAdminAuthenticated, isLoading } = useAdminAuth();
  if (isLoading) return <SuspenseLoader />;
  if (isAdminAuthenticated) return <Navigate to="/admin" replace />;
  return children;
};

// ─── App ──────────────────────────────────────────────────────────
export default function App() {
  const { initializeAuth } = useAuth();
  const location = useLocation();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    initializeAuth?.();
  }, [initializeAuth]);

  return (
    <Suspense fallback={<SuspenseLoader />}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          initial={reducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="min-h-screen"
        >
          <Routes location={location}>
      {/* ── Public ──────────────────────────────── */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/privacy" element={<LegalPage type="privacy" />} />
      <Route path="/terms" element={<LegalPage type="terms" />} />
      <Route path="/reports/public/:token" element={<PublicReportPage />} />
      <Route path="/report/:token" element={<PublicReportPage />} />

      {/* ── Guest-only (auth) ────────────────────── */}
      <Route element={<AuthLayout />}>
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route
          path="/login"
          element={<GuestRoute><LoginPage /></GuestRoute>}
        />
        <Route
          path="/register"
          element={<GuestRoute><RegisterPage /></GuestRoute>}
        />
      </Route>

      {/* ── Admin Login (guest-only for admins) ──── */}
      <Route
        path="/admin/login"
        element={
          <ErrorBoundary>
            <Suspense fallback={<SuspenseLoader />}>
              <AdminGuestRoute>
                <AdminLoginPage />
              </AdminGuestRoute>
            </Suspense>
          </ErrorBoundary>
        }
      />

      {/* ── Admin protected routes ────────────────── */}
      <Route
        element={
          <AdminRoute>
            <ErrorBoundary>
              <Suspense fallback={<SuspenseLoader />}>
                <AdminLayout />
              </Suspense>
            </ErrorBoundary>
          </AdminRoute>
        }
      >
        <Route path="/admin"             element={<AdminDashboardPage />} />
        <Route path="/admin/users"       element={<AdminUsersPage />} />
        <Route path="/admin/interviews"  element={<AdminInterviewsPage />} />
        <Route path="/admin/resumes"     element={<AdminResumesPage />} />
        <Route path="/admin/sessions"    element={<AdminSessionsPage />} />
        <Route path="/admin/ats"         element={<AdminAtsPage />} />
        <Route path="/admin/subscription" element={<AdminPermissionRoute permission="view:settings"><AdminSubscriptionPage /></AdminPermissionRoute>} />
        <Route path="/admin/payments"     element={<AdminPermissionRoute permission="view:payments"><AdminPaymentsPage /></AdminPermissionRoute>} />
        <Route path="/admin/analytics"    element={<AdminPermissionRoute permission="view:analytics"><AdminAnalyticsPage /></AdminPermissionRoute>} />
        <Route path="/admin/settings"     element={<AdminPermissionRoute permission="view:settings"><AdminSettingsPage /></AdminPermissionRoute>} />
        <Route path="/admin/prompts"      element={<AdminPermissionRoute permission="view:prompts"><AdminPromptsPage /></AdminPermissionRoute>} />
        <Route path="/admin/logs"         element={<AdminPermissionRoute permission="view:logs"><AdminLogsPage /></AdminPermissionRoute>} />
        <Route path="/admin/support"      element={<AdminPermissionRoute permission="view:support"><AdminSupportPage /></AdminPermissionRoute>} />
        <Route path="/admin/ai-ops"       element={<AdminPermissionRoute permission="view:analytics"><AdminAiOpsPage /></AdminPermissionRoute>} />
      </Route>

      {/* ── Protected (dashboard) ────────────────── */}
      <Route
        element={
          <ProtectedRoute>
            <CandidateRoute>
              <DashboardLayout />
            </CandidateRoute>
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard"                    element={<DashboardPage />} />
        <Route path="/interviews"                   element={<InterviewListPage />} />
        <Route path="/interviews/new"               element={<NewInterviewPage />} />
        <Route path="/interviews/:id/session"       element={<InterviewSessionPage />} />
        <Route path="/sessions/:id/results"         element={<SessionResultPage />} />
        <Route path="/sessions"                     element={<SessionHistoryPage />} />
        <Route path="/resumes"                      element={<ResumesPage />} />
        <Route path="/profile"                      element={<ProfilePage />} />
        <Route path="/student/coding-practice"       element={<CandidateRoute><CodingPracticePage /></CandidateRoute>} />
        <Route path="/assessments"                   element={<CandidateRoute><TechnicalAssessmentPage /></CandidateRoute>} />
        <Route path="/applications"                  element={<CandidateRoute><ApplicationTrackerPage /></CandidateRoute>} />
        <Route path="/job-match"                     element={<CandidateRoute><JobMatchExplorerPage /></CandidateRoute>} />
        <Route path="/skill-gaps"                    element={<CandidateRoute><JobMatchExplorerPage mode="skills" /></CandidateRoute>} />
        <Route path="/readiness"                     element={<CandidateRoute><PlacementReadinessPage /></CandidateRoute>} />
        <Route path="/copilot"                       element={<CandidateRoute><CareerCopilotPage /></CandidateRoute>} />
        <Route path="/system-design"                 element={<CandidateRoute><SystemDesignStudioPage /></CandidateRoute>} />
        <Route path="/github"                        element={<CandidateRoute><GithubPortfolioPage /></CandidateRoute>} />
        <Route path="/story-bank"                    element={<CandidateRoute><StoryBankPage /></CandidateRoute>} />
        <Route path="/preparation-packs"             element={<CandidateRoute><PreparationPacksPage /></CandidateRoute>} />
        <Route path="/support"                       element={<CandidateRoute><SupportPage /></CandidateRoute>} />
      </Route>

      {/* ── 404 fallback ─────────────────────────── */}
      <Route path="*" element={<RouteFallback />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
    </Suspense>
  );
}

const CandidateRoute = ({ children }: { children: ReactNode }) => {
  const { user, isInitialized } = useAuth();
  if (!isInitialized) return <SuspenseLoader />;
  return user?.role === 'candidate' ? children : <Navigate to="/" replace />;
};

const PROTECTED_ROUTE_PREFIXES = [
  '/dashboard',
  '/interviews',
  '/sessions',
  '/resumes',
  '/profile',
  '/student/coding-practice',
  '/assessments',
  '/applications',
  '/job-match',
  '/skill-gaps',
  '/readiness',
  '/copilot',
  '/system-design',
  '/github',
  '/story-bank',
  '/preparation-packs',
  '/support',
  '/admin',
];

const RouteFallback = () => {
  const { pathname } = useLocation();
  const isProtectedRouteFamily = PROTECTED_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  return isProtectedRouteFamily
    ? <NotFoundPage />
    : <Navigate to="/" replace />;
};

