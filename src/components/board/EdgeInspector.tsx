/**
 * 边检查器：点击一条连接线后出现，可改关系、写备注、删除连接。
 * 浮在画布右上角，不遮挡右侧面板。
 */
import { useEffect, useState } from 'react';
import type { BoardEdge, RelationKind } from '../../types';
import { RELATION_MAP } from '../../lib/labels';
import { RelationOptions } from './RelationPicker';

export interface EdgeInspectorProps {
  edge: BoardEdge;
  sourceLabel: string;
  targetLabel: string;
  onClose: () => void;
  onPickRelation: (relation: RelationKind) => void;
  onUpdateNote: (note: string) => void;
  onDelete: () => void;
}

export function EdgeInspector({
  edge,
  sourceLabel,
  targetLabel,
  onClose,
  onPickRelation,
  onUpdateNote,
  onDelete,
}: EdgeInspectorProps) {
  const [draftNote, setDraftNote] = useState(edge.note ?? '');

  useEffect(() => {
    setDraftNote(edge.note ?? '');
  }, [edge.id, edge.note]);

  const commitNote = () => {
    const next = draftNote.trim();
    if (next !== (edge.note ?? '')) onUpdateNote(next);
  };

  const meta = RELATION_MAP[edge.relation];

  return (
    <div className="board-float edge-inspector" data-testid="edge-inspector">
      <div className="edge-inspector__head">
        <h3 className="board-float__title">连接</h3>
        <button
          type="button"
          className="btn btn--ghost btn--small"
          aria-label="关闭关系检查器"
          onClick={onClose}
        >
          ✕
        </button>
      </div>

      <div className="edge-inspector__ends">
        <span className="edge-inspector__endpoint" title={sourceLabel}>
          {sourceLabel}
        </span>
        <span className="edge-inspector__arrow" aria-hidden="true">
          →
        </span>
        <span className="edge-inspector__endpoint" title={targetLabel}>
          {targetLabel}
        </span>
      </div>

      <p className="small muted edge-inspector__current">
        当前关系：<strong style={{ color: meta.color }}>{meta.label}</strong> —— {meta.description}
      </p>

      <RelationOptions
        value={edge.relation}
        testIdPrefix="edge-relation-option-"
        onPick={onPickRelation}
      />

      <label className="field edge-inspector__note">
        <span>关系备注</span>
        <textarea
          className="textarea"
          aria-label="关系备注"
          value={draftNote}
          placeholder="为什么这样连接？这条关系成立的条件是什么？"
          onChange={(event) => setDraftNote(event.target.value)}
          onBlur={commitNote}
        />
      </label>

      <div className="edge-inspector__actions">
        <button type="button" className="btn btn--small" onClick={commitNote}>
          保存备注
        </button>
        <button type="button" className="btn btn--small btn--danger" onClick={onDelete}>
          删除这条关系
        </button>
      </div>
    </div>
  );
}
