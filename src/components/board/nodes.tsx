/**
 * 调查墙的四种自定义节点（React Flow v12）。
 *
 * 节点本身不持有持久状态：内容来自 boardModel 由 store 派生，
 * 交互（固定 / 移除 / 编辑笔记）直接调用 gameStore 的 action。
 */
import { useEffect, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { KindBadge, PersonChip } from '../ui/atoms';
import { NOTE_KIND_LABELS } from '../../lib/labels';
import { useGameStore } from '../../store/gameStore';
import {
  cx,
  hypothesisStatusLabel,
  shortYearLabel,
  truncate,
  type ArchiveFlowNode,
  type EvidenceFlowNode,
  type HypothesisFlowNode,
  type NoteFlowNode,
} from './boardModel';
import { ExcerptNode } from './ExcerptNode';

/* ------------------------------------------------------------------ */
/* 证据卡片：像一张钉在墙上的实验记录 / 论文摘录                          */
/* ------------------------------------------------------------------ */

export function EvidenceNode({ id, data, selected }: NodeProps<EvidenceFlowNode>) {
  const toggleItemPinned = useGameStore((s) => s.toggleItemPinned);
  const removeItem = useGameStore((s) => s.removeItem);
  const { evidence, sourceTitle, sourceYear, relationCount, pinned } = data;

  return (
    <div
      className={cx('board-node', 'board-node--evidence', selected && 'is-selected', pinned && 'is-pinned')}
      data-testid={`evidence-node-${id}`}
      data-pinned={pinned ? 'true' : 'false'}
    >
      <Handle type="target" position={Position.Left} className="board-node__handle" />
      <div className="board-node__top">
        <KindBadge kind={evidence.kind} />
        <div className="board-node__actions nodrag nopan">
          <button
            type="button"
            className={cx('board-node__action', pinned && 'is-active')}
            title={pinned ? '取消固定（恢复拖动）' : '固定这张卡片'}
            aria-label={pinned ? '取消固定证据卡片' : '固定证据卡片'}
            aria-pressed={pinned}
            onClick={(event) => {
              event.stopPropagation();
              toggleItemPinned(id);
            }}
          >
            {pinned ? '📌' : '📍'}
          </button>
          <button
            type="button"
            className="board-node__action board-node__action--danger"
            title="从墙上移除"
            aria-label="从墙上移除这条证据"
            onClick={(event) => {
              event.stopPropagation();
              removeItem(id);
            }}
          >
            ✕
          </button>
        </div>
      </div>

      <h3 className="board-node__label">{evidence.label}</h3>
      <p className="board-node__statement">{truncate(evidence.statement, 74)}</p>

      {evidence.quote && (
        <blockquote className="board-node__quote">「{truncate(evidence.quote, 46)}」</blockquote>
      )}

      <div className="board-node__meta">
        <span className="board-node__source" title={`来源：${sourceTitle}`}>
          {truncate(sourceTitle, 22)}
        </span>
      </div>

      <div className="board-node__foot">
        <span className="board-node__foot-left">
          {evidence.personIds[0] && (
            <PersonChip personId={evidence.personIds[0]} />
          )}
          <span className="chip chip--static">{relationCount} 关系</span>
        </span>
        <span className="board-node__year" title={sourceYear}>
          {shortYearLabel(sourceYear)}
        </span>
      </div>

      <Handle type="source" position={Position.Right} className="board-node__handle" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 假设卡片：深色标签纸，和证据明显区分                                  */
/* ------------------------------------------------------------------ */

export function HypothesisNode({ id, data, selected }: NodeProps<HypothesisFlowNode>) {
  const { hypothesis, tally } = data;

  return (
    <div
      className={cx(
        'board-node',
        'board-node--hypothesis',
        `board-node--status-${hypothesis.status}`,
        selected && 'is-selected',
      )}
      data-testid={`hypothesis-node-${id}`}
      data-status={hypothesis.status}
    >
      <Handle type="target" position={Position.Left} className="board-node__handle" />
      <div className="board-node__top">
        <span className="board-node__kicker">假设</span>
        <span className={cx('hypothesis-status', `hypothesis-status--${hypothesis.status}`)}>
          {hypothesisStatusLabel(hypothesis.status)}
        </span>
      </div>

      <h3 className="board-node__label">{hypothesis.title || '未命名假设'}</h3>
      <p className="board-node__statement">
        {hypothesis.statement ? truncate(hypothesis.statement, 96) : '（尚未写下内容）'}
      </p>

      <div className="hypothesis-tally">
        <span className="tally tally--supports">支持 {tally.supports}</span>
        <span className="tally tally--refutes">反驳 {tally.refutes}</span>
        <span className="tally">关系 {tally.total}</span>
      </div>

      {hypothesis.revisions.length > 0 && (
        <div className="board-node__revisions">已修正 {hypothesis.revisions.length} 次 · 历史保留</div>
      )}

      <Handle type="source" position={Position.Right} className="board-node__handle" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 笔记卡片：便签纸，点击正文即可编辑                                    */
/* ------------------------------------------------------------------ */

export function NoteNode({ id, data, selected }: NodeProps<NoteFlowNode>) {
  const updateNote = useGameStore((s) => s.updateNote);
  const deleteNote = useGameStore((s) => s.deleteNote);
  const { note } = data;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.text);

  useEffect(() => {
    if (!editing) setDraft(note.text);
  }, [note.text, editing]);

  const commit = () => {
    const next = draft.trim();
    if (next !== note.text) updateNote(note.id, { text: next });
    setEditing(false);
  };

  return (
    <div
      className={cx('board-node', 'board-node--note', selected && 'is-selected')}
      data-testid={`note-node-${id}`}
    >
      <Handle type="target" position={Position.Left} className="board-node__handle" />
      <div className="board-node__top">
        <span className="board-node__kicker board-node__kicker--note">
          {NOTE_KIND_LABELS[note.kind]}
        </span>
        <div className="board-node__actions nodrag nopan">
          {!editing && (
            <button
              type="button"
              className="board-node__action"
              title="编辑这段笔记"
              aria-label="编辑笔记"
              onClick={(event) => {
                event.stopPropagation();
                setEditing(true);
              }}
            >
              ✎
            </button>
          )}
          <button
            type="button"
            className="board-node__action board-node__action--danger"
            title="删除这条笔记"
            aria-label="删除笔记"
            onClick={(event) => {
              event.stopPropagation();
              deleteNote(note.id);
            }}
          >
            ✕
          </button>
        </div>
      </div>

      {editing ? (
        <textarea
          className="textarea board-node__note-input nodrag nopan"
          aria-label="笔记内容"
          autoFocus
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setDraft(note.text);
              setEditing(false);
            }
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              commit();
            }
          }}
        />
      ) : (
        <p
          className="board-node__note-text"
          title="点击编辑"
          onClick={(event) => {
            event.stopPropagation();
            setEditing(true);
          }}
        >
          {note.text ? truncate(note.text, 92) : '（空白笔记，点击写下内容）'}
        </p>
      )}

      <div className="board-node__foot">
        <span className="chip chip--static">{note.resolved ? '已解决' : '待整理'}</span>
        <span className="board-node__year">点击正文可编辑</span>
      </div>

      <Handle type="source" position={Position.Right} className="board-node__handle" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 档案卡片：整份档案钉在墙上                                            */
/* ------------------------------------------------------------------ */

export function ArchiveNode({ id, data, selected }: NodeProps<ArchiveFlowNode>) {
  const removeItem = useGameStore((s) => s.removeItem);
  const toggleItemPinned = useGameStore((s) => s.toggleItemPinned);
  const { archive, authorName, archiveKindLabel, evidenceCount } = data;

  return (
    <div
      className={cx('board-node', 'board-node--archive', selected && 'is-selected')}
      data-testid={`archive-node-${id}`}
    >
      <Handle type="target" position={Position.Left} className="board-node__handle" />
      <div className="board-node__top">
        <span className="board-node__kicker board-node__kicker--archive">档案</span>
        <div className="board-node__actions nodrag nopan">
          <button
            type="button"
            className="board-node__action board-node__action--danger"
            title="从墙上移除"
            aria-label="从墙上移除这份档案"
            onClick={(event) => {
              event.stopPropagation();
              removeItem(id);
            }}
          >
            ✕
          </button>
        </div>
      </div>

      <h3 className="board-node__label">{archive.title}</h3>
      {archive.titleOriginal && (
        <p className="board-node__statement board-node__statement--latin">{archive.titleOriginal}</p>
      )}
      <div className="board-node__meta">
        <span className="board-node__source" title={`${archive.yearLabel} · ${authorName}`}>
          {shortYearLabel(archive.yearLabel)} · {authorName}
        </span>
      </div>
      <div className="board-node__foot">
        <span className="chip chip--static">{archiveKindLabel}</span>
        <span className="board-node__year">证据 {evidenceCount} 条</span>
      </div>

      <Handle type="source" position={Position.Right} className="board-node__handle" />
    </div>
  );
}

/** 传给 <ReactFlow nodeTypes>：必须是模块级常量，避免每次渲染换组件类型。 */
export const nodeTypes = {
  evidence: EvidenceNode,
  hypothesis: HypothesisNode,
  note: NoteNode,
  archive: ArchiveNode,
  excerpt: ExcerptNode,
};
