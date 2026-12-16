# Architecture Index

This index navigates a source-backed architecture and behavior inventory intended to inform a **separate independent implementation**.

## Implementation Guide

**This index is not the full contract. Do not implement from this file alone; follow the artifact paths below.**

### Global artifacts

- `unit_graph.yaml`
  - Who reads: all implementation workers.
  - Use for: current REST/socket feature boundaries, source anchors and inter-feature dependencies.
  - How to consume: locate the assigned unit; use its `trigger_detail`, source anchors and dependencies.
- `migration_boundary.yaml`
  - Who reads: all workers.
  - Use for: the requested new-project boundary; full independent rewrite; no old source copied as-is.
  - How to consume: `must_rewrite` states what the separate project must implement; `copy_as_is` is intentionally empty.
- `wire_contracts.yaml`
  - Who reads: workers implementing user/admin APIs and live interview transport.
  - Use for: source API/event surface and capability-level contracts.
  - How to consume: filter by the assigned unit. The new project has no stated legacy API compatibility requirement; define its precise DTOs and status codes from agreed requirements.
- `shared_modules.yaml`
  - Who reads: workers implementing auth/RBAC or AI integrations.
  - Use for: cross-feature auth and AI-client boundaries.
  - How to consume: filter `used_by_units`; these are design evidence, not source to copy.
- `cross_unit_state.yaml`
  - Who reads: session and realtime-interview workers.
  - Use for: session recovery state and token propagation.
  - How to consume: filter flows where `writer.unit` or `reader.unit` matches.
- `project-structure.md`
  - Who reads: all design and implementation workers.
  - Use for: product areas, routes, source layout, operational boundaries and evidence limitations.
- `tech-stack.md`
  - Who reads: all workers.
  - Use for: current manifest-declared languages, frameworks, dependencies, configuration and external systems. It documents the current stack, not a recommendation.
- `data-model.md`
  - Who reads: workers implementing persistence and API behavior.
  - Use for: current entities, fields, nested records, references and indexes; preserve only those agreed for the new product.
- `seams.yaml` is intentionally absent: this request describes a full independent rewrite, not a partial cut with frozen legacy components.

### Unit artifact paths and completion evidence

Each unit below reads:

- `units/<unit>/behavior.yaml` — source-anchored observable behaviors, error paths and concurrency model.
- `units/<unit>/bindings.yaml` — current route/event binding and environment dependency.
- `units/<unit>/unit_decomposition.yaml` — advisory split candidates only (`commit: false`).

Before marking a unit complete, report: artifacts read; implemented behavior items; any intentionally changed/unimplemented capability; the new API/event contract; and applicable unit, integration, build, and runtime verification. Do not copy implementation text or assets from the source project.

| Unit | External trigger |
|---|---|
| `health` | GET `/api/health/live`, `/api/health/ready`, `/api/health` |
| `authentication` | Candidate auth API and optional Google OAuth |
| `user-account` | User/profile/dashboard/preparation-plan API |
| `resumes` | Resume upload, parsing, ATS, comparison and report API |
| `interviews` | Interview configuration and question generation API |
| `sessions` | Interview session lifecycle/evaluation API |
| `admin` | Admin auth and permissioned platform API |
| `practice` | Candidate practice and progress API |
| `gamification` | Candidate gamification/leaderboard API |
| `applications` | Job application and calendar API |
| `review-queue` | Spaced repetition API |
| `reports` | Public report and share-link API |
| `communication` | Communication round API |
| `salary-negotiation` | Negotiation practice API |
| `career-intelligence` | Readiness and skills API |
| `copilot` | Career Copilot API |
| `notifications` | Notification inbox API |
| `assessments` | Timed technical assessment API |
| `realtime-interview` | Authenticated Socket.IO interview events |

### Unit-specific global rows

For every unit, also filter:

- `wire_contracts.yaml`: `unit == <unit>`.
- `shared_modules.yaml`: `used_by_units` includes the unit.
- `cross_unit_state.yaml`: flow writer or reader is the unit.
- `unit_graph.yaml`: `depends_on` and `shared_refs`.

The route-module units are feature/resource groups for analysis; their exact declared methods and paths are listed in `wire_contracts.yaml`. This grouping does not mean each HTTP operation is one deployable service.
