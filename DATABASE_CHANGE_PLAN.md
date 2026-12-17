# Database Change Plan (B00)

All schema changes preserve existing user data and backward compatibility.

## Batch B01 – Security & Authentication
1. **`User.model.js`**:
   - Add `refreshTokens`: array of `{ tokenHash, familyId, audience ('candidate' | 'admin'), expiresAt, createdAt, revokedAt, replacedByHash }` (capped per user, `select: false`) to support refresh token rotation, reuse detection, and multi-session revocation.
   - Add `deletedAt` (`Date`, default `null`) and `suspendedReason` (`String`, default `''`) for soft-delete/suspension tracking.
   - Keep existing `refreshToken` field temporarily for backward compatibility if needed, or migrate cleanly.
2. **`AuditLog.model.js`**:
   - Expand `category` enum if needed (`'auth' | 'admin' | 'ai' | 'payment' | 'scraper' | 'email' | 'security' | 'support'`).
   - Add optional structured fields: `actorId`, `actorRole`, `targetType`, `targetId`, `outcome` (`'success' | 'failed' | 'denied'`), `before`, `after`, `ipAddress`, `requestId`.
   - Enforce append-only semantics via Mongoose pre-hooks blocking `updateOne`, `findOneAndUpdate`, `deleteOne`, `deleteMany` on `AuditLog` in application code.

## Batch B02 – Candidate Portal Intelligence
1. **`Resume.model.js`**:
   - Add `extractionMethod` (`'pdf' | 'docx' | 'ocr' | 'manual' | 'none'`) and `structuredSections` (`summary`, `skills`, `experience`, `education`, `projects`) if not already present.
2. **`JobApplication.model.js`**:
   - Add `resumeId` (`ObjectId` ref `Resume`) and `followUpAt` (`Date`) / `reminderSent` (`Boolean`) for resume-to-application linking and follow-up reminders.

## Batch B03 – Admin Portal Operations
1. **`SupportCase.model.js`** (New):
   - `userId`, `subject`, `category`, `severity` (`low | medium | high | critical`), `status` (`open | in_progress | waiting_user | resolved | closed`), `assignedAdminId`, `messages` (conversation history), `internalNotes`, `resolution`, `resolvedAt`.
2. **`User.model.js`**:
   - Add `supportNotes`: `[{ note, adminId, createdAt }]` for admin support investigation.
3. **`SystemSetting.model.js`**:
   - Add `configHistory`: `[{ changedBy, changedAt, summary, diff }]` for configuration history and rollback support.
   - Encrypt sensitive API keys/secrets at rest using AES-256-GCM helper (`backend/src/utils/crypto.utils.js`) and never return plaintext secrets to clients.
   - **Encryption Key Migration Strategy**:
     - Production requires a dedicated `SETTINGS_ENCRYPTION_KEY` (>= 32 chars, distinct from `JWT_SECRET`).
     - `decryptSecret` tries `SETTINGS_ENCRYPTION_KEY` first, then falls back to `SETTINGS_ENCRYPTION_LEGACY_KEY` (or `JWT_SECRET` when `ALLOW_LEGACY_SETTINGS_KEY_FALLBACK=true` during migration) so previously encrypted `enc:v1:...` values remain readable until re-saved under the new key.

## Batch B04 – Integrations & Reliability
1. **`BackgroundJob.model.js`** (New, or Mongo-backed job ledger complementing in-memory/Redis queue):
   - `type`, `status` (`queued | running | completed | failed | dead_letter`), `idempotencyKey`, `payload`, `attempts`, `maxAttempts`, `lastError`, `completedAt`.
2. **`Notification.model.js`** & **`User.model.js`**:
   - Add `notificationPreferences` on `User` (`emailEnabled`, `interviewReminders`, `applicationReminders`, `learningReminders`) and `deliveryChannel`/`deliveryStatus` on `Notification`.
