# Coding Practice Hub

## Architecture

The app uses React 18, Vite, React Router, Axios, Express, MongoDB, and Mongoose. The Hub reuses the candidate dashboard shell, existing bearer-token authentication, and existing API conventions. It adds `PracticeQuestion` as the reusable content collection and `PracticeProgress` as a candidate-owned collection with a unique `(userId, questionId)` constraint. No SQL migration is needed; Mongoose creates collection indexes through the existing model/index behavior.

## What is included

- Candidate-only navigation and `/student/coding-practice` route.
- A preparation overview for all requested subject areas, with the requested DSA and SQL sheet taxonomies.
- Search and category, sheet, difficulty, status, and bookmark filters against the API.
- Candidate-specific status, bookmark, and private note persistence.
- Dashboard totals based on actual active questions and the signed-in candidate's progress.
- A repeatable seed command and a small starter set of curated questions with exact external destinations.
- HTTPS-only destination rendering and safe new-tab link attributes.

## Seed the starter question catalog

Set `MONGO_URI` in `backend/.env`, then from `backend` run:

```sh
npm run seed:practice
```

The script upserts by stable question slug and does not touch candidate progress. It currently seeds a small starter set, not a comprehensive question bank. Category/sheet taxonomy entries with no seeded questions show a real count of zero and an empty state. Add more question objects to `backend/src/services/practiceCatalog.js` after checking their title, attribution, destination, and sheet; rerun the seed command to publish them.

## API

All endpoints require a valid candidate bearer token:

- `GET /api/practice/dashboard`
- `GET /api/practice/categories`
- `GET /api/practice/questions` with `category`, `sheet`, `topic`, `difficulty`, `status`, `search`, `bookmarked`, `page`, and `limit` filters
- `PATCH /api/practice/questions/:id/progress` with `status`, `bookmarked`, and/or `notes`

Recruiter/admin roles are not present in this app's candidate role model; non-candidate roles receive `403` from the practice API and are redirected away from the candidate page.

## Current scope limits

The starter release does not include admin content editing, SQL execution, a full question bank for every taxonomy topic, company-specific sourced question collections, automated external completion sync, or AI mentor/interview feedback recommendations. Those integrations need real content and existing service touchpoints; this release does not claim they are active. Streaks and time estimates are not shown because the current content/progress model does not support reliable values for them. No editor dependency was added because all seeded practice runs on the linked platforms.

## Verification

From `backend`, run `npm test -- --runInBand`. From `frontend`, run `npm run build`. The repository has no ESLint configuration and no frontend test setup, so `npm run lint` cannot currently run successfully.
