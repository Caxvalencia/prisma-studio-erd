import { type Node, type NodeProps, NodeResizer } from '@xyflow/react';
import { Bold, Code, Italic, List, Strikethrough, Trash2, Underline } from 'lucide-react';
import { useEffect, useRef } from 'react';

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

const ALLOWED_TAGS = new Set([
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'S',
  'STRIKE',
  'CODE',
  'BR',
  'P',
  'DIV',
  'UL',
  'OL',
  'LI',
]);

function getAnnotationTheme(colorId?: string) {
  return ANNOTATION_COLORS.find((c) => c.id === colorId) ?? ANNOTATION_COLORS[0];
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeNode(node: globalThis.Node): string {
  if (node.nodeType === globalThis.Node.TEXT_NODE) {
    return escapeHtml(node.textContent ?? '');
  }

  if (node.nodeType !== globalThis.Node.ELEMENT_NODE) {
    return '';
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();
  const childrenHtml = Array.from(el.childNodes).map(sanitizeNode).join('');

  if (tag === 'BR') {
    return '<br>';
  }

  if (!ALLOWED_TAGS.has(tag)) {
    return childrenHtml;
  }

  const lower = tag.toLowerCase();

  return `<${lower}>${childrenHtml}</${lower}>`;
}

function toSafeNoteHtml(raw: string): string {
  if (!raw) return '';

  // Notas antiguas guardadas como texto plano
  if (!/<[a-z][\s\S]*>/i.test(raw)) {
    return escapeHtml(raw).replaceAll('\n', '<br>');
  }

  const doc = new DOMParser().parseFromString(raw, 'text/html');

  return Array.from(doc.body.childNodes).map(sanitizeNode).join('');
}

function toggleInlineCode() {
  const selection = window.getSelection();

  if (!selection || selection.rangeCount === 0) {
    return;
  }

  const range = selection.getRangeAt(0);
  if (range.collapsed) {
    return;
  }

  const ancestor = range.commonAncestorContainer;
  const parentEl =
    ancestor.nodeType === globalThis.Node.ELEMENT_NODE
      ? (ancestor as HTMLElement)
      : ancestor.parentElement;

  const existingCode = parentEl?.closest('code');

  if (existingCode) {
    const textNode = document.createTextNode(existingCode.textContent ?? '');
    existingCode.replaceWith(textNode);

    return;
  }

  const code = document.createElement('code');
  code.textContent = range.toString();
  range.deleteContents();
  range.insertNode(code);

  const nextRange = document.createRange();
  nextRange.selectNodeContents(code);
  selection.removeAllRanges();
  selection.addRange(nextRange);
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
        onResize={(_event, params) => {
          onUpdate(annotation.id, {
            x: Math.round(params.x),
            y: Math.round(params.y),
            width: Math.round(params.width),
            height: Math.round(params.height),
          });
        }}
        onResizeEnd={(_event, params) => {
          onUpdate(annotation.id, {
            x: Math.round(params.x),
            y: Math.round(params.y),
            width: Math.round(params.width),
            height: Math.round(params.height),
          });
        }}
      />

      <div className="erd-annotation-drag-handle" title="Arrastra para mover el grupo">
        <span className="erd-annotation-drag-pill" />
      </div>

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
              <Trash2 size={15} />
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
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = editorRef.current;
    if (!el || document.activeElement === el) {
      return;
    }

    const safeHtml = toSafeNoteHtml(annotation.text);
    if (el.innerHTML !== safeHtml) {
      el.innerHTML = safeHtml;
    }
  }, [annotation.id, annotation.text]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) {
      return;
    }

    const safeHtml = toSafeNoteHtml(el.innerHTML);
    onUpdate(annotation.id, { text: safeHtml });
  };

  const applyFormat = (command: string) => {
    const el = editorRef.current;
    if (!el) {
      return;
    }

    el.focus();

    if (command === 'code') {
      toggleInlineCode();
    } else {
      document.execCommand(command, false);
    }

    emitChange();
  };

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
        minWidth={180}
        minHeight={100}
        onResize={(_event, params) => {
          onUpdate(annotation.id, {
            x: Math.round(params.x),
            y: Math.round(params.y),
            width: Math.round(params.width),
            height: Math.round(params.height),
          });
        }}
        onResizeEnd={(_event, params) => {
          onUpdate(annotation.id, {
            x: Math.round(params.x),
            y: Math.round(params.y),
            width: Math.round(params.width),
            height: Math.round(params.height),
          });
        }}
      />

      <div className="erd-annotation-drag-handle" title="Arrastra para mover la nota">
        <span className="erd-annotation-drag-pill" />
      </div>

      {selected && (
        <div className="erd-note-header">
          <div
            className="erd-note-toolbar nodrag nopan"
            role="toolbar"
            aria-label="Formato de texto"
          >
            <button
              type="button"
              className="erd-format-btn"
              title="Negrita (Ctrl/Cmd + B)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyFormat('bold')}
            >
              <Bold size={14} />
            </button>
            <button
              type="button"
              className="erd-format-btn"
              title="Cursiva (Ctrl/Cmd + I)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyFormat('italic')}
            >
              <Italic size={14} />
            </button>
            <button
              type="button"
              className="erd-format-btn"
              title="Subrayado (Ctrl/Cmd + U)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyFormat('underline')}
            >
              <Underline size={14} />
            </button>
            <button
              type="button"
              className="erd-format-btn"
              title="Tachado"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyFormat('strikeThrough')}
            >
              <Strikethrough size={14} />
            </button>
            <button
              type="button"
              className="erd-format-btn"
              title="Código en línea"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyFormat('code')}
            >
              <Code size={14} />
            </button>

            <button
              type="button"
              className="erd-format-btn"
              title="Lista con viñetas"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyFormat('insertUnorderedList')}
            >
              <List size={14} />
            </button>
          </div>

          <div className="erd-annotation-controls nodrag nopan">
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
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      )}

      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        className="erd-note-editor nodrag nopan nowheel"
        data-placeholder="Escribe una nota..."
        onInput={emitChange}
        onBlur={emitChange}
        onKeyDown={(e) => e.stopPropagation()}
      />
    </div>
  );
}
