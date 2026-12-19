# HirePulseAI Warm Amber UI Redesign

## Design direction

Warm Amber: Warm Cream `#F7F1E8`, Soft Sand `#E8DCCB`, Amber `#D99A32`, Terracotta `#C87950`, Espresso `#292321`, and Warm White `#FFFCF7`. Keep semantic success, warning, error, and information colors distinct from the brand palette. Preserve Manrope, DM Sans, and JetBrains Mono.

## Audit findings

- The application is a React/Vite SPA with public, guest, candidate, and administrator route groups in `frontend/src/App.jsx`.
- `frontend/src/index.css` already centralizes light/dark CSS variables and common controls, but those tokens currently implement the previous Ivory/Midnight Blue/Electric Blue palette. Tailwind `brand` shades, auth accents, chart values, and some legacy page classes also contain blue/green/indigo colors.
- Theme preference persists as `hirepulseai-theme`; legacy `hirepulse-theme` and `careerprep-theme` values remain readable for migration. Theme switching is shared through `AppContext` and `ThemeToggle`.
- Manrope, DM Sans, and JetBrains Mono are already loaded and used. Shared `Button`, `Card`, `MetricCard`, `PageHeader`, status, empty/error, progress, loading, and dialog primitives exist in `components/ui`.
- The prior implementation completed the shared theme foundation using the now-superseded Ivory/Blue palette, candidate-owned Job Application Tracker, dashboard application activity, and dedicated `/job-match` and `/skill-gaps` entry points. Those features and their data flows must be preserved while restyling.
- The worktree contains earlier changes and deletions. Redesign work must be additive and scoped; no cleanup or rollback of unrelated files.

## Route-by-route redesign plan

| Route / screen | Existing implementation | Redesign plan |
|---|---|---|
| `/` | Landing page | Warm editorial hero, product preview, feature/workflow sections, responsive navigation and CTA; preserve existing claims and links. |
| `/login` | Email/password and Google login | Restyle shared auth shell and accessible form states; preserve auth behavior. |
| `/register` | Account creation and Google OAuth | Match login system; retain validation and OAuth error feedback. |
| `/auth/callback` | OAuth callback | Preserve callback behavior; style progress, success, and failure states consistently. |
| `/reports/public/:token`, `/report/:token` | Shared public report page | Apply public-safe warm surfaces, readable evidence and responsive report layout. |
| `/dashboard` | Candidate overview, preparation tools, metrics and activity | Recompose existing real data into readiness, study plan, practice metrics, recent activity and recommendations; no fabricated metrics. |
| `/interviews` | Candidate interview list | Standardize filters, cards/table, empty/loading/error states and actions. |
| `/interviews/new` | Multi-step interview setup | Restyle stepper, role/JD/resume inputs and review states without changing generation behavior. |
| `/interviews/:id/session` | Live interview workspace | Prioritize question, answer editor, timer, transcript and controls; keep keyboard, voice, STAR and save/retry behaviors. |
| `/sessions` | Session history | Clarify timeline, filters and score summaries using persisted sessions. |
| `/sessions/:id/results` | Interview result and evidence review | Warm score visualization and evidence hierarchy; preserve rubric details, excerpts and report actions. |
| `/resumes` | Resume library and ATS panel | Restyle upload/library/parse states and existing job match analysis. Resume builder is not currently routed. |
| `/job-match` | Dedicated ATS/JD match entry point | Align with shared career intelligence layout; preserve parsed-resume selection and ATS scoring. |
| `/skill-gaps` | Same ATS/JD analyzer in skill-gap mode | Present documented keyword gaps with clear limits; do not imply proficiency assessment. |
| `/student/coding-practice` | Coding catalog, filters, progress and submissions | Restyle catalogs, question workspace, answer feedback and revision while preserving existing evaluation. |
| `/applications` | Candidate-owned job tracker | Restyle list/Kanban, status analytics, forms and interview rounds; preserve owner-scoped API and associations. |
| `/profile` | Profile editor, readiness snapshot and preview | Replace dark-only legacy styling with warm semantic surfaces; preserve profile/readiness fields and privacy messaging. |
| `/admin/login` | Admin authentication | Align auth shell with the candidate auth system while retaining separate admin auth. |
| `/admin` | Admin overview | Establish executive summary hierarchy, real-data metrics and operational alerts. |
| `/admin/users` | User management | Restyle search, filters, tables, details and permission-gated actions. |
| `/admin/interviews` | Interview administration | Restyle filters, session actions and details without changing permissions. |
| `/admin/resumes` | Resume administration | Restyle inventory and review states; preserve administrative controls. |
| `/admin/sessions` | Session administration | Restyle session list/details and evaluation evidence. |
| `/admin/ats` | ATS admin placeholder | Style the existing placeholder honestly; do not invent admin ATS capability. |
| `/admin/subscription` | Subscription configuration | Restyle forms and plan controls; preserve settings permission checks. |
| `/admin/payments` | Payment/transaction views | Restyle records, filters and statuses; do not imply unconfigured payment integrations. |
| `/admin/analytics` | Admin charts and summaries | Apply warm data-visualization tokens and responsive chart containers. |
| `/admin/settings` | Platform settings | Restyle settings forms and state feedback; preserve permissions and persistence. |
| `/admin/prompts` | Prompt editing/version history | Restyle editor, history, diff and restore affordances; preserve version behavior. |
| `/admin/logs` | Operational/audit logs | Restyle filters, severity badges, details and table overflow. |
| `*` | Redirect to `/` | Preserve redirect behavior; ensure shared loading/fallback styling. |

