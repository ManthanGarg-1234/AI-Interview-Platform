# Deployment

This repository deploys as two services: a static Vite frontend on Cloudflare Pages and a persistent Express/Socket.IO backend on Render. MongoDB Atlas remains the database.

## 1. Create the Cloudflare Pages project

Create a Pages project connected to this repository with:

- Root directory: `frontend`
- Build command: `npm ci && npm run build`
- Build output directory: `dist`
- Node.js version: `22`

Record the Pages origin (for example, `https://<project>.pages.dev`). The initial build can omit `VITE_API_URL`; the frontend will use its `/api` fallback until the backend is deployed.

## 2. Deploy the backend to Render

1. Connect the repository to Render and create a Blueprint from the root `render.yaml`.
2. Set the Blueprint's secret values in Render:
   - `MONGO_URI`: the production MongoDB Atlas connection string.
   - `CLIENT_URL`: the exact Cloudflare Pages frontend origin, without a trailing slash.
   - `JWT_SECRET`, `JWT_REFRESH_SECRET`, `ADMIN_JWT_SECRET`, `ADMIN_JWT_REFRESH_SECRET`: four distinct random secrets, each at least 32 characters.
   - `SETTINGS_ENCRYPTION_KEY`: a separate random secret, at least 32 characters.
   - `GROQ_API_KEY`: the API key used by interview and coaching features.
3. The Blueprint uses Render's free plan to avoid unexpected charges. Free instances can sleep when idle; for reliable live interviews, choose an always-on paid plan only after reviewing its price.
4. In MongoDB Atlas, allow connections from the backend host. Restrict access to Render's outbound IP ranges where practical rather than opening the database to all IPs.
5. After deployment, verify `https://<backend-host>/api/health/ready` returns HTTP 200.

Optional capabilities need additional backend variables:

- Resume/avatar uploads: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.
- Google sign-in: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` set to `https://<backend-host>/api/auth/google/callback`.
- Resume/job-description embeddings: `OPENAI_API_KEY`.

Keep all backend secrets in Render's environment settings. Do not put them in the frontend or commit them to the repository.

## 3. Connect the frontend to the backend

After the backend is deployed, set the Cloudflare Pages build environment variable `VITE_API_URL` to `https://<backend-host>/api` and redeploy. This URL is embedded during the build, so rebuild after changing it; it is public, not a secret. Cloudflare Pages provides SPA fallback for client-side routes when the output does not contain a top-level `404.html`.

Use the Pages site's canonical origin as the backend's `CLIENT_URL`. The backend currently allows one frontend origin; if you use a custom domain, set `CLIENT_URL` to that domain and use it consistently.

## Same-site authentication with custom domains

The default `pages.dev` frontend and `onrender.com` API are different sites. Production cookies currently use `SameSite=None` for that split-domain setup, but browser third-party-cookie restrictions can still make sign-in unreliable.

For production, attach domains under the same registrable domain, for example `app.example.com` on Cloudflare Pages and `api.example.com` on Render. Then configure:

- Render `CLIENT_URL=https://app.example.com`.
- Pages `VITE_API_URL=https://api.example.com/api`, then rebuild the frontend.
- Render `AUTH_COOKIE_SAME_SITE=lax`.
- Render `GOOGLE_REDIRECT_URI=https://api.example.com/api/auth/google/callback`.
- The Google OAuth client’s authorized origin as `https://app.example.com` and callback URI as the API URL above.

Use the DNS records and domain verification instructions shown by Cloudflare and Render. The browser treats sibling subdomains as same-site; the API cookies can remain host-only on `api.example.com`, so do not broaden cookie scope to the parent domain unless the deployment specifically requires it. Do not set `SameSite=Lax` while the app and API remain on unrelated `pages.dev` and `onrender.com` domains.

## 4. Verify the deployment

1. Confirm the backend readiness endpoint returns HTTP 200.
2. Open the Cloudflare Pages site and verify login, API requests, protected-route refreshes, and a live Socket.IO interview.
3. If Google sign-in is enabled, add the deployed frontend origin and backend callback URL to the Google OAuth client.
4. If the site loads but API calls fail, confirm `VITE_API_URL` ends in `/api` and `CLIENT_URL` exactly matches the frontend origin.
