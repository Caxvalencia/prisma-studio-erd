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

  return { nodes: layoutedNodes, edges: routeEdgesSmartly(layoutedNodes, edges) };
}

/**
 * Elige dinámicamente los handles (arriba/abajo/izquierda/derecha) más cercanos
 * entre cada par de tablas según su posición actual para evitar cruces y bucles largos.
 * Si ningún handle cambia, devuelve la misma referencia de array para evitar re-renders.
 */
export function routeEdgesSmartly(nodes: TableFlowNode[], edges: Edge[]): Edge[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  let changed = false;

  const nextEdges = edges.map((edge) => {
    const source = byId.get(edge.source);
    const target = byId.get(edge.target);

    if (!source || !target) return edge;

    let sourceHandle: string;
    let targetHandle: string;

    if (edge.source === edge.target) {
      sourceHandle = 's-right';
      targetHandle = 't-top';
    } else {
      const sourceWidth = source.measured?.width ?? NODE_WIDTH;
      const sourceHeight =
        source.measured?.height ?? estimateNodeHeight(source.data.model, source.data.keysOnly);
      const targetWidth = target.measured?.width ?? NODE_WIDTH;
      const targetHeight =
        target.measured?.height ?? estimateNodeHeight(target.data.model, target.data.keysOnly);

      const sx = source.position.x + sourceWidth / 2;
      const sy = source.position.y + sourceHeight / 2;
      const tx = target.position.x + targetWidth / 2;
      const ty = target.position.y + targetHeight / 2;

      const dx = tx - sx;
      const dy = ty - sy;

      // Margen de histéresis leve para evitar parpadeos en ángulos cercanos a 45°
      if (Math.abs(dx) >= Math.abs(dy) * 0.9) {
        if (dx >= 0) {
          sourceHandle = 's-right';
          targetHandle = 't-left';
        } else {
          sourceHandle = 's-left';
          targetHandle = 't-right';
        }
      } else if (dy >= 0) {
        sourceHandle = 's-bottom';
        targetHandle = 't-top';
      } else {
        sourceHandle = 's-top';
        targetHandle = 't-bottom';
      }
    }

    if (edge.sourceHandle === sourceHandle && edge.targetHandle === targetHandle) {
      return edge;
    }

    changed = true;
    return {
      ...edge,
      sourceHandle,
      targetHandle,
    };
  });

  return changed ? nextEdges : edges;
}
