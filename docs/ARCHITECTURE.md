# CareerPrepAI — System Architecture

## 1. Modular Monolith Overview

CareerPrepAI uses a modular monolith architecture:
- **Frontend (`frontend/`):** React 18 SPA bundled with Vite, styled with Tailwind CSS + Warm Amber CSS custom properties (`--cp-*`), state via Zustand (`authStore`) + TanStack Query, real-time streaming via `socket.io-client`.
- **Backend (`backend/`):** Express.js REST API + Socket.IO server (`socket.js`), MongoDB/Mongoose persistence, optional Redis client (`config/redis.js`), Groq/OpenAI LLM integration (`services/aiClient.js`), Cloudinary document/avatar storage.

## 2. Career Intelligence Loop

```text
Resume Intelligence (P0.6/P1.3) ──┐
Interview & Evaluation (P0.1/P0.2)┼──▶ Career Intelligence Engine (P0.3) ──▶ Placement Readiness (P0.4)
DSA & Adaptive Learning (P1.1/P1.2)┤         │                                        │
Technical Assessments (P1.6) ─────┤         ▼                                        ▼
Communication & Job Tracker (P1.4/P1.5) ──▶ AI Career Copilot (P0.5) ◀── Personalized Learning Plans
```

Every candidate module emits traceable `SkillEvidence` records so readiness scores, skill gaps, learning plans, and Copilot recommendations are grounded in persisted evidence rather than arbitrary heuristics.
