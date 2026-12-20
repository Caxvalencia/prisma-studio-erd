<div align="center">
  <img src="https://raw.githubusercontent.com/Caxvalencia/prisma-studio-erd/main/docs/logo.png" alt="Prisma Studio ERD Logo" width="220" />
  <h1>Prisma Studio ERD</h1>
  <p><b>Explore your data and generate filterable ERD diagrams for PostgreSQL and Prisma 7, without installing anything in your project.</b></p>

  <p>
    <a href="https://www.npmjs.com/package/prisma-studio-erd"><img src="https://img.shields.io/npm/v/prisma-studio-erd?style=flat-square&logo=npm&color=CB3837" alt="npm version" /></a>
    <a href="https://www.npmjs.com/package/prisma-studio-erd"><img src="https://img.shields.io/npm/dm/prisma-studio-erd?style=flat-square&color=blue" alt="npm downloads" /></a>
    <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-v20%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js" /></a>
    <a href="https://www.prisma.io/"><img src="https://img.shields.io/badge/Prisma-v7-2D3748?style=flat-square&logo=prisma" alt="Prisma 7" /></a>
    <a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-Supported-316192?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" /></a>
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-v19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" /></a>
    <a href="https://hono.dev/"><img src="https://img.shields.io/badge/Hono-BFF-E36002?style=flat-square&logo=hono&logoColor=white" alt="Hono" /></a>
    <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-black?style=flat-square" alt="License MIT" /></a>
  </p>

  <p>
    <a href="./README.md">Español</a> · <b>English</b>
  </p>

  <p>
    <a href="#quick-start-zero-install">Quick Start</a> ·
    <a href="#features">Features</a> ·
    <a href="#cli-reference">CLI</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#local-development">Development</a> ·
    <a href="#faq">FAQ</a> ·
    <a href="./CHANGELOG.md">Changelog</a>
  </p>
</div>

---

## Why Prisma Studio ERD?

In medium or large projects, viewing the entire `schema.prisma` at once quickly turns into an unreadable diagram. **Prisma Studio ERD** extends **Prisma Studio** (`@prisma/studio-core`) with an interactive **Entity-Relationship Diagram (ERD)** view designed to work **by modules**: select only the tables you need, expand related tables in one click, arrange their layout, and save multiple views in your browser.

- **Zero setup in your repo**: run it with `pnpm dlx` or `npx`.
- **All in one place**: switch between **Data (Studio)** and **ERD Diagrams** without restarting the server.
- **Prisma 7 ready**: reads schemas without `url` in the `datasource` block.

---

## Quick Start (Zero Install)

You don't need to add `prisma-studio-erd` to your `package.json`. Run it directly from the root of any Prisma project:

```bash
# With pnpm (recommended)
pnpm dlx prisma-studio-erd@latest

# With npm
npx prisma-studio-erd@latest
```

### With explicit flags (monorepos or `package.json` scripts)

```bash
# pnpm
pnpm dlx prisma-studio-erd@latest \
  --schema ./prisma/schema.prisma \
  --port 5555 \
  --url "postgresql://user:pass@localhost:5432/mydb"

# npx
npx prisma-studio-erd@latest \
  --schema ./prisma/schema.prisma \
  --port 5555 \
  --url "postgresql://user:pass@localhost:5432/mydb"
```

> **Tip:** If `DATABASE_URL` is already set in the `.env` file of your current directory, you can omit `--url`.
>
> **Using `pnpm` with `minimum-release-age`?** If a new version was just published, you can force it with:
>
> ```bash
> pnpm --config.minimum-release-age=0 dlx prisma-studio-erd@latest
> ```

---

## Features

| Area                  | What's included                                                                                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Data (Studio)**     | Full Prisma Studio (`@prisma/studio-core`) to browse, filter, and edit PostgreSQL records in the same app.                                                        |
| **ERD Diagrams**      | Sidebar table picker, search by table or column, **`+1 hop`** button (expand FK neighbors), _Keys only_ (`PK`/`FK`/`UQ`) mode, and Dagre auto-layout (`LR`/`TB`). |
| **View management**   | Multiple named saved diagrams, **inline renaming**, **auto-save** for the active diagram, delete confirmation dialog, and **Undo** action.                        |
| **Local persistence** | Persists active tab, selected tables, layout direction, _Keys only_, and the **exact (`x`/`y`) position** of every table in `localStorage`.                       |
| **Prisma 7 support**  | `1:1`, `1:N`, implicit `N:M`, and self-relations parsed via `@prisma/get-dmmf` without requiring `url` inside the `datasource` block.                             |
| **Export / IO**       | Export the current subgraph to **Mermaid** (`.mmd`, copy or download) and vector **SVG**. Import and export all saved views as **JSON**.                          |

---

## CLI Reference

### Options

| Option             | Description                           | Default                    |
| ------------------ | ------------------------------------- | -------------------------- |
| `--schema <path>`  | Path to your `schema.prisma` file     | `./prisma/schema.prisma`   |
| `--url <postgres>` | PostgreSQL connection string          | `process.env.DATABASE_URL` |
| `--port <number>`  | Local server port                     | `5556`                     |
| `--no-open`        | Do not open the browser automatically | `false`                    |
| `-h, --help`       | Display CLI help                      | —                          |

