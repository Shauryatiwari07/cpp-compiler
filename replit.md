# C++ Online Compiler

A browser-based C++ playground where anyone can write, compile, and run C++ code instantly and see the exact stdout/stderr/exit code.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/cpp-compiler run dev` — run the frontend
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string (not currently used by this app; no tables defined yet)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM (provisioned, unused so far — no persistence needed for the compiler)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- C++ toolchain: Clang 20 (`clang++`), installed as a Replit module

## Where things live

- Frontend: `artifacts/cpp-compiler` — single-page React app (code editor + stdin + run + terminal-style output)
- Backend route: `artifacts/api-server/src/routes/compile.ts` — validates input, calls `compileAndRunCpp`
- Compile/run logic: `artifacts/api-server/src/lib/cppRunner.ts` — writes source to a temp dir, compiles with `clang++`, runs the binary under `ulimit` caps and a wall-clock timeout, cleans up
- API contract: `lib/api-spec/openapi.yaml` (`POST /compile` operation `compileAndRun`)

## Architecture decisions

- No persistence/auth — this is a stateless single-request compile-and-run tool, so there's no database schema yet despite the provisioned Postgres instance.
- Compilation and execution are sandboxed only via OS-level `ulimit` (CPU time, virtual memory, output file size) plus a 5s wall-clock timeout on the run step and a 10s timeout on compilation — this is process-level isolation, not a full sandbox (no container/VM per run, no network restriction on the compiled binary). Fine for a low-stakes demo tool; would need stronger isolation for a public tool exposed at scale.
- Compiler diagnostics have the ephemeral temp source path rewritten to `main.cpp` before returning to the client so responses don't leak filesystem paths.

## Product

- Single view: paste/edit C++ source, optionally provide stdin, click Run.
- Output panel shows compiler diagnostics, program stdout/stderr, exit code, timeout status, and duration — all surfaced distinctly.

## User preferences

_None recorded yet._

## Gotchas

- The compile/run step shells out to `clang++`/`bash` per request — every request costs at least one process spawn plus compile time (typically <1s for small programs).
- Infinite loops or long-running programs are killed after 5 seconds and reported as `timedOut: true`, not as an error.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
