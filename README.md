<div align="center">
  <img src="https://raw.githubusercontent.com/Caxvalencia/prisma-studio-erd/main/docs/logo.png" alt="Prisma Studio ERD Logo" width="220" />
  <h1>Prisma Studio ERD</h1>
  <p><b>Explora tus datos y genera diagramas ERD filtrables para PostgreSQL y Prisma 7, sin instalar nada en tu proyecto.</b></p>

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
    <b>Español</b> · <a href="./README.en.md">English</a>
  </p>

  <p>
    <a href="#inicio-rápido-sin-instalar">Inicio Rápido</a> ·
    <a href="#características">Características</a> ·
    <a href="#referencia-del-cli">CLI</a> ·
    <a href="#arquitectura">Arquitectura</a> ·
    <a href="#desarrollo-local">Desarrollo</a> ·
    <a href="#preguntas-frecuentes">FAQ</a> ·
    <a href="./CHANGELOG.md">Changelog</a>
  </p>
</div>

---

## ¿Por qué Prisma Studio ERD?

En proyectos medianos o grandes, visualizar todo el `schema.prisma` de golpe vuelve ilegible el diagrama. **Prisma Studio ERD** extiende **Prisma Studio** (`@prisma/studio-core`) con una vista interactiva de **Diagramas Entidad-Relación (ERD)** pensada para trabajar **por módulos**: selecciona solo las tablas que necesitas, expándelas con un clic, organiza su disposición y guarda múltiples vistas en tu navegador.

- **Cero configuración en tu repo**: corre con `pnpm dlx` o `npx`.
- **Todo en un solo lugar**: cambia entre **Datos (Studio)** y **Diagramas ERD** sin reiniciar el servidor.
- **Compatible con Prisma 7**: lee esquemas sin `url` en el bloque `datasource`.

---

## Inicio Rápido (sin instalar)

No necesitas agregar `prisma-studio-erd` a tu `package.json`. Ejecútalo directamente desde la raíz de cualquier proyecto Prisma:

```bash
# Con pnpm (recomendado)
pnpm dlx prisma-studio-erd@latest

# Con npm
npx prisma-studio-erd@latest
```

### Con flags explícitos (monorepos o scripts en `package.json`)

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

> **Tip:** Si `DATABASE_URL` ya está definida en el `.env` de la carpeta actual, no necesitas pasar `--url`.
>
> **¿Usas `pnpm` con `minimum-release-age`?** Si acabamos de publicar una versión nueva, puedes forzarla con:
>
> ```bash
> pnpm --config.minimum-release-age=0 dlx prisma-studio-erd@latest
> ```

---

## Características

| Área                   | Qué incluye                                                                                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Datos (Studio)**     | Prisma Studio completo (`@prisma/studio-core`) para explorar, filtrar y editar registros de PostgreSQL en la misma app.                                                |
| **Diagramas ERD**      | Selector lateral de tablas, búsqueda por tabla o columna, botón **`+1 salto`** (vecinas por FK), vista _Solo claves_ (`PK`/`FK`/`UQ`) y auto-layout Dagre (`LR`/`TB`). |
| **Gestión de vistas**  | Múltiples diagramas guardados con nombre, **renombrado en línea**, **auto-guardado** del diagrama activo, confirmación al eliminar y botón **Deshacer**.               |
| **Persistencia local** | Conserva en `localStorage` la pestaña activa, las tablas seleccionadas, la orientación, _Solo claves_ y la **posición exacta (`x`/`y`)** de cada tabla.                |
| **Soporte Prisma 7**   | Relaciones `1:1`, `1:N`, `N:M` implícitas y auto-relaciones leídas vía `@prisma/get-dmmf` sin requerir `url` en el bloque `datasource`.                                |
| **Exportación / IO**   | Exporta el subgrafo actual a **Mermaid** (`.mmd`, copiar o descargar) y **SVG** vectorial. Importa y exporta todas tus vistas guardadas en **JSON**.                   |

---

## Referencia del CLI

### Opciones

