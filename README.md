<div align="center">
  <img src="https://raw.githubusercontent.com/Caxvalencia/prisma-studio-erd/main/docs/logo.png" alt="Prisma Studio ERD Logo" width="220" />
  <h1>Prisma Studio ERD</h1>
  <p><b>Wrapper de Prisma Studio para PostgreSQL con Diagramas ERD Interactivos y Filtrables por Tablas</b></p>

  <p>
    <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-v20%2B-blue?style=flat-square&logo=node.js" alt="Node.js" /></a>
    <a href="https://pnpm.io/"><img src="https://img.shields.io/badge/pnpm-v10%2B-orange?style=flat-square&logo=pnpm" alt="pnpm" /></a>
    <a href="https://www.prisma.io/"><img src="https://img.shields.io/badge/Prisma-v7-2D3748?style=flat-square&logo=prisma" alt="Prisma 7" /></a>
    <a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-Supported-316192?style=flat-square&logo=postgresql" alt="PostgreSQL" /></a>
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-v19-61DAFB?style=flat-square&logo=react" alt="React 19" /></a>
    <a href="https://hono.dev/"><img src="https://img.shields.io/badge/Hono-BFF-E36002?style=flat-square&logo=hono" alt="Hono" /></a>
    <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript" alt="TypeScript" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-black?style=flat-square" alt="License MIT" /></a>
  </p>
</div>

---

**Prisma Studio ERD** es una herramienta CLI y web desarrollada en **Node.js (TypeScript) + Hono** con un **Frontend en React 19 + Vite + React Flow**, que extiende **Prisma Studio** (`@prisma/studio-core`) para **PostgreSQL y Prisma 7**, añadiendo una pestaña interactiva de **Diagramas Entidad-Relación (ERD)** filtrables por tablas.

Ideal para proyectos grandes donde visualizar todo el esquema completo resulta abrumador: selecciona únicamente las tablas de un módulo, expándelas con un clic y guarda múltiples vistas de diagrama.

---

## Características Principales

- **Prisma Studio Completo**: explora, filtra y edita datos de PostgreSQL sin salir de la misma aplicación.
- **Diagramas ERD Filtrables**: elige exactamente qué tablas incluir en cada diagrama desde el selector lateral.
- **Expansión `+1 salto`**: agrega automáticamente todas las tablas conectadas por llave foránea (entrantes y salientes).
- **Diagramas Guardados**: guarda múltiples vistas con nombre (ej. _Módulo Pagos_, _Auth y Roles_) directamente en tu navegador, con **renombrado en línea** y **auto-guardado** del diagrama activo.
- **Persistencia Total**: conserva la pestaña activa, las tablas seleccionadas, la orientación (`LR`/`TB`), el modo _Solo claves_ y la **disposición exacta (`x`/`y`) de cada tabla** al cambiar de diagrama o recargar el navegador.
- **Auto-layout (Dagre)**: alterna entre vista horizontal (`LR`) y vertical (`TB`), o muestra únicamente columnas clave (`PK` / `FK` / `UQ`).
- **Soporte Prisma 7**: lee un `schema.prisma` sin `url` en el bloque `datasource` (conexión tomada de `DATABASE_URL` o `--url`), soportando relaciones `1:1`, `1:N`, `N:M` implícitas y auto-relaciones.
- **Exportación a Mermaid**: copia o descarga cualquier subgrafo filtrado como archivo `.mmd`.
- **Exportación a SVG**: descarga el diagrama actual como imagen vectorial `.svg`.
- **Importar / Exportar diagramas guardados**: respalda o comparte todas tus vistas en un archivo `.json`; al importar se omiten tablas inexistentes en el esquema actual y se evitan nombres duplicados.
- **Confirmaciones y deshacer**: diálogo de confirmación al eliminar diagramas y opción _Deshacer_ en los avisos (eliminar / importar).

---

## Inicio Rápido (sin instalar)

No necesitas agregar `prisma-studio-erd` a tu `package.json`. Puedes ejecutarlo directamente en cualquier proyecto con **`pnpm dlx`** o **`npx`**:

### Con `pnpm dlx` (recomendado)

```bash
pnpm dlx prisma-studio-erd@latest
```

### Con `npx`

```bash
npx prisma-studio-erd@latest
```

### Con flags explícitos (útil en monorepos o scripts `package.json`)

```bash
# pnpm
pnpm dlx prisma-studio-erd@latest \
  --schema ./prisma/schema.prisma \
  --port 5555 \
  --url "postgresql://user:pass@localhost:5432/mydb"

# npm / npx
npx prisma-studio-erd@latest \
  --schema ./prisma/schema.prisma \
  --port 5555 \
  --url "postgresql://user:pass@localhost:5432/mydb"
```

> Si tu `DATABASE_URL` ya está definida en el `.env` de la carpeta actual, basta con ejecutar `pnpm dlx prisma-studio-erd@latest` o `npx prisma-studio-erd@latest`.
>
> **Nota para `pnpm`**: si tienes configurado `minimum-release-age` y acabamos de publicar una versión nueva, puedes forzarla con `pnpm --config.minimum-release-age=0 dlx prisma-studio-erd@latest`.

### Opciones disponibles del CLI