### Requested screens with no dedicated current route

Forgot/reset password, resume builder, Ask Pulse, standalone learning dashboard, standalone flashcards/revision, standalone communication coach, company preparation, GitHub/portfolio analyzer, and a dedicated Placement Readiness Center are not separate screens in the current route tree. Some related functionality is embedded in the dashboard/profile. Do not fabricate these capabilities as part of a visual redesign; track them as product work separately.

## Batch plan

1. **Audit routes, themes, shared components and prior implementation** — complete.
2. **Warm Amber tokens and typography foundation** — complete.
3. **Global candidate/admin shells and shared components** — in progress; viewport containment, token-driven navigation/shell primitives and route-aware candidate topbar titles are applied. Admin and screen-by-screen shared styling verification remains.
4. **Landing and authentication** — complete for the existing landing, login and registration screens; OAuth callback remains behavior-only and intentionally renders no intermediate UI.
5. **Dashboard and career-preparation modules** — pending; the dashboard was previously reworked around existing real API metrics and application activity, but route-level visual verification remains.
6. **Interview, coding, resume and learning workflows** — in progress; interview setup and results now use the semantic Terracotta accent instead of legacy violet styling. Remaining interview, coding and resume screen refinement is pending.
7. **Career intelligence and application tracker** — pending.
8. **Admin, profile and settings** — pending.
9. **Responsive, accessibility, theme and motion refinement** — pending.
10. **Regression verification and production builds** — pending.

## Verification tracking

- Responsive verification: Warm Amber landing page checked at 320px with no horizontal overflow. Login and registration checked at 320px (document width 312px); login checked at 1280px (document width 1280px). Full route coverage for 320px–1440px+ is pending.
- Light/dark verification: Landing page and login inspected in light and dark themes. Theme preference persisted and theme-color metadata updated in browser; each screen must be rechecked in both themes.
- Accessibility: shared focus, skip links, labels, reduced-motion support and dialog handling exist; WCAG 2.2 AA verification remains pending.
- Contrast spot checks: primary Espresso text on Amber is 6.35:1, Espresso text on primary hover is 4.98:1, and Cream text on Espresso is 13.79:1. This is not a full contrast audit.
- Tests/builds: frontend suite passes (14 files / 27 tests); frontend lint and production build pass after the latest UI changes.

## Known issues and constraints

- Existing pages mix semantic tokens with hard-coded utilities and legacy colors, notably profile, coding practice, interview setup/session/results and several admin screens.
- No routes exist for several requested product modules listed above.
- External AI, database, OAuth and payment flows require their configured services; visual work must not replace their live data with mock values.
- Do not claim whole-platform completion until all routed screens and both themes are inspected and verified.
