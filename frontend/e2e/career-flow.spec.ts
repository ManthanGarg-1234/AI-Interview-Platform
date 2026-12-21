import { test, expect, type Page } from '@playwright/test';

const candidateStore = {
  state: {
    user: {
      _id: 'candidate-1',
      name: 'Test Candidate',
      email: 'candidate@example.com',
      role: 'candidate',
    },
    isAuthenticated: true,
  },
  version: 0,
};

const protectedFamilies = [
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
  '/admin',
];

const authenticateCandidate = async (page: Page) => {
  await page.addInitScript(({ store }) => {
    localStorage.setItem('ai-interview-auth', JSON.stringify(store));
  }, { store: candidateStore });

  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ success: true, user: candidateStore.state.user }),
    });
  });
};

test('candidate can configure a subject-wise CS assessment', async ({ page }) => {
  await authenticateCandidate(page);
  await page.route('**/api/assessments/subjects', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        subjects: [{
          subject: 'DBMS',
          topics: ['Transactions & ACID', 'Concurrency & Isolation'],
          topicCounts: { 'Transactions & ACID': 1, 'Concurrency & Isolation': 1 },
          attempts: 0,
        }],
      }),
    });
  });
  await page.route('**/api/assessments/history', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, assessments: [] }) });
  });

  await page.goto('/assessments');
  await page.getByRole('button', { name: 'Configure & Start' }).click();
  await page.getByRole('button', { name: 'Transactions & ACID' }).click();
  await expect(page.getByRole('heading', { name: 'Configure DBMS' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Transactions & ACID' })).toHaveAttribute('aria-pressed', 'true');
});

test('career sidebar exposes the three enhanced workspace options', async ({ page }) => {
  await authenticateCandidate(page);
  await page.route('**/api/applications*', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        applications: [],
        summary: { dueSoon: 0, overdue: 0, followUpsDue: 0 },
        totalPages: 1,
      }),
    });
  });
  await page.route('**/api/resumes', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, resumes: [] }) });
  });
  await page.route('**/api/sessions*', async (route) => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, sessions: [] }) });
  });

  await page.goto('/applications');
  await expect(page.getByRole('link', { name: 'Job applications' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Job match explorer' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Skill gap analyzer' })).toBeVisible();

  const nav = page.getByRole('navigation', { name: 'Main navigation' }).first();
  await expect(nav).toHaveCSS('overflow-y', 'hidden');
  expect(await nav.evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(true);
});

test('public root and exact protected URLs return to the landing page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Prepare for the interview/i })).toBeVisible();
  await page.getByRole('link', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL('http://127.0.0.1:5173/login');
  await expect(page.getByRole('heading', { name: 'Sign in to your account' })).toBeVisible();

  await page.goto('/not-a-real-route');
  await expect(page.getByRole('heading', { name: /Prepare for the interview/i })).toBeVisible();

  for (const prefix of protectedFamilies) {
    await page.goto(prefix);
    await expect(page.getByRole('heading', { name: /Prepare for the interview/i })).toBeVisible();
    await expect(page).toHaveURL('http://127.0.0.1:5173/');
  }
});

test('malformed protected URLs show a 404 instead of the landing page', async ({ page }) => {
  for (const prefix of protectedFamilies) {
    await page.goto(`${prefix}/unexpected-path`);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expect(page).toHaveURL(`http://127.0.0.1:5173${prefix}/unexpected-path`);
  }
});
