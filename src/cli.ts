#!/usr/bin/env node
import 'dotenv/config';

import { exec } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { startServer } from './server/index.js';

interface CliArgs {
  schemaPath: string;
  databaseUrl: string;
  port: number;
  openBrowser: boolean;
}

function printHelp() {
  console.log(`
Uso: prisma-studio-erd [opciones]

Opciones:
  --schema <ruta>   Ruta al archivo schema.prisma (por defecto: ./prisma/schema.prisma)
  --url <postgres>  URL de conexión a PostgreSQL (por defecto: env DATABASE_URL)
  --port <numero>   Puerto del servidor local (por defecto: 5556)
  --no-open         No abrir el navegador automáticamente
  -h, --help        Muestra esta ayuda
`);
}

function parseArgs(argv: string[]): CliArgs {
  let schemaPath = process.env.PRISMA_SCHEMA_PATH || './prisma/schema.prisma';
  let databaseUrl = process.env.DATABASE_URL || '';
  let port = Number(process.env.PORT || 5556);
  let openBrowser = true;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      printHelp();
      process.exit(0);
    } else if (arg === '--schema' && argv[i + 1]) {
      schemaPath = argv[++i];
    } else if (arg === '--url' && argv[i + 1]) {
      databaseUrl = argv[++i];
    } else if (arg === '--port' && argv[i + 1]) {
      port = Number(argv[++i]);
    } else if (arg === '--no-open') {
      openBrowser = false;
    }
  }

  return {
    schemaPath: resolve(process.cwd(), schemaPath),
    databaseUrl,
    port: Number.isNaN(port) ? 5556 : port,
    openBrowser,
  };
}

function openUrl(url: string) {
  const cmd =
    process.platform === 'darwin'
      ? `open "${url}"`
      : process.platform === 'win32'
        ? `start "" "${url}"`
        : `xdg-open "${url}"`;
  exec(cmd, () => {
    // Ignorar errores si no hay entorno gráfico disponible
  });
}

const args = parseArgs(process.argv.slice(2));

if (!existsSync(args.schemaPath)) {
  console.error(`Error: No se encontró el archivo de esquema en: ${args.schemaPath}`);
  console.error('Usa --schema <ruta> o define PRISMA_SCHEMA_PATH en tu .env');
  process.exit(1);
}

if (!args.databaseUrl) {
  console.error('Error: Falta la variable de entorno DATABASE_URL (o pasa --url <postgres-url>).');
  console.error('Ejemplo: DATABASE_URL="postgresql://user:pass@localhost:5432/mydb"');
  process.exit(1);
}

startServer({
  port: args.port,
  schemaPath: args.schemaPath,
  databaseUrl: args.databaseUrl,
});

if (args.openBrowser) {
  openUrl(`http://localhost:${args.port}`);
}