### Environment variables

| Variable             | Description                       | Default                  |
| -------------------- | --------------------------------- | ------------------------ |
| `DATABASE_URL`       | PostgreSQL connection string      | —                        |
| `PRISMA_SCHEMA_PATH` | Path to your `schema.prisma` file | `./prisma/schema.prisma` |
| `PORT`               | Local server port                 | `5556`                   |
| `NO_COLOR`           | Disable ANSI terminal colors      | —                        |

---

## Architecture

```mermaid
flowchart LR
  subgraph Inputs["Inputs"]
    Schema["schema.prisma"]
    DB[("PostgreSQL<br/>DATABASE_URL")]
  end

  subgraph Backend["CLI & Server (Hono)"]
    CLI["CLI<br/>src/cli.ts"]
    Parser["Schema Parser<br/>@prisma/get-dmmf"]
    Hono["Hono Server<br/>/studio & /api/erd"]
  end

  subgraph Frontend["Frontend (React 19 + Vite)"]
    Studio["Data<br/>Prisma Studio UI"]
    ERD["ERD Diagrams<br/>React Flow + Dagre"]
  end

  Schema --> CLI
  DB --> CLI
  CLI --> Hono
  Schema --> Parser
  Parser --> Hono
  Hono -->|"/studio (BFF)"| Studio
  Hono -->|"/api/erd (JSON)"| ERD
```

- **CLI (`src/cli.ts`)**: parses arguments, loads `.env`, and starts the local server.
- **Backend (`src/server/`)**: Hono server hosting the Prisma Studio BFF (`/studio`) and the schema parser (`/api/erd`).
- **Frontend (`src/web/`)**: React 19 UI with **Data (Studio)** and **ERD Diagrams** tabs (`@xyflow/react` + `@dagrejs/dagre`).

---

## Local Development

### Prerequisites

- **Node.js** `>= 20.0.0`
- **pnpm** `v10+`
- A reachable **PostgreSQL** instance

### Setup

```bash
pnpm install
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL
```

### Development mode (hot-reload)

```bash
pnpm dev
```

- **Vite frontend**: `http://localhost:5173`
- **Hono backend** (`/studio` and `/api/erd`): `http://localhost:5556`

### Scripts, Quality & Release

| Script              | Description                                                                |
| ------------------- | -------------------------------------------------------------------------- |
| `pnpm dev`          | Start backend and frontend in dev mode with hot-reload                     |
| `pnpm validate`     | Run `typecheck`, `lint`, and `format:check`                                |
| `pnpm build`        | Run `prebuild` (`validate`) and build server (`tsc`) and frontend (`vite`) |
| `pnpm start`        | Run the compiled CLI from `dist/server/cli.js`                             |
| `pnpm typecheck`    | Type-check server and frontend without emitting files                      |
| `pnpm lint`         | Run ESLint (including import sorting)                                      |
| `pnpm lint:fix`     | Auto-fix ESLint issues and sort imports                                    |
| `pnpm format`       | Format the project with Prettier                                           |
| `pnpm format:check` | Check that all files match Prettier formatting                             |
| `pnpm changelog`    | Generate/update `CHANGELOG.md` from commits (Conventional Commits)         |

#### Publishing a new version

The [Makefile](./Makefile) automates validation, version bump, `CHANGELOG.md`, Git commit/tag, and npm publishing:

```bash
make dry-run        # Validate, build, and preview the tarball (npm pack --dry-run)
make publish        # Publish a patch release (0.1.2 -> 0.1.3)
make publish-minor  # Publish a minor release
make publish-major  # Publish a major release
```

> The repo includes `.vscode/` settings to automatically format with **Prettier** and sort imports with **ESLint** (`simple-import-sort`) on save.

---

## FAQ

<details>
<summary><b>Where are my saved diagrams and node positions stored?</b></summary>

Everything is stored in your browser's `localStorage` (scoped to `http://localhost:<port>`). You can back up or share your views anytime using the **Export / Import `.json`** buttons inside _My diagrams_.
</details>

<details>
<summary><b>`pnpm dlx prisma-studio-erd@latest` runs an older version</b></summary>

Check your `minimum-release-age` setting in pnpm or run:

```bash
pnpm --config.minimum-release-age=0 dlx prisma-studio-erd@latest
```

On startup, the CLI always prints the exact running version in its banner (`◆ Prisma Studio ERD vX.Y.Z`).
</details>

<details>
<summary><b>Are databases other than PostgreSQL supported?</b></summary>

Currently **PostgreSQL** only (Prisma 7). ERD diagrams are parsed from `schema.prisma`, while the _Data (Studio)_ tab uses the PostgreSQL adapter.
</details>

---

## Contributing & License

Contributions, issues, and suggestions are welcome via [GitHub Issues](https://github.com/Caxvalencia/prisma-studio-erd/issues). Please follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `chore:`) so `CHANGELOG.md` is generated accurately.

- **Changelog**: [CHANGELOG.md](./CHANGELOG.md)
- **Author**: **Cristian Salazar** — [caxvalencia@gmail.com](mailto:caxvalencia@gmail.com)
- **License**: [MIT](./LICENSE)
