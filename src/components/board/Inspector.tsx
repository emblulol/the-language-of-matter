/**
 * 选中对象的检视面板，以及双击卡片时的全文弹层。
 *
 * 证据的检视要能回答：这条材料到底说了什么、来自哪里、谁报告/主张的、
 * 关联到什么理论/实验、还有哪些相关证据（设计文档 §6.2、§7）。
 */
import { useEffect, useState } from 'react';
import type { BoardItem, Evidence, Excerpt, ExcerptStatus } from '../../types';
import {
  archiveById,
  authorNameOf,
  evidenceById,
  experimentById,
  personById,
  theoryById,
} from '../../data';
import {
  AUTHENTICITY_LABELS,
  ARCHIVE_KIND_LABELS,
  EXCERPT_STATUS_HINTS,
  EXCERPT_STATUS_LABELS,
  EXCERPT_STATUS_ORDER,
  HYPOTHESIS_STATUS_LABELS,
  NOTE_KIND_LABELS,
} from '../../lib/labels';
import { hypothesisTally } from '../../lib/selectors';
import { useGameStore } from '../../store/gameStore';
import { EmptyState, KindBadge, Modal, PersonChip, RelationBadge } from '../ui/atoms';
import {
  BOARD_ITEM_KIND_LABELS,
  cx,
  describeItemRelations,
  excerptAnchorLabel,
  formatTimestamp,
  itemDisplayName,
  truncate,
  type BoardState,
} from './boardModel';

export interface InspectorProps {
  state: BoardState;
  selectedItemId: string | null;
  onTogglePinned: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
  onFocusItem: (itemId: string) => void;
}

/** 右侧栏里的检视区。没有选中对象时给出明确提示，而不是留空。 */
export function Inspector({
  state,
  selectedItemId,
  onTogglePinned,
  onRemoveItem,
  onFocusItem,
}: InspectorProps) {
  const item = selectedItemId ? state.items[selectedItemId] : undefined;

  return (
    <section className="board-panel board-panel--inspector" data-testid="inspector">
      <div className="board-panel__head">
        <h3 className="board-panel__title">检视</h3>
        {item && <span className="chip chip--static">{BOARD_ITEM_KIND_LABELS[item.kind]}</span>}
      </div>

      {!item ? (
        <EmptyState
          title="未选中任何对象"
          hint="点击墙上的卡片查看全文与关联；点击连接线可以修改关系与备注。"
        />
      ) : (
        <div className="inspector">
          <ItemDetail state={state} item={item} onFocusItem={onFocusItem} />

          <div className="inspector__actions">
            <button type="button" className="btn btn--small" onClick={() => onTogglePinned(item.id)}>
              {item.pinned ? '取消固定' : '固定卡片'}
            </button>
            {item.kind === 'hypothesis' ? (
              <span className="small muted">
                假设不会被删除；请在下方假设面板中把它标记为「已放弃」。
              </span>
            ) : (
              <button
                type="button"
                className="btn btn--small btn--danger"
                onClick={() => onRemoveItem(item.id)}
              >
                {item.kind === 'note' ? '删除笔记' : '从墙上移除'}
              </button>
            )}
          </div>

          <ConnectedRelations state={state} itemId={item.id} onFocusItem={onFocusItem} />
        </div>
      )}
    </section>
  );
}