| Opción             | Descripción                              | Valor por defecto          |
| ------------------ | ---------------------------------------- | -------------------------- |
| `--schema <ruta>`  | Ruta al archivo `schema.prisma`          | `./prisma/schema.prisma`   |
| `--url <postgres>` | Cadena de conexión a PostgreSQL          | `process.env.DATABASE_URL` |
| `--port <numero>`  | Puerto local del servidor                | `5556`                     |
| `--no-open`        | Evita abrir el navegador automáticamente | `false`                    |
| `-h, --help`       | Muestra la ayuda del CLI                 | —                          |

---

## Arquitectura y Flujo

```mermaid
flowchart LR
  subgraph Inputs["Entradas"]
    Schema["schema.prisma"]
    DB[("PostgreSQL<br/>DATABASE_URL")]
  end

  subgraph Backend["CLI y Servidor (Hono)"]
    CLI["CLI<br/>src/cli.ts"]
    Parser["Schema Parser<br/>@prisma/get-dmmf"]
    Hono["Hono Server<br/>/studio y /api/erd"]
  end

  subgraph Frontend["Frontend (React 19 + Vite)"]
    Studio["Datos<br/>Prisma Studio UI"]
    ERD["Diagramas ERD<br/>React Flow + Dagre"]
  end

  Schema --> CLI
  DB --> CLI
  CLI --> Hono
  Schema --> Parser
  Parser --> Hono
  Hono -->|"/studio (BFF)"| Studio
  Hono -->|"/api/erd (JSON)"| ERD
```

- **CLI (`src/cli.ts`)**: parsea argumentos (`--schema`, `--url`, `--port`, `--no-open`), carga `.env` y levanta el servidor local.
- **Backend (`src/server/`)**: servidor Hono que expone el BFF de Prisma Studio en `/studio` y el parser del esquema (`@prisma/get-dmmf`) en `/api/erd`.
- **Frontend (`src/web/`)**: interfaz React 19 con pestañas para cambiar entre **Datos (Studio)** y **Diagramas ERD** con layout automático vía `@dagrejs/dagre`.

---

## Requisitos e Instalación Local

### 1. Prerrequisitos

- **Node.js** `>= 20.0.0`
- **pnpm** `v10+`
- Instancia de **PostgreSQL** accesible

### 2. Instalación y Variables de Entorno

```bash
# 1. Instalar dependencias
pnpm install

# 2. Copiar configuración de variables de entorno (.env)
cp .env.example .env
# (Edita .env con tu DATABASE_URL de PostgreSQL)
```

| Variable             | Descripción                     | Valor por defecto        |
| -------------------- | ------------------------------- | ------------------------ |
| `DATABASE_URL`       | Cadena de conexión a PostgreSQL | —                        |
| `PRISMA_SCHEMA_PATH` | Ruta al archivo `schema.prisma` | `./prisma/schema.prisma` |
| `PORT`               | Puerto local del servidor       | `5556`                   |

---

## Uso en Desarrollo y Producción

### Modo desarrollo (hot-reload)

Inicia simultáneamente el servidor Hono y el frontend Vite con **un único comando**:

```bash
pnpm dev
```

- **Frontend Vite**: `http://localhost:5173`
- **Backend Hono** (`/studio` y `/api/erd`): `http://localhost:5556`

### Compilar y ejecutar como CLI

```bash
# Compila el servidor (tsc) en dist/server/ y el frontend (vite) en dist/web/
pnpm build

# Ejecuta el CLI compilado apuntando a tu schema
pnpm start -- --schema ./prisma/schema.prisma --port 5556
```

---

## Scripts, Calidad y Release

| Script              | Descripción                                                                    |
| ------------------- | ------------------------------------------------------------------------------ |
| `pnpm dev`          | Inicia backend y frontend en modo desarrollo con hot-reload                    |
| `pnpm validate`     | Ejecuta `typecheck`, `lint` y `format:check`                                   |
| `pnpm build`        | Ejecuta `prebuild` (`validate`) y compila servidor (`tsc`) y frontend (`vite`) |
| `pnpm start`        | Ejecuta el CLI compilado desde `dist/server/cli.js`                            |
| `pnpm typecheck`    | Verifica tipos en servidor y frontend sin emitir archivos                      |
| `pnpm lint`         | Ejecuta ESLint (incluye ordenamiento de imports)                               |
| `pnpm lint:fix`     | Corrige automáticamente problemas de ESLint y ordena imports                   |
| `pnpm format`       | Formatea el proyecto con Prettier                                              |
| `pnpm format:check` | Verifica que todos los archivos cumplan con el formato Prettier                |
| `pnpm changelog`    | Genera/actualiza `CHANGELOG.md` desde los commits (Conventional Commits)       |

> Para publicar una nueva versión en npm con validaciones, bump automático, `CHANGELOG.md` y tag en Git: `make publish` (o `make publish-minor` / `make publish-major`).
>
> El proyecto incluye configuración en `.vscode/` para formatear con **Prettier** y ordenar imports con **ESLint** (`simple-import-sort`) automáticamente al guardar.

---

## Autor y Licencia

- **Autor**: **Cristian Salazar** — [caxvalencia@gmail.com](mailto:caxvalencia@gmail.com)
- **Licencia**: [MIT](./LICENSE)
