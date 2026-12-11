import type { ErdEdge, ErdGraph, ErdNode } from '../../../shared/erd-types';

export function filterSubgraph(
  graph: ErdGraph,
  selected: Set<string>,
): { nodes: ErdNode[]; edges: ErdEdge[] } {
  const nodes = graph.nodes.filter((n) => selected.has(n.id));
  const edges = graph.edges.filter((e) => selected.has(e.from) && selected.has(e.to));
  return { nodes, edges };
}

export function expandOneHop(allEdges: ErdEdge[], selected: Set<string>): Set<string> {
  const next = new Set(selected);
  for (const edge of allEdges) {
    if (selected.has(edge.from)) next.add(edge.to);
    if (selected.has(edge.to)) next.add(edge.from);
  }
  return next;
}

export function countRelationsForModel(allEdges: ErdEdge[], modelId: string): number {
  let count = 0;
  for (const edge of allEdges) {
    if (edge.from === modelId || edge.to === modelId) {
      count++;
    }
  }
  return count;
}

export function exportSubgraphToMermaid(
  nodes: ErdNode[],
  edges: ErdEdge[],
  keysOnly: boolean,
): string {
  const lines: string[] = ['erDiagram'];

  for (const node of nodes) {
    lines.push(`  ${node.name} {`);
    const cols = keysOnly
      ? node.columns.filter((c) => c.isId || c.isFk || c.isUnique)
      : node.columns;
    for (const col of cols) {
      const badges: string[] = [];
      if (col.isId) badges.push('PK');
      if (col.isFk) badges.push('FK');
      if (col.isUnique && !col.isId) badges.push('UK');
      const suffix = badges.length > 0 ? ` ${badges.join(',')}` : '';
      const typeLabel = col.isList ? `${col.type}[]` : col.type;
      lines.push(`    ${typeLabel} ${col.name}${suffix}`);
    }
    lines.push('  }');
  }

  for (const edge of edges) {
    const connector =
      edge.cardinality === '1:1' ? '||--||' : edge.cardinality === 'N:M' ? '}o--o{' : '}o--||';
    const label = edge.fromFields.length > 0 ? edge.fromFields.join(', ') : edge.relationName;
    lines.push(`  ${edge.from} ${connector} ${edge.to} : "${label}"`);
  }

  return lines.join('\n');
}
