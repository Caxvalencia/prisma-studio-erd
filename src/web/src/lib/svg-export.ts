import { type Edge, getSmoothStepPath, Position } from '@xyflow/react';

import type { ErdColumn } from '../../../shared/erd-types';
import {
  estimateNodeHeight,
  HEADER_HEIGHT,
  NODE_WIDTH,
  ROW_HEIGHT,
  type TableFlowNode,
} from './dagre-layout';

const PADDING = 48;
const SELF_LOOP_EXTENT = 70;
const FONT_FAMILY =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO_FAMILY = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const BADGES = {
  pk: { label: 'PK', fill: '#fef3c7', text: '#b45309' },
  fk: { label: 'FK', fill: '#dbeafe', text: '#1d4ed8' },
  uq: { label: 'UQ', fill: '#ede9fe', text: '#6d28d9' },
} as const;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function columnTypeLabel(col: ErdColumn): string {
  return `${col.type}${col.isList ? '[]' : ''}${col.isRequired ? '' : '?'}`;
}

function anchorPoint(node: TableFlowNode, height: number, position: Position) {
  const { x, y } = node.position;
  switch (position) {
    case Position.Left:
      return { x, y: y + height / 2 };
    case Position.Right:
      return { x: x + NODE_WIDTH, y: y + height / 2 };
    case Position.Top:
      return { x: x + NODE_WIDTH / 2, y };
    default:
      return { x: x + NODE_WIDTH / 2, y: y + height };
  }
}

function renderNode(node: TableFlowNode): string {
  const { model, keysOnly } = node.data;
  const { x, y } = node.position;
  const height = estimateNodeHeight(model, keysOnly);
  const r = 8;

  const columns = keysOnly
    ? model.columns.filter((c) => c.isId || c.isFk || c.isUnique)
    : model.columns;

  const parts: string[] = [];

  parts.push(
    `<rect x="${x}" y="${y}" width="${NODE_WIDTH}" height="${height}" rx="${r}" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>`,
  );
  parts.push(
    `<path d="M ${x} ${y + HEADER_HEIGHT} V ${y + r} Q ${x} ${y} ${x + r} ${y} H ${x + NODE_WIDTH - r} Q ${x + NODE_WIDTH} ${y} ${x + NODE_WIDTH} ${y + r} V ${y + HEADER_HEIGHT} Z" fill="#0f172a"/>`,
  );
  parts.push(
    `<text x="${x + 14}" y="${y + HEADER_HEIGHT / 2 + 5}" font-size="14" font-weight="700" fill="#ffffff">${escapeXml(truncate(model.name, 26))}</text>`,
  );
  parts.push(
    `<text x="${x + NODE_WIDTH - 14}" y="${y + HEADER_HEIGHT / 2 + 4}" font-size="11" fill="#94a3b8" text-anchor="end">${model.columns.length}</text>`,
  );

  if (columns.length === 0) {
    parts.push(
      `<text x="${x + 14}" y="${y + HEADER_HEIGHT + 18}" font-size="12" font-style="italic" fill="#94a3b8">Sin columnas clave</text>`,
    );
  }

  columns.forEach((col, i) => {
    const rowTop = y + HEADER_HEIGHT + i * ROW_HEIGHT;
    const baseline = rowTop + 18;

    if (i > 0) {
      parts.push(
        `<line x1="${x}" y1="${rowTop}" x2="${x + NODE_WIDTH}" y2="${rowTop}" stroke="#f1f5f9" stroke-width="1"/>`,
      );
    }

    const badge = col.isId ? BADGES.pk : col.isFk ? BADGES.fk : col.isUnique ? BADGES.uq : null;
    if (badge) {
      parts.push(
        `<rect x="${x + 10}" y="${rowTop + 6}" width="28" height="16" rx="4" fill="${badge.fill}"/>`,
        `<text x="${x + 24}" y="${rowTop + 17.5}" font-size="9" font-weight="700" fill="${badge.text}" text-anchor="middle">${badge.label}</text>`,
      );
    }

    parts.push(
      `<text x="${x + 46}" y="${baseline}" font-size="12.5" font-weight="${col.isId ? 600 : 400}" fill="#0f172a">${escapeXml(truncate(col.name, 22))}</text>`,
      `<text x="${x + NODE_WIDTH - 12}" y="${baseline}" font-size="11" font-family="${MONO_FAMILY}" fill="#64748b" text-anchor="end">${escapeXml(truncate(columnTypeLabel(col), 16))}</text>`,
    );
  });

  return `<g data-table="${escapeXml(model.name)}">${parts.join('')}</g>`;
}

