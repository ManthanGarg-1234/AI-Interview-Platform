# Test & Build Baseline (B00)

Recorded at start of B00 on `2026-12-17`.

## Backend Test Suite (`cd backend && npm test`)
- **Command**: `jest`
- **Result**: PASS
- **Test Suites**: 20 passed, 20 total
- **Tests**: 73 passed, 73 total
- **Note**: Jest reported a force-exit warning (`A worker process has failed to exit gracefully and has been force exited`) likely due to an un-unref'd timer or open handle in a test suite.

## Frontend Test Suite (`cd frontend && npm test`)
- **Command**: `vitest run`
- **Result**: PASS
- **Test Files**: 18 passed, 18 total
- **Tests**: 33 passed, 33 total
- **Duration**: 54.65s

## Frontend Production Build (`cd frontend && npm run build`)
- **Command**: `vite build`
- **Result**: PASS (exit code 0)
- **Duration**: 58.04s
- **Notes**: 3447 modules transformed; `StudioScene` chunk is 830.52 kB (Three.js).
