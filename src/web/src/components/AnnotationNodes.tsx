import { type Node, type NodeProps, NodeResizer } from '@xyflow/react';
import { Trash2 } from 'lucide-react';

import type { DiagramAnnotation } from '../../../shared/erd-types';

const ANNOTATION_COLORS = [
  {
    id: 'blue',
    label: 'Azul',
    border: '#3b82f6',
    bg: 'rgba(59, 130, 246, 0.08)',
    noteBg: '#dbeafe',
  },
  {
    id: 'purple',
    label: 'Morado',
    border: '#8b5cf6',
    bg: 'rgba(139, 92, 246, 0.08)',
    noteBg: '#ede9fe',
  },
  {
    id: 'emerald',
    label: 'Verde',
    border: '#10b981',
    bg: 'rgba(16, 185, 129, 0.08)',
    noteBg: '#d1fae5',
  },
  {
    id: 'amber',
    label: 'Ámbar',
    border: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.09)',
    noteBg: '#fef3c7',
  },
  {
    id: 'slate',
    label: 'Gris',
    border: '#64748b',
    bg: 'rgba(100, 116, 139, 0.08)',
    noteBg: '#f1f5f9',
  },
] as const;

function getAnnotationTheme(colorId?: string) {
  return ANNOTATION_COLORS.find((c) => c.id === colorId) ?? ANNOTATION_COLORS[0];
}

export interface AnnotationNodeData extends Record<string, unknown> {
  annotation: DiagramAnnotation;
  onUpdate: (id: string, patch: Partial<DiagramAnnotation>) => void;
  onDelete: (id: string) => void;
}

export type GroupBoxFlowNode = Node<AnnotationNodeData, 'groupBox'>;
export type NoteFlowNode = Node<AnnotationNodeData, 'note'>;

export function GroupBoxNode({ data, selected }: NodeProps<GroupBoxFlowNode>) {
  const { annotation, onUpdate, onDelete } = data;
  const theme = getAnnotationTheme(annotation.color);

  return (
    <div
      className={`erd-group-node ${selected ? 'is-selected' : ''}`}
      style={{
        borderColor: theme.border,
        backgroundColor: theme.bg,
      }}
    >
      <NodeResizer
        color={theme.border}
        isVisible={Boolean(selected)}
        minWidth={160}
        minHeight={120}
        onResizeEnd={(_event, params) => {
          onUpdate(annotation.id, {
            x: Math.round(params.x),
            y: Math.round(params.y),
            width: Math.round(params.width),
            height: Math.round(params.height),
          });
        }}
      />

      <div className="erd-group-header">
        <input
          type="text"
          className="erd-group-title-input nodrag nopan"
          value={annotation.text}
          placeholder="Nombre del grupo..."
          style={{ color: theme.border }}
          onChange={(e) => onUpdate(annotation.id, { text: e.target.value })}
          onKeyDown={(e) => e.stopPropagation()}
        />

        {selected && (
          <div className="erd-annotation-controls nodrag nopan">
            <div className="erd-color-dots">
              {ANNOTATION_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`erd-color-dot ${annotation.color === c.id ? 'is-active' : ''}`}
                  style={{ backgroundColor: c.border }}
                  title={c.label}
                  onClick={() => onUpdate(annotation.id, { color: c.id })}
                />
              ))}
            </div>
            <button
              type="button"
              className="erd-annotation-delete"
              title="Eliminar grupo"
              onClick={() => onDelete(annotation.id)}
            >
              <Trash2 size={12} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function NoteNode({ data, selected }: NodeProps<NoteFlowNode>) {
  const { annotation, onUpdate, onDelete } = data;
  const theme = getAnnotationTheme(annotation.color ?? 'amber');

  return (
    <div
      className={`erd-note-node ${selected ? 'is-selected' : ''}`}
      style={{
        borderColor: theme.border,
        backgroundColor: theme.noteBg,
      }}
    >
      <NodeResizer
        color={theme.border}
        isVisible={Boolean(selected)}
        minWidth={140}
        minHeight={80}
        onResizeEnd={(_event, params) => {
          onUpdate(annotation.id, {
            x: Math.round(params.x),
            y: Math.round(params.y),
            width: Math.round(params.width),
            height: Math.round(params.height),
          });
        }}
      />

      {selected && (
        <div className="erd-note-header nodrag nopan">
          <div className="erd-color-dots">
            {ANNOTATION_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`erd-color-dot ${(annotation.color ?? 'amber') === c.id ? 'is-active' : ''}`}
                style={{ backgroundColor: c.border }}
                title={c.label}
                onClick={() => onUpdate(annotation.id, { color: c.id })}
              />
            ))}
          </div>
          <button
            type="button"
            className="erd-annotation-delete"
            title="Eliminar nota"
            onClick={() => onDelete(annotation.id)}
          >
            <Trash2 size={12} />
          </button>
        </div>
      )}

      <textarea
        className="erd-note-textarea nodrag nopan"
        value={annotation.text}
        placeholder="Escribe una nota..."
        onChange={(e) => onUpdate(annotation.id, { text: e.target.value })}
        onKeyDown={(e) => e.stopPropagation()}
      />
    </div>
  );
}
