import dagre from '@dagrejs/dagre';
import { type Edge, type Node, Position } from '@xyflow/react';

import type { ErdNode } from '../../../shared/erd-types';

export interface TableNodeData extends Record<string, unknown> {
  model: ErdNode;
  keysOnly: boolean;
}

export type TableFlowNode = Node<TableNodeData, 'table'>;

export const NODE_WIDTH = 260;
export const HEADER_HEIGHT = 42;
export const ROW_HEIGHT = 28;
const FOOTER_PADDING = 14;

export function estimateNodeHeight(model: ErdNode, keysOnly: boolean): number {
  const visibleCount = keysOnly
    ? model.columns.filter((c) => c.isId || c.isFk || c.isUnique).length
    : model.columns.length;
  return HEADER_HEIGHT + Math.max(visibleCount, 1) * ROW_HEIGHT + FOOTER_PADDING;
}

export function applyDagreLayout(
  nodes: TableFlowNode[],
  edges: Edge[],
  direction: 'LR' | 'TB' = 'LR',
): { nodes: TableFlowNode[]; edges: Edge[] } {
  const g = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  const isHorizontal = direction === 'LR';

  g.setGraph({
    rankdir: direction,
    nodesep: 60,
    ranksep: 100,
    marginx: 32,
    marginy: 32,
  });

  for (const node of nodes) {
    const height = estimateNodeHeight(node.data.model, node.data.keysOnly);
    g.setNode(node.id, { width: NODE_WIDTH, height });
  }

  for (const edge of edges) {
    // Evitar que las auto-relaciones distorsionen el cálculo de niveles en Dagre
    if (edge.source !== edge.target) {
      g.setEdge(edge.source, edge.target);
    }
  }

  dagre.layout(g);

  const layoutedNodes: TableFlowNode[] = nodes.map((node) => {
    const pos = g.node(node.id);
    const height = estimateNodeHeight(node.data.model, node.data.keysOnly);
    return {
      ...node,
      targetPosition: isHorizontal ? Position.Left : Position.Top,
      sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
      position: {
        x: (pos?.x ?? 0) - NODE_WIDTH / 2,
        y: (pos?.y ?? 0) - height / 2,
      },
    };
  });

  return { nodes: layoutedNodes, edges };
}