| Opción             | Descripción                              | Valor por defecto          |
| ------------------ | ---------------------------------------- | -------------------------- |
| `--schema <ruta>`  | Ruta al archivo `schema.prisma`          | `./prisma/schema.prisma`   |
| `--url <postgres>` | Cadena de conexión a PostgreSQL          | `process.env.DATABASE_URL` |
| `--port <numero>`  | Puerto local del servidor                | `5556`                     |
| `--no-open`        | Evita abrir el navegador automáticamente | `false`                    |
| `-h, --help`       | Muestra la ayuda del CLI                 | —                          |

### Variables de entorno

| Variable             | Descripción                     | Valor por defecto        |
| -------------------- | ------------------------------- | ------------------------ |
| `DATABASE_URL`       | Cadena de conexión a PostgreSQL | —                        |
| `PRISMA_SCHEMA_PATH` | Ruta al archivo `schema.prisma` | `./prisma/schema.prisma` |
| `PORT`               | Puerto local del servidor       | `5556`                   |
| `NO_COLOR`           | Desactiva los colores ANSI      | —                        |

---

## Arquitectura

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

- **CLI (`src/cli.ts`)**: parsea argumentos, carga `.env` y levanta el servidor local.
- **Backend (`src/server/`)**: servidor Hono con el BFF de Prisma Studio (`/studio`) y el parser del esquema (`/api/erd`).
- **Frontend (`src/web/`)**: interfaz React 19 con pestañas **Datos (Studio)** y **Diagramas ERD** (`@xyflow/react` + `@dagrejs/dagre`).

---

## Desarrollo Local

### Prerrequisitos

- **Node.js** `>= 20.0.0`
- **pnpm** `v10+`
- Instancia de **PostgreSQL** accesible

### Configuración

```bash
pnpm install
cp .env.example .env
# Edita .env con tu DATABASE_URL de PostgreSQL
```

### Modo desarrollo (hot-reload)

```bash
pnpm dev
```

- **Frontend Vite**: `http://localhost:5173`
- **Backend Hono** (`/studio` y `/api/erd`): `http://localhost:5556`

### Scripts, Calidad y Release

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

#### Publicar una nueva versión

El [Makefile](./Makefile) automatiza validación, bump de versión, `CHANGELOG.md`, commit/tag en Git y publicación en npm:

```bash
make dry-run        # Valida, compila y previsualiza el tarball (npm pack --dry-run)
make publish        # Publica versión patch (0.1.2 -> 0.1.3)
make publish-minor  # Publica versión minor
make publish-major  # Publica versión major
```

> El proyecto incluye configuración en `.vscode/` para formatear con **Prettier** y ordenar imports con **ESLint** (`simple-import-sort`) automáticamente al guardar.

---

## Preguntas Frecuentes

<details>
<summary><b>¿Dónde se guardan mis diagramas y posiciones?</b></summary>

Todo se almacena en el `localStorage` del navegador (por origen `http://localhost:<puerto>`). Puedes respaldar o compartir tus diagramas en cualquier momento usando los botones de **Exportar / Importar `.json`** en la sección _Mis diagramas_.
</details>

<details>
<summary><b>`pnpm dlx prisma-studio-erd@latest` ejecuta una versión vieja</b></summary>

Verifica tu configuración de `minimum-release-age` en pnpm o ejecuta:

```bash
pnpm --config.minimum-release-age=0 dlx prisma-studio-erd@latest
```

Al iniciar, la terminal siempre muestra la versión exacta en el banner (`◆ Prisma Studio ERD vX.Y.Z`).
</details>

<details>
<summary><b>¿Soporta otras bases de datos además de PostgreSQL?</b></summary>

Actualmente solo **PostgreSQL** (Prisma 7). Las vistas de diagrama ERD se construyen desde `schema.prisma`, mientras que la pestaña _Datos (Studio)_ usa el adaptador de PostgreSQL.
</details>

---

## Contribuir y Licencia

Las contribuciones, issues y sugerencias son bienvenidos en [GitHub Issues](https://github.com/Caxvalencia/prisma-studio-erd/issues). Por favor usa [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `chore:`) para que `CHANGELOG.md` se genere correctamente.

- **Changelog**: [CHANGELOG.md](./CHANGELOG.md)
- **Autor**: **Cristian Salazar** — [caxvalencia@gmail.com](mailto:caxvalencia@gmail.com)
- **Licencia**: [MIT](./LICENSE)