function EvidenceDetail({
  evidence,
  onFocusItem,
}: {
  evidence: Evidence;
  onFocusItem?: (itemId: string) => void;
}) {
  const archive = archiveById(evidence.archiveId);
  const experiment = evidence.experimentIds.map((id) => experimentById(id)).find(Boolean);
  const theories = evidence.theoryIds.map((id) => theoryById(id)).filter(Boolean);
  const crossLinks = (evidence.crossLinks ?? [])
    .map((id) => ({ id, evidence: evidenceById(id) }))
    .filter((entry): entry is { id: string; evidence: Evidence } => Boolean(entry.evidence));

  return (
    <div className="inspector__detail">
      <div className="inspector__row">
        <KindBadge kind={evidence.kind} showDescription />
        {archive && (
          <span className="chip chip--static" title="文本层次（设计文档 §11.3）">
            {AUTHENTICITY_LABELS[archive.source.authenticity]}
          </span>
        )}
      </div>

      <h4 className="inspector__title">{evidence.label}</h4>
      <p className="inspector__statement">{evidence.statement}</p>

      {evidence.quote && (
        <blockquote className="inspector__quote">「{evidence.quote}」</blockquote>
      )}

      {archive && (
        <dl className="inspector__source">
          <div>
            <dt>来源档案</dt>
            <dd>{archive.title}</dd>
          </div>
          <div>
            <dt>年份</dt>
            <dd>{archive.yearLabel}</dd>
          </div>
          <div>
            <dt>作者</dt>
            <dd>{authorNameOf(archive)}</dd>
          </div>
          <div>
            <dt>出处</dt>
            <dd className="small">{archive.source.citation}</dd>
          </div>
        </dl>
      )}

      <div className="inspector__group">
        <span className="section-title">相关人物</span>
        <div className="inspector__chips">
          {evidence.personIds.map((personId) => (
            <PersonChip key={personId} personId={personId} />
          ))}
        </div>
      </div>

      {theories.length > 0 && (
        <div className="inspector__group">
          <span className="section-title">相关理论</span>
          <ul className="inspector__theory-list">
            {theories.map((theory) => (
              <li key={theory!.id}>
                <span className="tag">{theory!.name}</span>{' '}
                <span className="small muted">
                  {theory!.status === 'modern' ? '现代解释' : '历史理论'} · {theory!.yearLabel}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {experiment && (
        <div className="inspector__group">
          <span className="section-title">相关实验</span>
          <p className="small">
            {experiment.title}（{experiment.yearLabel}）
          </p>
          <p className="small muted">{truncate(experiment.observations.join('；'), 120)}</p>
        </div>
      )}

      {crossLinks.length > 0 && (
        <div className="inspector__group">
          <span className="section-title">相关证据</span>
          <ul className="inspector__crosslinks">
            {crossLinks.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => onFocusItem?.(entry.id)}
                >
                  {entry.evidence.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** 摘录的检视：全文、来源、段落位置、状态与玩家备注（可直接编辑）。 */
function ExcerptDetail({ excerpt }: { excerpt: Excerpt }) {
  const updateExcerpt = useGameStore((s) => s.updateExcerpt);
  const requestTrace = useGameStore((s) => s.requestTrace);
  const [draftNote, setDraftNote] = useState(excerpt.note);

  useEffect(() => {
    setDraftNote(excerpt.note);
  }, [excerpt.id, excerpt.note]);

  const archive = archiveById(excerpt.archiveId);
  const commitNote = () => {
    const next = draftNote.trim();
    if (next !== excerpt.note) updateExcerpt(excerpt.id, { note: next });
  };

  return (
    <div className="inspector__detail" data-testid="excerpt-inspector">
      <div className="inspector__row">
        <span className="board-node__kicker board-node__kicker--excerpt">摘录</span>
        <span
          className={cx('excerpt-status', `excerpt-status--${excerpt.status}`)}
          title={EXCERPT_STATUS_HINTS[excerpt.status]}
        >
          {EXCERPT_STATUS_LABELS[excerpt.status]}
        </span>
        <span className="chip chip--static">{excerptAnchorLabel(excerpt.anchor)}</span>
      </div>

      <blockquote className="inspector__quote inspector__quote--excerpt">
        「{excerpt.quote}」
      </blockquote>

      <dl className="inspector__source">
        <div>
          <dt>来源档案</dt>
          <dd>{archive?.title ?? '未知档案'}</dd>
        </div>
        <div>
          <dt>段落位置</dt>
          <dd>{excerptAnchorLabel(excerpt.anchor)}</dd>
        </div>
        <div>
          <dt>摘录时间</dt>
          <dd>{formatTimestamp(excerpt.createdAt)}</dd>
        </div>
      </dl>

      {excerpt.context && (
        <p className="small muted inspector__excerpt-context">
          {truncate(excerpt.context, 140)}
        </p>
      )}

      <div className="inspector__group">
        <label className="section-title" htmlFor={`excerpt-status-${excerpt.id}`}>
          状态
        </label>
        <select
          id={`excerpt-status-${excerpt.id}`}
          className="select"
          aria-label="摘录状态"
          value={excerpt.status}
          onChange={(event) =>
            updateExcerpt(excerpt.id, { status: event.target.value as ExcerptStatus })
          }
        >
          {EXCERPT_STATUS_ORDER.map((status) => (
            <option key={status} value={status}>
              {EXCERPT_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <p className="small muted">{EXCERPT_STATUS_HINTS[excerpt.status]}</p>
      </div>

      <div className="inspector__group">
        <label className="section-title" htmlFor={`excerpt-note-${excerpt.id}`}>
          我的备注
        </label>
        <textarea
          id={`excerpt-note-${excerpt.id}`}
          className="textarea inspector__excerpt-note"
          aria-label="摘录备注"
          placeholder="这段文字让你想到什么？它和哪条证据矛盾？"
          value={draftNote}
          onChange={(event) => setDraftNote(event.target.value)}
          onBlur={commitNote}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              commitNote();
            }
          }}
        />
        <div className="inspector__row">
          <button type="button" className="btn btn--small" onClick={commitNote}>
            保存备注
          </button>
          <button
            type="button"
            className="btn btn--small"
            onClick={() => requestTrace(excerpt.archiveId, excerpt.quote, excerpt.anchor.block)}
          >
            回到原文
          </button>
        </div>
      </div>
    </div>
  );
}

function ItemDetail({
  state,
  item,
  onFocusItem,
}: {
  state: BoardState;
  item: BoardItem;
  onFocusItem?: (itemId: string) => void;
}) {
  if (item.kind === 'evidence') {
    const evidence = evidenceById(item.refId ?? item.id);
    if (!evidence) return <EmptyState title="找不到这条证据的内容" />;
    return <EvidenceDetail evidence={evidence} onFocusItem={onFocusItem} />;
  }

  if (item.kind === 'hypothesis') {
    const hypothesis = state.hypotheses[item.refId ?? item.id];
    if (!hypothesis) return <EmptyState title="找不到这个假设" />;
    const tally = hypothesisTally(state, hypothesis.id);
    return (
      <div className="inspector__detail">
        <div className="inspector__row">
          <span className={`hypothesis-status hypothesis-status--${hypothesis.status}`}>
            {HYPOTHESIS_STATUS_LABELS[hypothesis.status]}
          </span>
          <span className="tally tally--supports">支持 {tally.supports}</span>
          <span className="tally tally--refutes">反驳 {tally.refutes}</span>
        </div>
        <h4 className="inspector__title">{hypothesis.title}</h4>
        <p className="inspector__statement">
          {hypothesis.statement || '（还没有写下假设内容）'}
        </p>
        <p className="small muted">
          建立于 {formatTimestamp(hypothesis.createdAt)} · 更新于{' '}
          {formatTimestamp(hypothesis.updatedAt)}
          {hypothesis.revisions.length > 0 && ` · 已修正 ${hypothesis.revisions.length} 次`}
        </p>
      </div>
    );
  }

  if (item.kind === 'note') {
    const note = state.notes[item.refId ?? item.id];
    if (!note) return <EmptyState title="找不到这条笔记" />;
    return (
      <div className="inspector__detail">
        <div className="inspector__row">
          <span className="chip chip--static">{NOTE_KIND_LABELS[note.kind]}</span>
          <span className="chip chip--static">{note.resolved ? '已解决' : '待整理'}</span>
        </div>
        <p className="inspector__statement">{note.text || '（空白笔记）'}</p>
        <p className="small muted">记于 {formatTimestamp(note.createdAt)}。在画布上点击正文即可编辑。</p>
      </div>
    );
  }

  if (item.kind === 'excerpt') {
    const excerpt = state.excerpts[item.refId ?? item.id];
    if (!excerpt) return <EmptyState title="找不到这条摘录" />;
    return <ExcerptDetail excerpt={excerpt} />;
  }

  const archive = archiveById(item.refId ?? item.id.replace(/^archive:/, ''));
  if (!archive) return <EmptyState title="找不到这份档案" />;
  return (
    <div className="inspector__detail">
      <div className="inspector__row">
        <span className="chip chip--static">{ARCHIVE_KIND_LABELS[archive.kind]}</span>
        <span className="chip chip--static">{archive.yearLabel}</span>
      </div>
      <h4 className="inspector__title">{archive.title}</h4>
      {archive.titleOriginal && (
        <p className="small muted inspector__original">{archive.titleOriginal}</p>
      )}
      <p className="inspector__statement">{archive.summary}</p>
      <dl className="inspector__source">
        <div>
          <dt>作者</dt>
          <dd>{authorNameOf(archive)}</dd>
        </div>
        <div>
          <dt>地点</dt>
          <dd>{archive.place ?? '不详'}</dd>
        </div>
        <div>
          <dt>可提取证据</dt>
          <dd>{archive.evidenceIds.length} 条</dd>
        </div>
      </dl>
      <p className="small muted">{archive.context}</p>
    </div>
  );
}

function ConnectedRelations({
  state,
  itemId,
  onFocusItem,
}: {
  state: BoardState;
  itemId: string;
  onFocusItem: (itemId: string) => void;
}) {
  const links = describeItemRelations(state, itemId);
  if (links.length === 0) return null;

  return (
    <div className="inspector__relations">
      <span className="section-title">关系（{links.length}）</span>
      <ul className="hypothesis-links">
        {links.map((link) => (
          <li key={link.edgeId}>
            <button
              type="button"
              className="hypothesis-link"
              title={link.note || '点击定位到对方卡片'}
              onClick={() => onFocusItem(link.otherId)}
            >
              <RelationBadge relation={link.relation} />
              <span className="hypothesis-link__label">{link.otherLabel}</span>
              <span className="hypothesis-link__direction">
                {link.direction === 'out' ? '本卡→对方' : '对方→本卡'}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 双击卡片时的全文弹层（与右侧检视共用同一份内容）。 */
export function ItemDetailModal({
  state,
  itemId,
  onClose,
  onFocusItem,
}: {
  state: BoardState;
  itemId: string;
  onClose: () => void;
  onFocusItem: (itemId: string) => void;
}) {
  const item = state.items[itemId];
  if (!item) return null;

  return (
    <Modal
      title={`${BOARD_ITEM_KIND_LABELS[item.kind]}全文`}
      subtitle={itemDisplayName(state, item.id, 48)}
      label="对象全文"
      wide
      onClose={onClose}
    >
      <div data-testid="item-detail">
        <ItemDetail state={state} item={item} onFocusItem={onFocusItem} />
        <p className="small muted">按 ESC 或点击遮罩关闭。</p>
      </div>
    </Modal>
  );
}
