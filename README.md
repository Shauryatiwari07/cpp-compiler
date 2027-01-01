<div align="center">

# ⚡ CodeForge

**A fast, clean, cross-platform multi-language online compiler & browser IDE.**

Write, compile, run, test, and inspect **C++**, **C**, **Python**, and **Java** code right in your browser—powered by CodeMirror 6, React 19, Vite, and Express 5.

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![CodeMirror](https://img.shields.io/badge/CodeMirror-6-D30707?logo=codemirror&logoColor=white)](https://codemirror.net/)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B.svg)](https://opensource.org/licenses/MIT)

[Features](#-features) • [Quick Start](#-quick-start) • [Architecture](#-architecture) • [API Reference](#-api-reference) • [Shortcuts](#-keyboard-shortcuts) • [Security](#-security)

</div>

---

## 📖 Overview

**CodeForge** started as a single-file C++ playground and was rebuilt into a clean, portable **npm workspaces** monorepo supporting multiple languages and real developer tooling on **Windows, Linux, and macOS**.

Instead of hardcoding a single compiler or Unix-only shell commands, the backend **automatically detects installed compilers** on your machine, **probes supported language standards**, and adapts its execution and timeout handling to the host OS.

---

## ✨ Features

### Multi-Language & Multi-Compiler Engine
- **4 Languages out of the box**: **C++** (`g++` / `clang++`), **C** (`gcc` / `clang`), **Python** (`python` / `python3`), and **Java** (`javac` + `java`).
- **Dynamic toolchain detection**: Automatically discovers all installed compilers, reports exact versions, and lets you switch between them (e.g., `g++` vs. `clang++`).
- **Automatic standard probing**: Probes which standards the installed compiler actually supports (`c++23`, `c++20`, `c++17`, `c++14`, `c++11`, `c++98` / `c23`, `c17`, `c11`, `c99`, `c89`), so it works cleanly on older MinGW GCC as well as modern GCC/Clang.
- **Configurable compiler flags**:
  - Optimization levels: `-O0`, `-O1`, `-O2`, `-O3`, `-Os`
  - Warning presets: `None`, `Default (-Wall -Wextra)`, `Strict (-Wall -Wextra -Wpedantic -Wshadow)`, and `Warnings as errors (-Werror)`
  - Safe, allowlisted extra flags (e.g., `-lm`, `-pthread`, `-DDEBUG=1`, `-fno-elide-constructors`)
  - Program CLI arguments (`argv`) and customizable execution timeout (`1s–15s`)
- **Syntax-check mode**: Validate code without running the resulting binary (`-fsyntax-only` for C/C++, `py_compile` for Python).

### Modern Browser IDE (CodeMirror 6)
- Syntax highlighting for **C, C++, Python, and Java**
- Line numbers, active line highlight, bracket matching, auto-closing brackets, code folding, and autocompletion
- Find & replace, comment toggle, adjustable font size (`12–22px`), tab size (`2` or `4` spaces), word wrap, and **Dark / Light** themes
- Resizable split-pane layout (`react-resizable-panels`)

### Multi-File Projects
- Create, switch between, and remove additional source/header files (`.hpp`, `.h`, `.cpp`, `.c`, `.py`, `.java`) compiled together in one build
- Upload local source files into the editor or download the active file directly
- Automatic Java `public class` filename detection so any class name compiles cleanly

### Structured Output & Analysis Tabs
- **Console**: Distinct sections for compiler output, `stdout`, `stderr`, exit code, timeout notices, and copy buttons
- **Diagnostics**: Structured parser for GCC/Clang, `javac`, and Python errors, warnings, and notes—filter by severity and **click any diagnostic to jump directly to its file, line, and column**
- **Test Case Runner**: Add multiple `{ name, stdin, expectedOutput }` cases, compile **once**, run all cases, and view pass/fail badges, execution time, and actual-output diffs
- **ASM / -E Inspector (C & C++)**: View compiler-generated **Assembly** (`-S`, toggle Intel/AT&T syntax) or **Preprocessed source** (`-E`) with your active flags
- **Info**: Shows the exact compiler version, command line executed, compile time, run time, total wall time, and byte sizes

### Productivity & Persistence
- **Curated Templates**: Starter and algorithm examples across all four languages (Hello World, Two Sum Fast I/O, Multi-File Project, Graph BFS, Pointers/`qsort`, Linked List, Fibonacci DP, Java Scanner)
- **Saved Snippets & Run History**: Stored locally in `localStorage` with one-click restore
- **Auto-saved drafts** per language
- **Shareable links**: Encodes language, project files, and `stdin` directly into the URL hash (`#share=...`)—no database required

---

## 🛠 Supported Toolchains

| Language | Compilers / Runtimes | Multi-File | Flags & Opts | Test Runner | ASM / `-E` |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **C++** | `g++`, `clang++` | ✅ | ✅ | ✅ | ✅ |
| **C** | `gcc`, `clang` | ✅ | ✅ | ✅ | ✅ |
| **Python** | `python`, `python3` | ✅ | Syntax check | ✅ | — |
| **Java** | `javac` + `java` | ✅ | Warnings (`-Xlint`) | ✅ | — |

> You only need the toolchains for the languages you want to run. CodeForge automatically enables every compiler found in your `PATH`.

---

## 🏗 Architecture

```mermaid
flowchart LR
    UI["React 19 + CodeMirror 6<br/>(client/)"] -->|HTTP JSON /api| API["Express 5 + Zod<br/>(server/)"]
    API --> Detect["Compiler Auto-Detector<br/>(compilers.ts)"]
    API --> Runner["Cross-Platform Runner<br/>(runner.ts)"]
    Runner --> Diag["Diagnostics Parser<br/>(diagnostics.ts)"]
    Runner --> Tools["g++ / clang++ / gcc / clang<br/>python / javac + java"]
```

### Project Structure

```text
cpp-compiler/
├── client/                       # Frontend (React 19, Vite 6, Tailwind v4, CodeMirror 6)
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── CodeEditor.tsx    # CodeMirror 6 wrapper with jump-to-line handle
│   │   │   ├── OutputPanel.tsx   # Console, Diagnostics, Tests, ASM/-E, Info tabs
│   │   │   ├── SettingsModal.tsx # Compiler flags, argv, timeout, editor settings
│   │   │   └── Sidebar.tsx       # Templates, Saved Snippets, Run History, Toolchains
│   │   ├── data/
│   │   │   └── templates.ts      # Built-in C++, C, Python, and Java templates
│   │   ├── lib/
│   │   │   ├── api.ts            # Typed fetch wrapper for backend endpoints
│   │   │   └── storage.ts        # localStorage & URL-hash share helpers
│   │   ├── App.tsx               # Main IDE layout and state orchestration
│   │   ├── index.css             # Theme tokens and CodeMirror/scrollbar styling
│   │   ├── main.tsx
│   │   └── types.ts              # Shared frontend TypeScript types
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts            # Proxies /api to http://localhost:5000 in dev
├── server/                       # Backend (Express 5, TypeScript 5.8, Zod)
│   ├── src/
│   │   ├── lib/
│   │   │   ├── compilers.ts      # Auto-detection & supported standards probing
│   │   │   ├── diagnostics.ts    # GCC/Clang, javac, Python output parser
│   │   │   └── runner.ts         # Compile, run, test batch, and inspect engine
│   │   ├── routes/
│   │   │   ├── compile.ts        # /api/compile, /api/test, /api/inspect
│   │   │   └── health.ts         # /api/healthz, /api/compilers
│   │   ├── app.ts                # Express app + production SPA static serving
│   │   ├── index.ts              # Server entrypoint (default port 5000)
│   │   └── types.ts              # Zod schemas and API response interfaces
│   ├── package.json
│   └── tsconfig.json
├── package.json                  # npm workspaces root scripts
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** `>= 20` (and `npm`)
- At least one compiler/runtime in your `PATH`:
  - **C/C++**: MinGW-w64 / GCC (`g++`, `gcc`) or LLVM (`clang++`, `clang`)
  - **Python**: Python 3 (`python` or `python3`)
  - **Java**: JDK (`javac` and `java`)

### Install & Run (Development)

```bash
# 1. Clone the repository
git clone https://github.com/Shauryatiwari07/cpp-compiler.git
cd cpp-compiler

# 2. Install workspace dependencies
npm install

# 3. Start API server (port 5000) and frontend (port 5173)
npm run dev
```

Open **http://localhost:5173** in your browser. Vite automatically proxies `/api` requests to `http://localhost:5000`.

### Production Build & Start

```bash
npm run typecheck
npm run build
npm start
```

In production mode, the Express server serves the compiled frontend from `client/dist` alongside the API on `http://localhost:5000` (or `process.env.PORT`).

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Runs both `server` and `client` concurrently with hot reload |
| `npm run dev:server` | Runs only the Express API server (`tsx watch`) |
| `npm run dev:client` | Runs only the Vite dev server |
| `npm run typecheck` | Typechecks both `server` and `client` workspaces |
| `npm run build` | Builds frontend (`client/dist`) and backend (`server/dist`) |
| `npm start` | Runs the production server (`node server/dist/index.js`) |

---

## ⌨ Keyboard Shortcuts

| Action | Windows / Linux | macOS |
| :--- | :--- | :--- |
| Run code | `Ctrl + Enter` | `Cmd + Enter` |
| Syntax check only | `Ctrl + Shift + Enter` | `Cmd + Shift + Enter` |
| Save snippet snapshot | `Ctrl + S` | `Cmd + S` |
| Find / Replace | `Ctrl + F` | `Cmd + F` |
| Toggle comment | `Ctrl + /` | `Cmd + /` |
| Undo / Redo | `Ctrl + Z` / `Ctrl + Y` | `Cmd + Z` / `Cmd + Shift + Z` |

---

## 📡 API Reference

Base URL: `/api`

### `GET /api/healthz`
Health check returning server status, OS platform, Node version, and timestamp.

### `GET /api/compilers`
Returns all auto-detected toolchains and supported language standards. Pass `?refresh=1` to re-probe the system `PATH`.

```json
{
  "platform": "win32",
  "compilers": [
    {
      "id": "g++",
      "language": "cpp",
      "label": "GCC (g++)",
      "command": "g++",
      "version": "g++.exe (MinGW.org GCC-6.3.0-1) 6.3.0",
      "standards": ["c++17", "c++14", "c++11", "c++98"],
      "defaultStandard": "c++17",
      "supportsOptimization": true,
      "supportsWarnings": true,
      "supportsAssembly": true,
      "supportsPreprocess": true
    }
  ]
}
```

### `POST /api/compile`
Compiles (if applicable) and runs code. Supports multi-file projects, CLI arguments, compiler options, and syntax-only checks.

```json
{
  "language": "cpp",
  "compilerId": "g++",
  "standard": "c++17",
  "optimization": "-O2",
  "warnings": "default",
  "extraFlags": "-lm",
  "args": "",
  "timeoutMs": 5000,
  "checkOnly": false,
  "filename": "main.cpp",
  "code": "#include <iostream>\nint main() { std::cout << \"Hi!\\n\"; }",
  "files": [],
  "stdin": ""
}
```

Returns `success`, `compiled`, `command`, `compilerVersion`, `stdout`, `stderr`, `compileOutput`, `diagnostics[]`, `exitCode`, `timedOut`, `compileTimedOut`, `compileMs`, `runMs`, and `durationMs`.

### `POST /api/test`
Compiles the project **once** and runs it sequentially against up to 20 test cases.

```json
{
  "language": "cpp",
  "code": "#include <iostream>\nint main() { int a, b; std::cin >> a >> b; std::cout << a + b; }",
  "cases": [
    { "id": "1", "name": "Positive", "stdin": "3 4\n", "expectedOutput": "7" },
    { "id": "2", "name": "Negative", "stdin": "-5 2\n", "expectedOutput": "-3" }
  ]
}
```

### `POST /api/inspect`
Generates assembly (`mode: "assembly"`, optional `intelSyntax: true`) or preprocessed output (`mode: "preprocess"`) for C and C++.

---

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `5000` | Port for the Express API (and production static server) |
| `VITE_PORT` | `5173` | Port for the Vite dev server |
| `API_URL` | `http://localhost:5000` | Proxy target used by Vite during development |

---

## 🛡 Security

CodeForge includes baseline process-level protections for local and trusted deployments:
- Ephemeral temporary directory created and deleted for every request
- Path rewriting so host filesystem paths are stripped from compiler/runtime output
- Strict filename validation preventing path traversal on multi-file uploads
- Allowlist regex for extra compiler flags (blocks arbitrary include paths, plugins, or output overrides)
- Bounded concurrency (max 4 simultaneous jobs) and output truncation (`256 KB`)
- Wall-clock execution timeouts: `taskkill /t /f` process-tree termination on Windows; `ulimit` CPU/memory/file caps on Linux/macOS

> [!WARNING]
> User code executes directly on the host OS without container or VM isolation. **Do not expose this server directly to untrusted public traffic** without placing execution inside an isolated sandbox (such as Docker with `--network none --memory=... --cpus=...`, gVisor, or Firecracker).

---

## ❓ Troubleshooting

- **Compiler shows as `missing` in the sidebar**: Ensure the compiler binary (`g++`, `gcc`, `python`, `javac`) is installed and added to your system `PATH`, then click the refresh icon next to **Toolchains** in the sidebar.
- **PowerShell blocks `npm` scripts on Windows**: Run `npm.cmd install` / `npm.cmd run dev` instead of `npm`.
- **Port already in use**: Set a different port via `PORT=5050 npm run dev:server` (and match `API_URL=http://localhost:5050` for the client).

---

## 📄 License

Distributed under the **MIT License**.

Built by [@Shauryatiwari07](https://github.com/Shauryatiwari07).
