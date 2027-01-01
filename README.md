# CodeForge — Multi-Language Online Compiler & IDE

A clean, fast, cross-platform browser IDE for compiling, running, testing, and inspecting **C++**, **C**, **Python**, and **Java** code locally or on your own server.

## Features

- **Multi-Language & Multi-Compiler Support**
  - Auto-detects installed compilers (`g++`, `clang++`, `gcc`, `clang`, `python`/`python3`, `javac`/`java`) and exact versions.
  - Dynamically probes supported language standards (e.g., `c++11` → `c++23`, `c89` → `c23`), so it works seamlessly with older MinGW GCC as well as modern GCC/Clang.
  - Configurable optimization levels (`-O0`, `-O1`, `-O2`, `-O3`, `-Os`), warning presets (`None`, `-Wall -Wextra`, `Strict -Wpedantic`, `-Werror`), safe allowlisted extra compiler flags, CLI arguments (`argv`), and execution timeout (`1–15s`).
- **CodeMirror 6 Editor**
  - Syntax highlighting for C/C++, Python, and Java.
  - Line numbers, active line highlight, bracket matching, auto-closing brackets, code folding, autocompletion, search/replace (`Ctrl+F`), and comment toggle (`Ctrl+/`).
  - Adjustable font size, tab size (`2` or `4` spaces), word wrap, and **Dark / Light** themes.
- **Multi-File Projects**
  - Add and remove additional source/header files (`.hpp`, `.h`, `.cpp`, `.c`, `.py`, `.java`) compiled together with your main file.
  - Upload local files or download your active file directly.
- **Structured Diagnostics & Jump-to-Line**
  - Parses GCC, Clang, `javac`, and Python errors/warnings/notes into structured cards with severity filtering.
  - Click any diagnostic to jump directly to that file, line, and column in the editor.
- **Built-in Test Case Runner**
  - Compiles your program **once** and runs it against multiple `stdin` / expected-output test cases with pass/fail badges, per-case timing, and actual-output diffs.
- **Assembly & Preprocessor View (C / C++)**
  - Inspect generated Assembly (`-S`, Intel or AT&T syntax) and Preprocessor output (`-E`) using your active flags.
- **Syntax Check Mode**
  - Check code for errors and warnings without executing (`Ctrl+Shift+Enter`).
- **Productivity & Persistence**
  - Curated starter & algorithm templates (Hello World, Two Sum, Multi-File Project, Graph BFS, Pointers/`qsort`, Linked List, Fibonacci DP, Java Scanner).
  - Auto-saved drafts per language, named snippets (`Ctrl+S`), and run history in `localStorage`.
  - One-click **Share Link** encoded in the URL hash (no database required).

## Project Structure

```text
├── client/                  # React 19 + Vite + Tailwind CSS v4 + CodeMirror 6 frontend
│   └── src/
│       ├── components/      # CodeEditor, OutputPanel, Sidebar, SettingsModal
│       ├── data/            # Curated templates for C++, C, Python, Java
│       └── lib/             # API client & localStorage/share helpers
├── server/                  # Express 5 + TypeScript backend
│   └── src/
│       ├── lib/             # Auto-detection, diagnostics parser, cross-platform runner
│       └── routes/          # /api/healthz, /api/compilers, /api/compile, /api/test, /api/inspect
└── package.json             # npm workspaces root
```

## Prerequisites

- **Node.js** `>= 20`
- At least one installed toolchain in `PATH`:
  - **C++**: `g++` or `clang++`
  - **C**: `gcc` or `clang`
  - **Python**: `python` or `python3`
  - **Java**: `javac` and `java`

## Quick Start

```bash
# Install dependencies
npm install

# Run server (port 5000) and client (port 5173) together
npm run dev
```

Open `http://localhost:5173` in your browser.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts both Express API and Vite dev server with hot reload |
| `npm run typecheck` | Typechecks both `server` and `client` |
| `npm run build` | Builds frontend (`client/dist`) and backend (`server/dist`) |
| `npm start` | Runs the production server serving both API and built frontend |

## API Endpoints

- `GET /api/healthz` — Server health check
- `GET /api/compilers` — List auto-detected compilers, versions, and supported standards (`?refresh=1` to re-probe)
- `POST /api/compile` — Compile & run code (supports `files`, `stdin`, `args`, `standard`, `optimization`, `warnings`, `extraFlags`, `timeoutMs`, `checkOnly`)
- `POST /api/test` — Compile once and run a batch of `{ id, name, stdin, expectedOutput }` test cases
- `POST /api/inspect` — Generate assembly (`mode: "assembly"`) or preprocessor output (`mode: "preprocess"`) for C/C++

## Security Note

User programs run directly on the host machine inside an ephemeral temp directory with:
- Wall-clock execution timeouts (process tree termination on Windows; `ulimit` CPU/memory/file caps on Linux/macOS)
- Bounded concurrency (max 4 simultaneous runs) and output truncation (256 KB)
- Allowlisted compiler flags and path-traversal checks on multi-file names

For public multi-tenant deployments at scale, run this server inside an isolated container or microVM sandbox (e.g., Docker with `--network none`, Firecracker, or gVisor).

## License

MIT
