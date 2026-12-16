# CareerPrepAI — Security Audit & Remediation (B00)

**Audit Date:** 2026-12-07  
**Classification:** Internal Engineering Security Review

---

## 1. Credential Exposure Report

> **Note:** No secret values are printed in this report or in terminal logs.

Inspection of the supplied workspace archive identified populated environment files:
- `backend/.env` — Populated keys detected:
  - `MONGO_URI`
  - `JWT_SECRET`, `JWT_REFRESH_SECRET`
  - `GROQ_API_KEY`
  - `OPENAI_API_KEY`
  - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
  - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
  - `REDIS_URL`
- `frontend/.env` — Populated keys detected:
  - `VITE_API_URL`, `VITE_APP_NAME` (non-secret client config)

### Git Exposure Check
- `git ls-files "*env*"` confirms only `backend/.env.example` and `frontend/.env.example` are tracked in Git.
- `git log --all --full-history -- "backend/.env" ".env" "frontend/.env"` returned empty (never committed to Git history in this repo).
- `.gitignore` and `backend/.gitignore` ignore `.env`, `.env.*`, `!.env.example`, and `*.bak*`.

### Required Credential Rotation (Action for Operator)
Because `backend/.env` was distributed in the archive, **all credentials in `backend/.env` must be treated as compromised and rotated** via their respective dashboards:
1. **MongoDB Atlas:** Rotate database user password and update `MONGO_URI`.
2. **JWT Secrets:** Generate new cryptographically random 64-byte secrets for `JWT_SECRET` and `JWT_REFRESH_SECRET` (invalidates existing tokens).
3. **Groq API:** Revoke and regenerate `GROQ_API_KEY` in Groq Console.
4. **OpenAI API:** Revoke and regenerate `OPENAI_API_KEY` in OpenAI Platform.
5. **Cloudinary:** Rotate `CLOUDINARY_API_SECRET` / API key in Cloudinary Console.
6. **Google OAuth:** Rotate `GOOGLE_CLIENT_SECRET` in Google Cloud Console.
7. **Redis:** Rotate Redis password / ACL credentials if using a hosted Redis instance.

---

## 2. Administrator Provisioning Remediation

- **Finding:** `backend/src/scripts/seedAdmin.js` previously contained a hardcoded admin email and weak password (`passwore123`), printed the plaintext password to `console.log`, and silently reset existing admin passwords on re-run.
- **Remediation (Completed in B00):**
  - Removed all hardcoded credentials.
  - Now requires `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` via environment variables.
  - Enforces password complexity (minimum 12 characters, uppercase, lowercase, digit, special character).
  - Never prints plaintext passwords.
  - Skips existing accounts unless `--force-reset` is explicitly passed.
  - Documented `ADMIN_SEED_*` placeholders in `backend/.env.example`.

---

## 3. Authentication & Authorization Review

- **JWT & Refresh Tokens:** `auth.middleware.js` and `adminAuth.middleware.js` verify `JWT_SECRET`, check `isActive`, `isBanned`, and `changedPasswordAfter(decoded.iat)`. Refresh tokens use separate `JWT_REFRESH_SECRET`.
- **Google OAuth:** Uses cryptographic `state` parameter stored in `HttpOnly; SameSite=Lax` cookie (`Secure` in production), verifies `email_verified`, and delivers tokens via URL fragment (`#accessToken=...`).
- **RBAC Role Alignment Fix (Completed in B00):** `adminAuth.middleware.js` previously restricted `ADMIN_ROLES` to `['admin', 'super_admin']`, blocking `support` and `content_manager` roles defined in `rbac.js` and `adminAuth.controller.js`. Aligned `ADMIN_ROLES` to `['admin', 'super_admin', 'support', 'content_manager']` while `requirePermission(...)` enforces granular route-level authorization.
- **Socket.IO Authentication:** `socket.js` authenticates JWT on handshake, checks user active/banned status, verifies session ownership (`Session.findOne({ _id: sessionId, userId: socket.user._id })`), and applies per-user and per-session rate limiting.
- **Upload Security:** `upload.middleware.js` enforces 5MB limit and extension/MIME checks; `resume.controller.js` validates magic bytes (`%PDF-`, `PK`, `D0CF11E0`) before uploading to Cloudinary.
- **Debug Route Gating (Completed in B00):** `POST /api/resumes/chunk-preview` in `resume.routes.js` is now disabled when `NODE_ENV === 'production'`.
- **Logging:** `errorHandler.js` avoids logging request bodies, answers, resume text, or provider error payloads.

---

## 4. Ongoing Security Controls for Upcoming Batches

- **Prompt Injection Defense (B01–B05):** Resumes, job descriptions, and user notes must be treated as untrusted data, wrapped/delimited cleanly, and never allowed to override system instructions.
- **AI Output Validation (B02–B08):** All LLM JSON outputs must be validated against strict schemas before persistence or display.
- **Copilot Isolation (B04):** Every Copilot retrieval and tool call must enforce `userId: req.user._id` ownership and require explicit user confirmation before mutating learning plans or tasks.
