import {
  Background,
  BackgroundVariant,
  Controls,
  type Edge,
  MarkerType,
  MiniMap,
  type NodeChange,
  type NodeRemoveChange,
  type OnMoveEnd,
  type OnNodesChange,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from '@xyflow/react';
import {
  Check,
  Copy,
  Download,
  FileDown,
  FileImage,
  FolderPlus,
  GitFork,
  KeyRound,
  LayoutGrid,
  Network,
  Pencil,
  RefreshCw,
  Search,
  SquareDashed,
  StickyNote,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { type ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type {
  DiagramAnnotation,
  DiagramViewport,
  ErdEdge,
  ErdGraph,
  NodePosition,
  SavedDiagram,
} from '../../../shared/erd-types';
import {
  applyDagreLayout,
  NODE_WIDTH,
  routeEdgesSmartly,
  type TableFlowNode,
} from '../lib/dagre-layout';
import { parseDiagramsFile, serializeDiagrams } from '../lib/diagram-io';
import { downloadTextFile, slugify } from '../lib/download';
import {
  countRelationsForModel,
  expandOneHop,
  exportSubgraphToMermaid,
  filterSubgraph,
} from '../lib/graph-filter';
import { exportDiagramToSvg } from '../lib/svg-export';
import {
  type GroupBoxFlowNode,
  GroupBoxNode,
  type NoteFlowNode,
  NoteNode,
} from './AnnotationNodes';
import { ConfirmDialog } from './ConfirmDialog';
import { TableNode } from './TableNode';

type ErdFlowNode = TableFlowNode | GroupBoxFlowNode | NoteFlowNode;

const nodeTypes = {
  table: TableNode,
  groupBox: GroupBoxNode,
  note: NoteNode,
};

const STORAGE_KEY = 'prisma-studio-erd:saved-diagrams:v1';
const VIEW_STATE_KEY = 'prisma-studio-erd:view-state:v1';

interface ViewState {
  selectedTables: string[];
  direction: 'LR' | 'TB';
  keysOnly: boolean;
  activeDiagramId: string | null;
  positions?: Record<string, NodePosition>;
  viewport?: DiagramViewport;
  annotations?: DiagramAnnotation[];
}

function sanitizeViewport(raw: unknown): DiagramViewport | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const { x, y, zoom } = raw as { x?: unknown; y?: unknown; zoom?: unknown };

  if (
    typeof x === 'number' &&
    Number.isFinite(x) &&
    typeof y === 'number' &&
    Number.isFinite(y) &&
    typeof zoom === 'number' &&
    Number.isFinite(zoom) &&
    zoom > 0
  ) {
    return { x, y, zoom };
  }

  return undefined;
}

function areViewportsEqual(a?: DiagramViewport | null, b?: DiagramViewport | null): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;

  return (
    Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.zoom - b.zoom) < 0.001
  );
}

function sanitizeNodePositions(raw: unknown): Record<string, NodePosition> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;

  const result: Record<string, NodePosition> = {};
  let hasEntries = false;

  for (const [id, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const { x, y } = value as { x?: unknown; y?: unknown };

    if (
      typeof x === 'number' &&
      Number.isFinite(x) &&
      typeof y === 'number' &&
      Number.isFinite(y)
    ) {
      result[id] = { x, y };
      hasEntries = true;
    }
  }

  return hasEntries ? result : undefined;
}

function extractNodePositions(nodes: TableFlowNode[]): Record<string, NodePosition> {
  const positions: Record<string, NodePosition> = {};

  for (const node of nodes) {
    positions[node.id] = {
      x: Math.round(node.position.x),
      y: Math.round(node.position.y),
    };
  }

  return positions;
}

function arePositionsEqual(
  a?: Record<string, NodePosition>,
  b?: Record<string, NodePosition>,
): boolean {
  const keysA = a ? Object.keys(a) : [];
  const keysB = b ? Object.keys(b) : [];

  if (keysA.length !== keysB.length) return false;

  for (const key of keysA) {
    const posA = a?.[key];
    const posB = b?.[key];
    if (!posA || !posB || posA.x !== posB.x || posA.y !== posB.y) return false;
  }

  return true;
}

function loadViewState(): Partial<ViewState> | null {
  try {
    const raw = localStorage.getItem(VIEW_STATE_KEY);

    if (!raw) {
      return null;
    }

    const p = JSON.parse(raw) as Partial<ViewState>;

    return {
      selectedTables: Array.isArray(p.selectedTables) ? p.selectedTables : undefined,
      direction: p.direction === 'TB' ? 'TB' : 'LR',
      keysOnly: p.keysOnly === true,
      activeDiagramId: typeof p.activeDiagramId === 'string' ? p.activeDiagramId : null,
      positions: sanitizeNodePositions(p.positions),
      viewport: sanitizeViewport(p.viewport),
      annotations: Array.isArray(p.annotations) ? p.annotations : undefined,
    };
  } catch {
    return null;
  }
}

function persistViewState(state: ViewState) {
  try {
    localStorage.setItem(VIEW_STATE_KEY, JSON.stringify(state));
  } catch {
    // almacenamiento no disponible
  }
}

function loadSavedDiagrams(): SavedDiagram[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);

    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistSavedDiagrams(diagrams: SavedDiagram[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(diagrams));
  } catch {
    // Ignorar errores de cuota de almacenamiento
  }
}