function renderEdge(edge: Edge, nodesById: Map<string, TableFlowNode>): string {
  const source = nodesById.get(edge.source);
  const target = nodesById.get(edge.target);

  if (!source || !target) {
    return '';
  }

  const stroke = typeof edge.style?.stroke === 'string' ? edge.style.stroke : '#64748b';
  const dashed = edge.animated ? ' stroke-dasharray="6 4"' : '';
  const markerId = stroke === '#8b5cf6' ? 'arrow-accent' : 'arrow-default';
  const label = typeof edge.label === 'string' ? edge.label : '';

  let path: string;
  let labelX: number;
  let labelY: number;

  if (edge.source === edge.target) {
    const height = estimateNodeHeight(source.data.model, source.data.keysOnly);
    const x = source.position.x + NODE_WIDTH;
    const cy = source.position.y + height / 2;

    path = `M ${x} ${cy - 12} C ${x + 60} ${cy - 44}, ${x + 60} ${cy + 44}, ${x} ${cy + 12}`;
    labelX = x + 52;
    labelY = cy;
  } else {
    const sourcePosition = source.sourcePosition ?? Position.Right;
    const targetPosition = target.targetPosition ?? Position.Left;

    const from = anchorPoint(
      source,
      estimateNodeHeight(source.data.model, source.data.keysOnly),
      sourcePosition,
    );

    const to = anchorPoint(
      target,
      estimateNodeHeight(target.data.model, target.data.keysOnly),
      targetPosition,
    );

    [path, labelX, labelY] = getSmoothStepPath({
      sourceX: from.x,
      sourceY: from.y,
      sourcePosition,
      targetX: to.x,
      targetY: to.y,
      targetPosition,
    });
  }

  const parts = [
    `<path d="${path}" fill="none" stroke="${stroke}" stroke-width="1.75"${dashed} marker-end="url(#${markerId})"/>`,
  ];

  if (label) {
    const width = label.length * 6.4 + 14;

    parts.push(
      `<rect x="${labelX - width / 2}" y="${labelY - 10}" width="${width}" height="20" rx="4" fill="#f8fafc" fill-opacity="0.95"/>`,
      `<text x="${labelX}" y="${labelY + 4}" font-size="11" font-weight="600" fill="#334155" text-anchor="middle">${escapeXml(label)}</text>`,
    );
  }

  return parts.join('');
}

/**
 * Genera un SVG vectorial standalone con las tablas y relaciones visibles
 * en el canvas, respetando las posiciones actuales de cada nodo.
 */
export function exportDiagramToSvg(nodes: TableFlowNode[], edges: Edge[]): string {
  if (nodes.length === 0) {
    return '';
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let hasSelfLoop = false;

  for (const node of nodes) {
    const height = estimateNodeHeight(node.data.model, node.data.keysOnly);
    minX = Math.min(minX, node.position.x);
    minY = Math.min(minY, node.position.y);
    maxX = Math.max(maxX, node.position.x + NODE_WIDTH);
    maxY = Math.max(maxY, node.position.y + height);
  }

  for (const edge of edges) {
    if (edge.source === edge.target) hasSelfLoop = true;
  }

  if (hasSelfLoop) {
    maxX += SELF_LOOP_EXTENT;
  }

  const width = Math.ceil(maxX - minX + PADDING * 2);
  const height = Math.ceil(maxY - minY + PADDING * 2);
  const nodesById = new Map(nodes.map((n) => [n.id, n]));

  const marker = (id: string, color: string) =>
    `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${color}"/></marker>`;

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT_FAMILY}">`,
    `<defs>${marker('arrow-default', '#64748b')}${marker('arrow-accent', '#8b5cf6')}</defs>`,
    `<rect width="100%" height="100%" fill="#f8fafc"/>`,
    `<g transform="translate(${PADDING - minX} ${PADDING - minY})">`,
    `<g class="edges">${edges.map((e) => renderEdge(e, nodesById)).join('')}</g>`,
    `<g class="tables">${nodes.map(renderNode).join('')}</g>`,
    `</g>`,
    `</svg>`,
  ].join('\n');
}
