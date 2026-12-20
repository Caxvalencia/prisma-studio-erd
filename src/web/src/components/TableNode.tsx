import { Handle, type NodeProps, Position } from '@xyflow/react';
import { KeyRound, Link2, Sparkles, Table2 } from 'lucide-react';
import { memo } from 'react';

import type { TableFlowNode } from '../lib/dagre-layout';

export const TableNode = memo(function TableNode({ data, selected }: NodeProps<TableFlowNode>) {
  const { model, keysOnly } = data;
  const visibleColumns = keysOnly
    ? model.columns.filter((c) => c.isId || c.isFk || c.isUnique)
    : model.columns;
  const hiddenCount = model.columns.length - visibleColumns.length;

  return (
    <div className={`erd-table-node ${selected ? 'is-selected' : ''}`}>
      <Handle type="target" position={Position.Left} id="t-left" className="erd-handle" />
      <Handle type="source" position={Position.Left} id="s-left" className="erd-handle" />
      <Handle type="target" position={Position.Right} id="t-right" className="erd-handle" />
      <Handle type="source" position={Position.Right} id="s-right" className="erd-handle" />
      <Handle type="target" position={Position.Top} id="t-top" className="erd-handle" />
      <Handle type="source" position={Position.Top} id="s-top" className="erd-handle" />
      <Handle type="target" position={Position.Bottom} id="t-bottom" className="erd-handle" />
      <Handle type="source" position={Position.Bottom} id="s-bottom" className="erd-handle" />

      <div className="erd-table-header">
        <Table2 size={14} className="erd-table-icon" />
        <span className="erd-table-title" title={model.name}>
          {model.name}
        </span>
        <span className="erd-table-count">{model.columns.length}</span>
      </div>

      <div className="erd-table-body">
        {visibleColumns.length === 0 ? (
          <div className="erd-col-empty">Sin columnas clave</div>
        ) : (
          visibleColumns.map((col) => (
            <div key={col.name} className="erd-col-row">
              <div className="erd-col-left">
                {col.isId ? (
                  <span className="erd-badge erd-badge-pk" title="Primary Key">
                    <KeyRound size={10} /> PK
                  </span>
                ) : col.isFk ? (
                  <span className="erd-badge erd-badge-fk" title="Foreign Key">
                    <Link2 size={10} /> FK
                  </span>
                ) : col.isUnique ? (
                  <span className="erd-badge erd-badge-uq" title="Unique">
                    <Sparkles size={10} /> UQ
                  </span>
                ) : (
                  <span className="erd-badge-spacer" />
                )}
                <span className="erd-col-name" title={col.name}>
                  {col.name}
                </span>
              </div>

              <span className="erd-col-type" title={col.type}>
                {col.type}
                {col.isList ? '[]' : ''}
                {!col.isRequired ? '?' : ''}
              </span>
            </div>
          ))
        )}

        {hiddenCount > 0 && <div className="erd-col-hidden">+{hiddenCount} columnas ocultas</div>}
      </div>
    </div>
  );
});