const TOAST_DURATION_MS = 8000;

interface Toast {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ErdCanvasProps {
  graph: ErdGraph;
  onReloadSchema: () => void;
  isReloading: boolean;
}

function buildFlowEdges(subgraphEdges: ErdEdge[]): Edge[] {
  return subgraphEdges.map((edge) => {
    const fieldLabel = edge.fromFields.length > 0 ? edge.fromFields.join(', ') : '';
    const label = fieldLabel ? `${edge.cardinality} (${fieldLabel})` : edge.cardinality;

    return {
      id: edge.id,
      source: edge.from,
      target: edge.to,
      type: edge.isSelfRelation ? 'default' : 'smoothstep',
      pathOptions: edge.isSelfRelation ? undefined : { borderRadius: 12, offset: 24 },
      animated: edge.isImplicitManyToMany,
      label,
      labelStyle: { fontSize: 11, fontWeight: 600, fill: '#334155' },
      labelBgStyle: { fill: '#f8fafc', fillOpacity: 0.92 },
      labelBgPadding: [6, 3],
      labelBgBorderRadius: 4,
      style: {
        stroke: edge.isImplicitManyToMany ? '#8b5cf6' : '#64748b',
        strokeWidth: 1.75,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 16,
        height: 16,
        color: edge.isImplicitManyToMany ? '#8b5cf6' : '#64748b',
      },
    };
  });
}

function ErdCanvas({ graph, onReloadSchema, isReloading }: ErdCanvasProps) {
  const { fitView, getNodes, getViewport, setViewport, screenToFlowPosition } =
    useReactFlow<ErdFlowNode>();

  const [initialView] = useState(() => loadViewState());
  const [selectedTables, setSelectedTables] = useState<Set<string>>(() => {
    const validIds = new Set(graph.nodes.map((n) => n.id));

    if (initialView?.selectedTables) {
      return new Set(initialView.selectedTables.filter((id) => validIds.has(id)));
    }

    // Por defecto selecciona hasta las primeras 6 tablas para dar una vista limpia inicial
    return new Set(graph.nodes.slice(0, 6).map((n) => n.id));
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [direction, setDirection] = useState<'LR' | 'TB'>(initialView?.direction ?? 'LR');
  const [keysOnly, setKeysOnly] = useState(initialView?.keysOnly ?? false);

  // Diagramas guardados por el usuario
  const [savedDiagrams, setSavedDiagrams] = useState<SavedDiagram[]>(() => loadSavedDiagrams());

  const [activeDiagramId, setActiveDiagramId] = useState<string | null>(
    initialView?.activeDiagramId ?? null,
  );

  const [newDiagramName, setNewDiagramName] = useState('');
  const [editingDiagramId, setEditingDiagramId] = useState<string | null>(null);
  const [editingDiagramName, setEditingDiagramName] = useState('');
  const [copiedMermaid, setCopiedMermaid] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<SavedDiagram | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const [nodes, setNodes, onNodesChange] = useNodesState<TableFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [layoutPositions, setLayoutPositions] = useState<Record<string, NodePosition>>(() => {
    const activeDiagram = initialView?.activeDiagramId
      ? savedDiagrams.find((d) => d.id === initialView.activeDiagramId)
      : undefined;

    if (activeDiagram?.positions) {
      return { ...activeDiagram.positions };
    }

    return initialView?.positions ? { ...initialView.positions } : {};
  });
  const [savedViewport, setSavedViewport] = useState<DiagramViewport | undefined>(() => {
    const activeDiagram = initialView?.activeDiagramId
      ? savedDiagrams.find((d) => d.id === initialView.activeDiagramId)
      : undefined;

    return activeDiagram?.viewport ?? initialView?.viewport;
  });
  const [annotations, setAnnotations] = useState<DiagramAnnotation[]>(() => {
    const activeDiagram = initialView?.activeDiagramId
      ? savedDiagrams.find((d) => d.id === initialView.activeDiagramId)
      : undefined;

    return activeDiagram?.annotations ?? initialView?.annotations ?? [];
  });
  const [selectedAnnotationIds, setSelectedAnnotationIds] = useState<Set<string>>(() => new Set());
  const hasInitializedLayoutRef = useRef(false);
  const pendingFullLayoutRef = useRef(false);
  const pendingPositionsRef = useRef<Record<string, NodePosition> | null>(
    Object.keys(layoutPositions).length > 0 ? { ...layoutPositions } : null,
  );
  const pendingViewportRef = useRef<DiagramViewport | null>(savedViewport ?? null);
  const fitRafRef = useRef<number | null>(null);
  const prevDirectionRef = useRef(direction);

  const scheduleFitView = useCallback(
    (nodeIds: string[]) => {
      if (fitRafRef.current !== null) {
        cancelAnimationFrame(fitRafRef.current);
      }

      // Esperar dos frames para que React Flow mida los nodos nuevos antes de centrar
      fitRafRef.current = requestAnimationFrame(() => {
        fitRafRef.current = requestAnimationFrame(() => {
          fitRafRef.current = null;

          void fitView({
            nodes: nodeIds.map((id) => ({ id })),
            padding: 0.16,
            duration: 250,
            minZoom: 0.15,
            maxZoom: 1.25,
          });
        });
      });
    },
    [fitView],
  );

  const scheduleViewportRestore = useCallback(
    (viewport: DiagramViewport) => {
      if (fitRafRef.current !== null) {
        cancelAnimationFrame(fitRafRef.current);
      }

      fitRafRef.current = requestAnimationFrame(() => {
        fitRafRef.current = requestAnimationFrame(() => {
          fitRafRef.current = null;
          void setViewport(viewport, { duration: 0 });
        });
      });
    },
    [setViewport],
  );

  useEffect(() => {
    return () => {
      if (fitRafRef.current !== null) {
        cancelAnimationFrame(fitRafRef.current);
      }
    };
  }, []);

  const commitViewport = useCallback(
    (nextViewport: DiagramViewport) => {
      const normalized: DiagramViewport = {
        x: Math.round(nextViewport.x * 10) / 10,
        y: Math.round(nextViewport.y * 10) / 10,
        zoom: Math.round(nextViewport.zoom * 1000) / 1000,
      };

      setSavedViewport((prev) => (areViewportsEqual(prev, normalized) ? prev : normalized));

      if (!activeDiagramId) return;

      setSavedDiagrams((prev) => {
        const current = prev.find((d) => d.id === activeDiagramId);
        if (!current || areViewportsEqual(current.viewport, normalized)) return prev;

        return prev.map((d) =>
          d.id === activeDiagramId
            ? {
                ...d,
                viewport: normalized,
                updatedAt: new Date().toISOString(),
              }
            : d,
        );
      });
    },
    [activeDiagramId],
  );

  const handleMoveEnd: OnMoveEnd = useCallback(
    (event, viewport) => {
      // Solo guardar cuando el usuario hace zoom o arrastra el canvas (no en fitView programático)
      if (!event) return;
      commitViewport(viewport);
    },
    [commitViewport],
  );

  const commitPositions = useCallback(
    (nextPositions: Record<string, NodePosition>) => {
      setLayoutPositions((prev) => (arePositionsEqual(prev, nextPositions) ? prev : nextPositions));

      if (!activeDiagramId) return;

      setSavedDiagrams((prev) => {
        const current = prev.find((d) => d.id === activeDiagramId);
        if (!current || arePositionsEqual(current.positions, nextPositions)) return prev;

        return prev.map((d) =>
          d.id === activeDiagramId
            ? {
                ...d,
                positions: nextPositions,
                updatedAt: new Date().toISOString(),
              }
            : d,
        );
      });
    },
    [activeDiagramId],
  );

  const handleNodeDragStop = useCallback(() => {
    const tableNodes = getNodes().filter((n): n is TableFlowNode => n.type === 'table');
    const nextPositions = extractNodePositions(tableNodes);
    commitPositions(nextPositions);
    setEdges((prev) => routeEdgesSmartly(tableNodes, prev));
  }, [getNodes, commitPositions, setEdges]);

  const handleUpdateAnnotation = useCallback((id: string, patch: Partial<DiagramAnnotation>) => {
    setAnnotations((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }, []);

  const handleDeleteAnnotation = useCallback((id: string) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    setSelectedAnnotationIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const handleAddAnnotation = useCallback(
    (kind: DiagramAnnotation['kind']) => {
      const center = screenToFlowPosition({
        x: window.innerWidth * 0.6,
        y: window.innerHeight * 0.45,
      });

      const width = kind === 'group' ? 360 : 210;
      const height = kind === 'group' ? 240 : 120;

      const annotation: DiagramAnnotation = {
        id: crypto.randomUUID(),
        kind,
        text: kind === 'group' ? 'Nuevo grupo' : '',
        x: Math.round(center.x - width / 2),
        y: Math.round(center.y - height / 2),
        width,
        height,
        color: kind === 'group' ? 'blue' : 'amber',
      };

      setAnnotations((prev) => [...prev, annotation]);
      setSelectedAnnotationIds(new Set([annotation.id]));
    },
    [screenToFlowPosition],
  );

  const annotationIds = useMemo(() => new Set(annotations.map((a) => a.id)), [annotations]);

  const handleNodesChange: OnNodesChange<ErdFlowNode> = useCallback(
    (changes) => {
      const tableChanges: NodeChange<TableFlowNode>[] = [];
      const positionUpdates = new Map<string, { x: number; y: number }>();
      const removedAnnotationIds: string[] = [];
      const selectionUpdates = new Map<string, boolean>();

      for (const change of changes) {
        const id = 'id' in change ? change.id : undefined;

        if (id && annotationIds.has(id)) {
          if (change.type === 'position' && change.position) {
            positionUpdates.set(id, {
              x: Math.round(change.position.x),
              y: Math.round(change.position.y),
            });
          } else if (change.type === 'remove') {
            removedAnnotationIds.push(id);
          } else if (change.type === 'select') {
            selectionUpdates.set(id, change.selected);
          }
        } else {
          tableChanges.push(change as NodeChange<TableFlowNode>);
        }
      }

      if (tableChanges.length > 0) {
        onNodesChange(tableChanges);

        const movedTable = tableChanges.some(
          (change) => change.type === 'position' && change.position,
        );
        if (movedTable) {
          const updatedPos = new Map<string, { x: number; y: number }>();
          for (const change of tableChanges) {
            if (change.type === 'position' && change.position) {
              updatedPos.set(change.id, change.position);
            }
          }

          const currentTableNodes = getNodes()
            .filter((n): n is TableFlowNode => n.type === 'table')
            .map((n) => {
              const nextPos = updatedPos.get(n.id);
              return nextPos ? { ...n, position: nextPos } : n;
            });

          setEdges((prev) => routeEdgesSmartly(currentTableNodes, prev));
        }

        const removedIds = tableChanges
          .filter((change): change is NodeRemoveChange => change.type === 'remove')
          .map((change) => change.id);

        if (removedIds.length > 0) {
          const removedSet = new Set(removedIds);

          setSelectedTables((prev) => {
            const next = new Set([...prev].filter((id) => !removedSet.has(id)));

            return next.size === prev.size ? prev : next;
          });
        }
      }

      if (positionUpdates.size > 0 || removedAnnotationIds.length > 0) {
        const removedSet = new Set(removedAnnotationIds);

        setAnnotations((prev) =>
          prev
            .filter((a) => !removedSet.has(a.id))
            .map((a) => {
              const pos = positionUpdates.get(a.id);
              return pos ? { ...a, x: pos.x, y: pos.y } : a;
            }),
        );
      }

      if (selectionUpdates.size > 0 || removedAnnotationIds.length > 0) {
        setSelectedAnnotationIds((prev) => {
          const next = new Set(prev);

          for (const id of removedAnnotationIds) next.delete(id);

          for (const [id, isSelected] of selectionUpdates) {
            if (isSelected) next.add(id);
            else next.delete(id);
          }

          return next;
        });
      }
    },
    [onNodesChange, annotationIds, getNodes, setEdges],
  );

  // Persistir la vista actual para sobrevivir a recargas
  useEffect(() => {
    persistViewState({
      selectedTables: [...selectedTables],
      direction,
      keysOnly,
      activeDiagramId,
      positions: Object.keys(layoutPositions).length > 0 ? layoutPositions : undefined,
      viewport: savedViewport,
      annotations: annotations.length > 0 ? annotations : undefined,
    });
  }, [
    selectedTables,
    direction,
    keysOnly,
    activeDiagramId,
    layoutPositions,
    savedViewport,
    annotations,
  ]);

  // Auto-guardar cambios en el diagrama activo para no perder ediciones al cambiar de diagrama
  useEffect(() => {
    if (!activeDiagramId || selectedTables.size === 0) return;

    const nextTables = [...selectedTables];

    setSavedDiagrams((prev) => {
      const current = prev.find((d) => d.id === activeDiagramId);
      if (!current) return prev;

      const sameTables =
        current.tables.length === nextTables.length &&
        current.tables.every((t) => selectedTables.has(t));

      const sameAnnotations =
        JSON.stringify(current.annotations ?? []) === JSON.stringify(annotations);

      if (
        sameTables &&
        sameAnnotations &&
        current.direction === direction &&
        current.keysOnly === keysOnly
      ) {
        return prev;
      }

      return prev.map((d) =>
        d.id === activeDiagramId
          ? {
              ...d,
              tables: nextTables,
              direction,
              keysOnly,
              annotations: annotations.length > 0 ? annotations : undefined,
              updatedAt: new Date().toISOString(),
            }
          : d,
      );
    });
  }, [activeDiagramId, selectedTables, direction, keysOnly, annotations]);

  // Persistir diagramas guardados ante cualquier cambio (crear, eliminar, deshacer, importar)
  useEffect(() => {
    persistSavedDiagrams(savedDiagrams);
  }, [savedDiagrams]);

  // Ocultar automáticamente el aviso (toast) tras unos segundos
  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => setToast(null), TOAST_DURATION_MS);

    return () => clearTimeout(timer);
  }, [toast]);

  // Sincronizar selección si cambia el esquema (eliminar tablas que ya no existan)
  useEffect(() => {
    const validIds = new Set(graph.nodes.map((n) => n.id));
    setSelectedTables((prev) => {
      const next = new Set([...prev].filter((id) => validIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [graph]);

  const subgraph = useMemo(() => filterSubgraph(graph, selectedTables), [graph, selectedTables]);

  const runLayout = useCallback(
    (
      dir: 'LR' | 'TB',
      onlyKeys: boolean,
      savedPosMap?: Record<string, NodePosition> | null,
      targetViewport?: DiagramViewport | null,
    ) => {
      const flowNodes: TableFlowNode[] = subgraph.nodes.map((model) => ({
        id: model.id,
        type: 'table',
        position: { x: 0, y: 0 },
        data: { model, keysOnly: onlyKeys },
      }));

      const flowEdges = buildFlowEdges(subgraph.edges);
      const layouted = applyDagreLayout(flowNodes, flowEdges, dir);

      const finalNodes = savedPosMap
        ? layouted.nodes.map((node) => {
            const saved = savedPosMap[node.id];

            return saved ? { ...node, position: { x: saved.x, y: saved.y } } : node;
          })
        : layouted.nodes;

      setNodes(finalNodes);
      setEdges(routeEdgesSmartly(finalNodes, layouted.edges));
      hasInitializedLayoutRef.current = finalNodes.length > 0;

      if (finalNodes.length > 0) {
        const nextPositions = extractNodePositions(finalNodes);
        commitPositions(nextPositions);

        if (targetViewport) {
          scheduleViewportRestore(targetViewport);
        } else {
          scheduleFitView(finalNodes.map((n) => n.id));
        }
      }
    },
    [subgraph, setNodes, setEdges, commitPositions, scheduleViewportRestore, scheduleFitView],
  );

  // Sincronizar nodos y aristas con la selección sin resetear posiciones ni zoom
  useEffect(() => {
    if (subgraph.nodes.length === 0) {
      setNodes([]);
      setEdges([]);
      setLayoutPositions({});
      setSavedViewport(undefined);

      hasInitializedLayoutRef.current = false;
      pendingFullLayoutRef.current = false;
      pendingPositionsRef.current = null;
      pendingViewportRef.current = null;
      prevDirectionRef.current = direction;

      return;
    }

    const directionChanged = prevDirectionRef.current !== direction;
    prevDirectionRef.current = direction;

    if (!hasInitializedLayoutRef.current || pendingFullLayoutRef.current || directionChanged) {
      const savedPosMap = directionChanged ? null : pendingPositionsRef.current;
      const targetViewport = directionChanged ? null : pendingViewportRef.current;
      pendingFullLayoutRef.current = false;
      pendingPositionsRef.current = null;
      pendingViewportRef.current = null;
      runLayout(direction, keysOnly, savedPosMap, targetViewport);

      return;
    }

    const prevNodes = getNodes().filter((n): n is TableFlowNode => n.type === 'table');
    const existingById = new Map(prevNodes.map((n) => [n.id, n]));
    let maxX = 0;
    let minY = 0;

    if (prevNodes.length > 0) {
      maxX = Math.max(...prevNodes.map((n) => n.position.x));
      minY = Math.min(...prevNodes.map((n) => n.position.y));
    }

    const newNodeStartX = prevNodes.length > 0 ? maxX + NODE_WIDTH + 80 : 0;
    let newNodeIndex = 0;

    const nextNodes: TableFlowNode[] = subgraph.nodes.map((model) => {
      const existing = existingById.get(model.id);

      if (existing) {
        return {
          ...existing,
          data: { model, keysOnly },
        };
      }

      const position = { x: newNodeStartX, y: minY + newNodeIndex * 220 };
      newNodeIndex++;

      return {
        id: model.id,
        type: 'table',
        position,
        data: { model, keysOnly },
      };
    });

    setNodes(nextNodes);
    setEdges(routeEdgesSmartly(nextNodes, buildFlowEdges(subgraph.edges)));
  }, [subgraph, direction, keysOnly, runLayout, setNodes, setEdges, getNodes]);

  const filteredModels = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return graph.nodes;
    return graph.nodes.filter(
      (n) =>
        n.name.toLowerCase().includes(q) || n.columns.some((c) => c.name.toLowerCase().includes(q)),
    );
  }, [graph.nodes, searchTerm]);

  const toggleTable = (id: string) => {
    setSelectedTables((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedTables(new Set(graph.nodes.map((n) => n.id)));
  };

  const handleClearSelection = () => {
    setSelectedTables(new Set());
    setAnnotations([]);
    setSelectedAnnotationIds(new Set());
    setActiveDiagramId(null);
  };

  const handleExpandOneHop = () => {
    setSelectedTables((prev) => expandOneHop(graph.edges, prev));
  };

  const handleSaveDiagram = () => {
    const name = newDiagramName.trim();
    if (!name || selectedTables.size === 0) return;

    const normalizedName = name.toLowerCase();
    const activeDiagram = savedDiagrams.find((d) => d.id === activeDiagramId);
    const targetDiagram =
      activeDiagram && activeDiagram.name.trim().toLowerCase() === normalizedName
        ? activeDiagram
        : savedDiagrams.find((d) => d.name.trim().toLowerCase() === normalizedName);

    const tableNodes = getNodes().filter((n): n is TableFlowNode => n.type === 'table');
    const currentPositions = extractNodePositions(tableNodes);
    const currentViewport = sanitizeViewport(getViewport());

    const diagram: SavedDiagram = {
      id: targetDiagram?.id ?? crypto.randomUUID(),
      name,
      tables: [...selectedTables],
      direction,
      keysOnly,
      ...(Object.keys(currentPositions).length > 0 ? { positions: currentPositions } : {}),
      ...(currentViewport ? { viewport: currentViewport } : {}),
      ...(annotations.length > 0 ? { annotations } : {}),
      updatedAt: new Date().toISOString(),
    };

    const next = targetDiagram
      ? savedDiagrams.map((d) => (d.id === targetDiagram.id ? diagram : d))
      : [diagram, ...savedDiagrams];

    setSavedDiagrams(next);
    setActiveDiagramId(diagram.id);
    setLayoutPositions(currentPositions);
    setSavedViewport(currentViewport);
    setNewDiagramName('');
  };

  const handleLoadDiagram = (diagram: SavedDiagram) => {
    const validIds = new Set(graph.nodes.map((n) => n.id));
    pendingFullLayoutRef.current = true;
    pendingPositionsRef.current = diagram.positions ? { ...diagram.positions } : null;
    pendingViewportRef.current = diagram.viewport ? { ...diagram.viewport } : null;

    setSelectedTables(new Set(diagram.tables.filter((t) => validIds.has(t))));
    setDirection(diagram.direction);
    setKeysOnly(diagram.keysOnly);
    setActiveDiagramId(diagram.id);
    setSavedViewport(diagram.viewport);
    setAnnotations(diagram.annotations ? diagram.annotations.map((a) => ({ ...a })) : []);
    setSelectedAnnotationIds(new Set());
    setNewDiagramName(diagram.name);
  };

  const handleStartRename = (diagram: SavedDiagram) => {
    setEditingDiagramId(diagram.id);
    setEditingDiagramName(diagram.name);
  };

  const handleCancelRename = () => {
    setEditingDiagramId(null);
    setEditingDiagramName('');
  };

  const handleConfirmRename = () => {
    if (!editingDiagramId) return;

    const trimmed = editingDiagramName.trim();
    const target = savedDiagrams.find((d) => d.id === editingDiagramId);

    if (!target || !trimmed || trimmed === target.name) {
      handleCancelRename();

      return;
    }

    const duplicate = savedDiagrams.some(
      (d) => d.id !== editingDiagramId && d.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );

    if (duplicate) {
      setToast({ message: `Ya existe un diagrama llamado "${trimmed}"` });

      return;
    }

    setSavedDiagrams((prev) =>
      prev.map((d) =>
        d.id === editingDiagramId
          ? { ...d, name: trimmed, updatedAt: new Date().toISOString() }
          : d,
      ),
    );

    if (activeDiagramId === editingDiagramId) {
      setNewDiagramName(trimmed);
    }

    handleCancelRename();
  };

  const restoreDiagram = (diagram: SavedDiagram, index: number) => {
    setSavedDiagrams((prev) => {
      if (prev.some((d) => d.id === diagram.id)) {
        return prev;
      }

      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, diagram);

      return next;
    });
    setToast({ message: `Diagrama "${diagram.name}" restaurado` });
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    const diagram = pendingDelete;
    const index = savedDiagrams.findIndex((d) => d.id === diagram.id);

    setSavedDiagrams((prev) => prev.filter((d) => d.id !== diagram.id));

    if (activeDiagramId === diagram.id) {
      setActiveDiagramId(null);
    }

    setPendingDelete(null);
    setToast({
      message: `Diagrama "${diagram.name}" eliminado`,
      actionLabel: 'Deshacer',
      onAction: () => restoreDiagram(diagram, index),
    });
  };

  const handleExportDiagrams = () => {
    if (savedDiagrams.length === 0) {
      return;
    }

    downloadTextFile(
      'prisma-studio-erd-diagramas.json',
      serializeDiagrams(savedDiagrams),
      'application/json;charset=utf-8',
    );
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      const validIds = new Set(graph.nodes.map((n) => n.id));

      const result = parseDiagramsFile(
        text,
        validIds,
        savedDiagrams.map((d) => d.name),
      );

      if (result.diagrams.length === 0) {
        setToast({
          message:
            'No se importó ningún diagrama: ninguna de sus tablas existe en el esquema actual.',
        });

        return;
      }

      const importedIds = new Set(result.diagrams.map((d) => d.id));
      setSavedDiagrams((prev) => [...result.diagrams, ...prev]);

      const notes: string[] = [];

      if (result.skipped > 0) {
        notes.push(`${result.skipped} omitido(s)`);
      }

      if (result.missingTables > 0) {
        notes.push(`${result.missingTables} tabla(s) inexistente(s)`);
      }

      const count = result.diagrams.length;

      setToast({
        message: `${count} diagrama(s) importado(s)${notes.length ? ` (${notes.join(', ')})` : ''}`,
        actionLabel: 'Deshacer',
        onAction: () => {
          setSavedDiagrams((prev) => prev.filter((d) => !importedIds.has(d.id)));
          setToast({ message: 'Importación revertida' });
        },
      });
    } catch (err) {
      setToast({
        message: `No se pudo importar: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  };

  const handleCopyMermaid = async () => {
    const mermaid = exportSubgraphToMermaid(subgraph.nodes, subgraph.edges, keysOnly);

    await navigator.clipboard.writeText(mermaid);

    setCopiedMermaid(true);
    setTimeout(() => setCopiedMermaid(false), 1800);
  };

  const activeDiagramName = savedDiagrams.find((d) => d.id === activeDiagramId)?.name;
  const exportBaseName = `erd-${slugify(activeDiagramName ?? 'prisma', 'prisma')}`;

  const handleDownloadMermaid = () => {
    const mermaid = exportSubgraphToMermaid(subgraph.nodes, subgraph.edges, keysOnly);
    downloadTextFile(`${exportBaseName}.mmd`, mermaid, 'text/plain;charset=utf-8');
  };

  const handleDownloadSvg = () => {
    const svg = exportDiagramToSvg(nodes, edges);

    if (!svg) {
      return;
    }

    downloadTextFile(`${exportBaseName}.svg`, svg, 'image/svg+xml;charset=utf-8');
  };

  const annotationFlowNodes = useMemo<Array<GroupBoxFlowNode | NoteFlowNode>>(
    () =>
      annotations.map((annotation) => {
        const common = {
          id: annotation.id,
          position: { x: annotation.x, y: annotation.y },
          width: annotation.width,
          height: annotation.height,
          selected: selectedAnnotationIds.has(annotation.id),
          style: { width: annotation.width, height: annotation.height },
          data: {
            annotation,
            onUpdate: handleUpdateAnnotation,
            onDelete: handleDeleteAnnotation,
          },
        };

        if (annotation.kind === 'group') {
          return { ...common, type: 'groupBox' as const, zIndex: -1 };
        }

        return { ...common, type: 'note' as const, zIndex: 10 };
      }),
    [annotations, selectedAnnotationIds, handleUpdateAnnotation, handleDeleteAnnotation],
  );

  const allFlowNodes = useMemo<ErdFlowNode[]>(
    () => [...annotationFlowNodes, ...nodes],
    [annotationFlowNodes, nodes],
  );

  return (
    <div className="erd-layout">
      {/* Sidebar izquierdo */}
      <aside className="erd-sidebar" onKeyDown={(e) => e.stopPropagation()}>
        <div className="erd-sidebar-section">
          <div className="erd-section-header">
            <span className="erd-section-title">Mis diagramas</span>
            <div className="erd-mini-actions">
              <button
                className="erd-icon-btn erd-icon-btn-neutral"
                onClick={() => importInputRef.current?.click()}
                title="Importar diagramas desde un archivo .json"
              >
                <Upload size={13} />
              </button>
              <button
                className="erd-icon-btn erd-icon-btn-neutral"
                onClick={handleExportDiagrams}
                disabled={savedDiagrams.length === 0}
                title="Exportar todos los diagramas guardados a .json"
              >
                <FileDown size={13} />
              </button>
              <span className="erd-pill">{savedDiagrams.length}</span>
            </div>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleImportFile}
            />
          </div>

          <div className="erd-save-row">
            <input
              type="text"
              className="erd-input"
              placeholder="Nombre del diagrama..."
              value={newDiagramName}
              onChange={(e) => setNewDiagramName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSaveDiagram();
                }
              }}
            />
            <button
              className="erd-btn erd-btn-primary"
              onClick={handleSaveDiagram}
              disabled={!newDiagramName.trim() || selectedTables.size === 0}
              title="Guardar selección actual como diagrama"
            >
              <FolderPlus size={14} />
            </button>
          </div>

          {savedDiagrams.length > 0 && (
            <ul className="erd-diagram-list">
              {savedDiagrams.map((d) => {
                const isEditing = editingDiagramId === d.id;

                return (
                  <li
                    key={d.id}
                    className={`erd-diagram-item ${activeDiagramId === d.id ? 'is-active' : ''}`}
                  >
                    {isEditing ? (
                      <>
                        <input
                          type="text"
                          className="erd-diagram-rename-input"
                          value={editingDiagramName}
                          autoFocus
                          aria-label="Nuevo nombre del diagrama"
                          onChange={(e) => setEditingDiagramName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              e.stopPropagation();
                              handleConfirmRename();
                            }

                            if (e.key === 'Escape') {
                              e.preventDefault();
                              e.stopPropagation();
                              handleCancelRename();
                            }
                          }}
                        />
                        <div className="erd-diagram-actions">
                          <button
                            className="erd-icon-btn erd-icon-btn-neutral"
                            onClick={handleConfirmRename}
                            disabled={!editingDiagramName.trim()}
                            title="Guardar nombre"
                          >
                            <Check size={13} />
                          </button>
                          <button
                            className="erd-icon-btn erd-icon-btn-neutral"
                            onClick={handleCancelRename}
                            title="Cancelar"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <button className="erd-diagram-load" onClick={() => handleLoadDiagram(d)}>
                          <span className="erd-diagram-name">{d.name}</span>
                          <span className="erd-diagram-meta">{d.tables.length} tablas</span>
                        </button>
                        <div className="erd-diagram-actions">
                          <button
                            className="erd-icon-btn erd-icon-btn-neutral"
                            onClick={() => handleStartRename(d)}
                            title="Renombrar diagrama"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            className="erd-icon-btn"
                            onClick={() => setPendingDelete(d)}
                            title="Eliminar diagrama"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="erd-sidebar-section erd-models-section">
          <div className="erd-section-header">
            <span className="erd-section-title">
              Tablas ({selectedTables.size}/{graph.nodes.length})
            </span>
            <div className="erd-mini-actions">
              <button className="erd-link-btn" onClick={handleSelectAll}>
                Todas
              </button>
              <button className="erd-link-btn" onClick={handleClearSelection}>
                Limpiar
              </button>
            </div>
          </div>

          <div className="erd-search-box">
            <Search size={14} className="erd-search-icon" />
            <input
              type="text"
              className="erd-input erd-search-input"
              placeholder="Buscar tabla o columna..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <button
            className="erd-btn erd-btn-accent erd-hop-btn"
            onClick={handleExpandOneHop}
            disabled={selectedTables.size === 0}
            title="Añade todas las tablas conectadas por FK a las ya seleccionadas"
          >
            <GitFork size={14} />
            <span>+1 salto (añadir vecinas)</span>
          </button>

          <div className="erd-model-list">
            {filteredModels.map((model) => {
              const checked = selectedTables.has(model.id);
              const relCount = countRelationsForModel(graph.edges, model.id);
              return (
                <label key={model.id} className={`erd-model-item ${checked ? 'is-checked' : ''}`}>
                  <input type="checkbox" checked={checked} onChange={() => toggleTable(model.id)} />
                  <span className="erd-model-name" title={model.name}>
                    {model.name}
                  </span>
                  <span className="erd-model-meta" title={`${relCount} relaciones`}>
                    {relCount} rel
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Canvas React Flow */}
      <div className="erd-canvas-wrapper">
        <div className="erd-toolbar">
          <button
            className="erd-btn"
            onClick={() => setDirection((d) => (d === 'LR' ? 'TB' : 'LR'))}
            title="Cambiar dirección del layout"
          >
            <LayoutGrid size={14} />
            <span>{direction === 'LR' ? 'Horizontal (LR)' : 'Vertical (TB)'}</span>
          </button>

          <button
            className={`erd-btn ${keysOnly ? 'erd-btn-active' : ''}`}
            onClick={() => setKeysOnly((v) => !v)}
            title="Mostrar solo columnas PK, FK y Unique"
          >
            <KeyRound size={14} />
            <span>Solo claves</span>
          </button>

          <button
            className="erd-btn"
            onClick={() => runLayout(direction, keysOnly)}
            disabled={subgraph.nodes.length === 0}
            title="Recalcular posiciones automáticamente"
          >
            <Network size={14} />
            <span>Auto-layout</span>
          </button>

          <div className="erd-toolbar-divider" />

          <button
            className="erd-btn"
            onClick={() => handleAddAnnotation('group')}
            title="Agregar rectángulo para agrupar tablas"
          >
            <SquareDashed size={14} />
            <span>Grupo</span>
          </button>

          <button
            className="erd-btn"
            onClick={() => handleAddAnnotation('note')}
            title="Agregar nota o texto libre"
          >
            <StickyNote size={14} />
            <span>Nota</span>
          </button>

          <div className="erd-toolbar-divider" />

          <button
            className="erd-btn"
            onClick={handleCopyMermaid}
            disabled={subgraph.nodes.length === 0}
            title="Copiar subgrafo como código Mermaid"
          >
            {copiedMermaid ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiedMermaid ? 'Copiado' : 'Mermaid'}</span>
          </button>

          <button
            className="erd-btn"
            onClick={handleDownloadMermaid}
            disabled={subgraph.nodes.length === 0}
            title="Descargar archivo .mmd"
          >
            <Download size={14} />
          </button>

          <button
            className="erd-btn"
            onClick={handleDownloadSvg}
            disabled={subgraph.nodes.length === 0}
            title="Descargar diagrama como imagen vectorial .svg"
          >
            <FileImage size={14} />
            <span>SVG</span>
          </button>

          <button
            className="erd-btn"
            onClick={onReloadSchema}
            disabled={isReloading}
            title="Volver a leer schema.prisma"
          >
            <RefreshCw size={14} className={isReloading ? 'erd-spin' : ''} />
          </button>
        </div>

        {subgraph.nodes.length === 0 && annotations.length === 0 ? (
          <div className="erd-empty-state">
            <Network size={42} strokeWidth={1.4} />
            <h3>Selecciona tablas para construir tu diagrama</h3>
            <p>
              Marca uno o más modelos en el panel izquierdo y usa <strong>+1 salto</strong> para
              incluir automáticamente las tablas relacionadas por llave foránea.
            </p>
          </div>
        ) : (
          <ReactFlow
            nodes={allFlowNodes}
            edges={edges}
            onNodesChange={handleNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeDragStop={handleNodeDragStop}
            onMoveEnd={handleMoveEnd}
            nodeTypes={nodeTypes}
            minZoom={0.15}
            maxZoom={2}
          >
            <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#cbd5e1" />
            <Controls />
            <MiniMap nodeStrokeWidth={2} pannable zoomable nodeColor="#3b82f6" />
          </ReactFlow>
        )}
      </div>

      {pendingDelete && (
        <ConfirmDialog
          title="Eliminar diagrama"
          message={`¿Seguro que quieres eliminar "${pendingDelete.name}"? Podrás deshacer la acción durante unos segundos.`}
          confirmLabel="Eliminar"
          onConfirm={handleConfirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {toast && (
        <div className="erd-toast" role="status">
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button className="erd-toast-action" onClick={toast.onAction}>
              {toast.actionLabel}
            </button>
          )}
          <button
            className="erd-toast-close"
            onClick={() => setToast(null)}
            aria-label="Cerrar aviso"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}

export function ErdView() {
  const [graph, setGraph] = useState<ErdGraph | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchSchema = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/erd');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo cargar el esquema de Prisma.');
      }
      setGraph(data as ErdGraph);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchema();
  }, [fetchSchema]);

  if (loading && !graph) {
    return <div className="erd-status-screen">Cargando modelos desde schema.prisma...</div>;
  }

  if (error && !graph) {
    return (
      <div className="erd-status-screen erd-error">
        <p>Error al leer el esquema: {error}</p>
        <button className="erd-btn erd-btn-primary" onClick={fetchSchema}>
          Reintentar
        </button>
      </div>
    );
  }

  if (!graph) return null;

  return (
    <ReactFlowProvider>
      <ErdCanvas graph={graph} onReloadSchema={fetchSchema} isReloading={loading} />
    </ReactFlowProvider>
  );
}
