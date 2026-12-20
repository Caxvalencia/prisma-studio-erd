import type {
  DiagramAnnotation,
  DiagramViewport,
  NodePosition,
  SavedDiagram,
} from '../../../shared/erd-types';

export const DIAGRAMS_FILE_FORMAT = 'prisma-studio-erd/diagrams';
export const DIAGRAMS_FILE_VERSION = 1;

export interface DiagramsFile {
  format: typeof DIAGRAMS_FILE_FORMAT;
  version: number;
  exportedAt: string;
  diagrams: SavedDiagram[];
}

export interface ImportResult {
  diagrams: SavedDiagram[];
  /** Diagramas descartados por no ser válidos o no tener ninguna tabla existente en el esquema actual. */
  skipped: number;
  /** Tablas referenciadas en el archivo que no existen en el esquema actual. */
  missingTables: number;
}

export function serializeDiagrams(diagrams: SavedDiagram[]): string {
  const file: DiagramsFile = {
    format: DIAGRAMS_FILE_FORMAT,
    version: DIAGRAMS_FILE_VERSION,
    exportedAt: new Date().toISOString(),
    diagrams,
  };

  return JSON.stringify(file, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractRawDiagrams(parsed: unknown): unknown[] {
  if (Array.isArray(parsed)) {
    return parsed;
  }

  if (isRecord(parsed)) {
    if (Array.isArray(parsed.diagrams)) {
      return parsed.diagrams;
    }

    if (typeof parsed.name === 'string' && Array.isArray(parsed.tables)) {
      return [parsed];
    }
  }

  throw new Error('El archivo no tiene el formato de diagramas de Prisma Studio ERD.');
}

function uniqueName(name: string, usedNames: Set<string>): string {
  if (!usedNames.has(name)) {
    return name;
  }

  let candidate = `${name} (importado)`;
  let counter = 2;

  while (usedNames.has(candidate)) {
    candidate = `${name} (importado ${counter++})`;
  }

  return candidate;
}

function sanitizePositions(
  rawPositions: unknown,
  validTableIds: Set<string>,
): Record<string, NodePosition> | undefined {
  if (!isRecord(rawPositions)) return undefined;

  const positions: Record<string, NodePosition> = {};
  let hasEntries = false;

  for (const [id, pos] of Object.entries(rawPositions)) {
    if (!validTableIds.has(id) || !isRecord(pos)) continue;
    if (typeof pos.x !== 'number' || !Number.isFinite(pos.x)) continue;
    if (typeof pos.y !== 'number' || !Number.isFinite(pos.y)) continue;

    positions[id] = { x: pos.x, y: pos.y };
    hasEntries = true;
  }

  return hasEntries ? positions : undefined;
}

function sanitizeViewport(rawViewport: unknown): DiagramViewport | undefined {
  if (!isRecord(rawViewport)) return undefined;
  const { x, y, zoom } = rawViewport;

  if (
    typeof x !== 'number' ||
    !Number.isFinite(x) ||
    typeof y !== 'number' ||
    !Number.isFinite(y) ||
    typeof zoom !== 'number' ||
    !Number.isFinite(zoom) ||
    zoom <= 0
  ) {
    return undefined;
  }

  return { x, y, zoom };
}

function sanitizeAnnotations(rawAnnotations: unknown): DiagramAnnotation[] | undefined {
  if (!Array.isArray(rawAnnotations)) return undefined;

  const result: DiagramAnnotation[] = [];

  for (const item of rawAnnotations) {
    if (!isRecord(item)) continue;
    if (item.kind !== 'group' && item.kind !== 'note') continue;
    if (typeof item.text !== 'string') continue;

    const { x, y, width, height } = item;

    if (
      typeof x !== 'number' ||
      !Number.isFinite(x) ||
      typeof y !== 'number' ||
      !Number.isFinite(y) ||
      typeof width !== 'number' ||
      !Number.isFinite(width) ||
      width <= 0 ||
      typeof height !== 'number' ||
      !Number.isFinite(height) ||
      height <= 0
    ) {
      continue;
    }

    result.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id : crypto.randomUUID(),
      kind: item.kind,
      text: item.text,
      x,
      y,
      width,
      height,
      ...(typeof item.color === 'string' ? { color: item.color } : {}),
    });
  }

  return result.length > 0 ? result : undefined;
}

export function parseDiagramsFile(
  text: string,
  validTableIds: Set<string>,
  existingNames: string[],
): ImportResult {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }

  const rawDiagrams = extractRawDiagrams(parsed);
  const usedNames = new Set(existingNames);
  const diagrams: SavedDiagram[] = [];
  let skipped = 0;
  let missingTables = 0;

  for (const raw of rawDiagrams) {
    if (!isRecord(raw) || typeof raw.name !== 'string' || !Array.isArray(raw.tables)) {
      skipped++;

      continue;
    }

    const name = raw.name.trim();
    const requestedTables = raw.tables.filter((t): t is string => typeof t === 'string');
    const tables = [...new Set(requestedTables.filter((t) => validTableIds.has(t)))];
    missingTables += new Set(requestedTables).size - tables.length;

    if (!name || tables.length === 0) {
      skipped++;

      continue;
    }

    const finalName = uniqueName(name, usedNames);
    usedNames.add(finalName);

    const positions = sanitizePositions(raw.positions, new Set(tables));
    const viewport = sanitizeViewport(raw.viewport);
    const annotations = sanitizeAnnotations(raw.annotations);

    diagrams.push({
      id: crypto.randomUUID(),
      name: finalName,
      tables,
      direction: raw.direction === 'TB' ? 'TB' : 'LR',
      keysOnly: raw.keysOnly === true,
      ...(positions ? { positions } : {}),
      ...(viewport ? { viewport } : {}),
      ...(annotations ? { annotations } : {}),
      updatedAt: new Date().toISOString(),
    });
  }

  return { diagrams, skipped, missingTables };
}
