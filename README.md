# prisma-studio-erd

Wrapper de **Prisma Studio** (`@prisma/studio-core`) para **PostgreSQL** y **Prisma 7** que añade una pestaña interactiva de **Diagramas ERD por selección de tablas**.

## Características

- **Prisma Studio completo**: explora y edita datos de PostgreSQL sin salir de la misma app.
- **Diagramas ERD filtrables**: elige exactamente qué tablas incluir en cada diagrama.
- **Expansión `+1 salto`**: agrega automáticamente todas las tablas conectadas por llave foránea (entrantes y salientes).
- **Diagramas guardados**: guarda múltiples vistas con nombre (ej. _Módulo Pagos_, _Auth y Roles_) en tu navegador.
- **Auto-layout (Dagre)**: alterna entre vista horizontal (`LR`) y vertical (`TB`), o muestra solo columnas clave (`PK`/`FK`/`UQ`).
- **Soporte Prisma 7**: lee un `schema.prisma` sin `url` en el `datasource` (conexión tomada de `DATABASE_URL` o `--url`), incluyendo relaciones `1:1`, `1:N`, `N:M` implícitas y auto-relaciones.
- **Exportación a Mermaid**: copia o descarga cualquier subgrafo como archivo `.mmd`.

---

## Requisitos

- **Node.js** `>= 20.0.0`
- **pnpm**
- Instancia de **PostgreSQL** accesible

---

## Instalación y desarrollo local

```bash
pnpm install
cp .env.example .env
# Edita .env con tu DATABASE_URL de PostgreSQL
```

### Variables de entorno (`.env`)

| Variable             | Descripción                     | Valor por defecto        |
| -------------------- | ------------------------------- | ------------------------ |
| `DATABASE_URL`       | Cadena de conexión a PostgreSQL | —                        |
| `PRISMA_SCHEMA_PATH` | Ruta al archivo `schema.prisma` | `./prisma/schema.prisma` |
| `PORT`               | Puerto local del servidor       | `5556`                   |

### Modo desarrollo (hot-reload)

```bash
pnpm dev
```

- Frontend Vite: `http://localhost:5173`
- Backend Hono (`/studio` y `/api/erd`): `http://localhost:5556`

### Compilar y ejecutar como CLI

```bash
pnpm build
pnpm start -- --schema ./prisma/schema.prisma --port 5556
```

### Scripts disponibles

| Script              | Descripción                                                     |
| ------------------- | --------------------------------------------------------------- |
| `pnpm dev`          | Inicia backend y frontend en modo desarrollo con hot-reload     |
| `pnpm build`        | Compila el servidor (`tsc`) y el frontend (`vite build`)        |
| `pnpm start`        | Ejecuta el CLI compilado desde `dist/server/cli.js`             |
| `pnpm typecheck`    | Verifica tipos en servidor y frontend sin emitir archivos       |
| `pnpm lint`         | Ejecuta ESLint (incluye ordenamiento de imports)                |
| `pnpm lint:fix`     | Corrige automáticamente problemas de ESLint y ordena imports    |
| `pnpm format`       | Formatea el proyecto con Prettier                               |
| `pnpm format:check` | Verifica que todos los archivos cumplan con el formato Prettier |

> El proyecto incluye configuración en `.vscode/` para formatear con Prettier y ordenar imports con ESLint automáticamente al guardar.

---

## Uso en cualquier proyecto

```bash
pnpm dlx prisma-studio-erd
```

Opciones disponibles:

| Opción             | Descripción                              | Valor por defecto          |
| ------------------ | ---------------------------------------- | -------------------------- |
| `--schema <ruta>`  | Ruta al archivo `schema.prisma`          | `./prisma/schema.prisma`   |
| `--url <postgres>` | Cadena de conexión a PostgreSQL          | `process.env.DATABASE_URL` |
| `--port <numero>`  | Puerto local del servidor                | `5556`                     |
| `--no-open`        | Evita abrir el navegador automáticamente | `false`                    |

---

## Autor

**Cristian Salazar** — [caxvalencia@gmail.com](mailto:caxvalencia@gmail.com)

## Licencia

[MIT](./LICENSE)
