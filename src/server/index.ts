import { existsSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { serializeError } from '@prisma/studio-core/data/bff';
import { createPostgresJSExecutor } from '@prisma/studio-core/data/postgresjs';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import postgres from 'postgres';

import { parsePrismaSchema } from './schema-parser.js';

export interface ServerOptions {
  port: number;
  schemaPath: string;
  databaseUrl: string;
}

function readPackageVersion(): string {
  const currentDir = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(currentDir, '../../package.json'),
    resolve(currentDir, '../../../package.json'),
  ];

  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue;

    try {
      const pkg = JSON.parse(readFileSync(candidate, 'utf-8')) as { version?: string };
      if (typeof pkg.version === 'string' && pkg.version.trim()) {
        return pkg.version.trim();
      }
    } catch {
      // Continuar con la siguiente ruta candidata
    }
  }

  return '0.0.0';
}

function createColors() {
  const enabled = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
  const wrap = (code: string) => (text: string) => (enabled ? `\x1b[${code}m${text}\x1b[0m` : text);

  return {
    bold: wrap('1'),
    dim: wrap('2'),
    cyan: wrap('36'),
    brightCyan: wrap('1;36'),
    green: wrap('32'),
    magenta: wrap('35'),
    gray: wrap('90'),
    white: wrap('97'),
  };
}

function printStartupBanner(port: number, schemaPath: string) {
  const c = createColors();
  const version = readPackageVersion();
  const url = `http://localhost:${port}`;

  console.log('');
  console.log(`  ${c.magenta('◆')} ${c.brightCyan('Prisma Studio ERD')} ${c.green(`v${version}`)}`);
  console.log(`    ${c.dim('PostgreSQL · Diagramas ERD interactivos')}`);
  console.log('');
  console.log(`  ${c.green('➜')}  ${c.bold('Local:')}   ${c.cyan(url)}`);
  console.log(`  ${c.gray('➜')}  ${c.bold('Schema:')}  ${c.white(schemaPath)}`);
  console.log(`  ${c.gray('➜')}  ${c.dim('Presiona Ctrl+C para detener')}`);
  console.log('');
}

function sanitizePostgresUrl(rawUrl: string): string {
  const url = new URL(rawUrl);
  const prismaOnlyParams = [
    'schema',
    'connection_limit',
    'pool_timeout',
    'pgbouncer',
    'statement_cache_size',
    'socket_timeout',
  ];

  for (const param of prismaOnlyParams) {
    url.searchParams.delete(param);
  }

  return url.toString();
}

export function startServer(options: ServerOptions) {
  const app = new Hono();
  app.use('*', cors());

  const sql = postgres(sanitizePostgresUrl(options.databaseUrl));
  const executor = createPostgresJSExecutor(sql);

  // Healthcheck
  app.get('/api/health', (c) => {
    return c.json({
      ok: true,
      schemaPath: options.schemaPath,
    });
  });

  // Endpoint del grafo ERD (lee schema.prisma en vivo para reflejar cambios al recargar)
  app.get('/api/erd', async (c) => {
    try {
      const graph = await parsePrismaSchema(options.schemaPath);
      return c.json(graph);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return c.json({ error: message }, 500);
    }
  });

  // Endpoint BFF para @prisma/studio-core
  app.post('/studio', async (c) => {
    try {
      const body = await c.req.json();

      // Soporta el protocolo de procedimientos de @prisma/studio-core (query / sequence / transaction)
      if (body.procedure === 'transaction' && Array.isArray(body.queries)) {
        if (
          typeof (executor as unknown as { executeTransaction?: unknown }).executeTransaction ===
          'function'
        ) {
          const [error, results] = await (
            executor as unknown as {
              executeTransaction: (queries: unknown[]) => Promise<[unknown, unknown]>;
            }
          ).executeTransaction(body.queries);
          if (error) return c.json([serializeError(error)]);
          return c.json([null, results]);
        }
      }

      const query = body.query;
      if (!query) {
        return c.json([serializeError(new Error('Query is required'))], 400);
      }

      const [error, results] = await executor.execute(query);
      if (error) {
        return c.json([serializeError(error)]);
      }

      return c.json([null, results]);
    } catch (err) {
      return c.json([serializeError(err)], 400);
    }
  });

  // Servir frontend compilado en producción (dist/web)
  const currentDir = dirname(fileURLToPath(import.meta.url));
  const webDistDir = resolve(currentDir, '../../web');

  const mimeTypes: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.json': 'application/json',
    '.woff2': 'font/woff2',
  };

  if (existsSync(webDistDir)) {
    app.get('*', async (c) => {
      const reqPath = c.req.path === '/' ? '/index.html' : c.req.path;
      const safePath = resolve(webDistDir, `.${reqPath}`);
      const filePath =
        safePath.startsWith(webDistDir) && existsSync(safePath)
          ? safePath
          : join(webDistDir, 'index.html');

      const content = readFileSync(filePath, { encoding: 'utf-8' });
      const contentType = mimeTypes[extname(filePath)] || 'application/octet-stream';

      return c.body(content, 200, { 'Content-Type': contentType });
    });
  } else {
    console.warn(`Advertencia: No se encontró el frontend compilado en ${webDistDir}`);
  }

  if (existsSync(webDistDir)) {
    const relativeRoot = relative(process.cwd(), webDistDir) || '.';
    app.use('/*', serveStatic({ root: relativeRoot }));
    app.get('*', serveStatic({ root: relativeRoot, path: 'index.html' }));
  }

  const server = serve({ fetch: app.fetch, port: options.port }, () => {
    printStartupBanner(options.port, options.schemaPath);
  });

  const shutdown = async () => {
    await sql.end({ timeout: 2 });
    server.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return server;
}
