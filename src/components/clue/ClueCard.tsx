/**
 * 线索板卡片：玩家亲手摘录的「我的摘录」与档案里预先整理的「预置证据」。
 *
 * 设计文档 §3.2 / §4.2 / §4.3：
 * - 每条线索保留原始内容、来源、位置、发现时间和玩家备注；
 * - 「回到原文」把线索送回文献中的对应段落，证据不能脱离上下文；
 * - 卡片可拖到调查墙，拖拽数据同时写入 application/x-clue 与 text/plain；
 * - 状态只是帮助玩家整理，不是任务进度或评分。
 */
import { useEffect, useState, type DragEvent } from 'react';
import type { ArchiveDoc, Evidence, Excerpt, ExcerptStatus } from '../../types';
import {
  EXCERPT_STATUS_HINTS,
  EXCERPT_STATUS_LABELS,
  EXCERPT_STATUS_ORDER,
} from '../../lib/labels';
import { KindBadge } from '../ui/atoms';

/** 调查墙读取的拖拽 MIME；payload 形状与线索板、调查墙共享。 */
export const CLUE_DRAG_MIME = 'application/x-clue';

export interface ClueDragPayload {
  type: 'excerpt' | 'evidence';
  id: string;
}

function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '时间不详';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function writeClueDrag(
  event: DragEvent<HTMLElement>,
  payload: ClueDragPayload,
  plainText: string,
): void {
  const transfer = event.dataTransfer;
  if (!transfer) return;
  transfer.setData(CLUE_DRAG_MIME, JSON.stringify(payload));
  transfer.setData('text/plain', plainText);
  transfer.effectAllowed = 'copy';
}

/* ------------------------------------------------------------------ */
/* 我的摘录                                                            */
/* ------------------------------------------------------------------ */

export interface ExcerptCardProps {
  excerpt: Excerpt;
  archive?: ArchiveDoc;
  /** 该摘录在全部摘录里的时间序号（从 1 开始，最旧为 1） */
  sequence: number;
  pinned: boolean;
  onTrace: (archiveId: string, quote: string, block?: number) => void;
  onPin: (id: string) => void;
  onDelete: (id: string) => void;
  onStatusChange: (id: string, status: ExcerptStatus) => void;
  onSaveNote: (id: string, note: string) => void;
}

export function ExcerptCard({
  excerpt,
  archive,
  sequence,
  pinned,
  onTrace,
  onPin,
  onDelete,
  onStatusChange,
  onSaveNote,
}: ExcerptCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState(excerpt.note);

  // 备注由 store 保存；外部更新（例如撤销/重置）时同步回草稿。
  useEffect(() => {
    setNote(excerpt.note);
  }, [excerpt.note]);

  const sequenceLabel = `EXCERPT-${String(sequence).padStart(2, '0')}`;
  const archiveTitle = archive?.title ?? '未知档案';
  const yearLabel = archive?.yearLabel ?? '年份不详';
  const blockLabel = `译文第 ${Math.max(0, excerpt.anchor.block) + 1} 段`;
  const statusId = `excerpt-status-${excerpt.id}`;
  const noteId = `excerpt-note-${excerpt.id}`;
  const noteDirty = note !== excerpt.note;

  const saveNote = () => {
    if (noteDirty) onSaveNote(excerpt.id, note);
  };

  const handleDragStart = (event: DragEvent<HTMLElement>) => {
    writeClueDrag(event, { type: 'excerpt', id: excerpt.id }, excerpt.quote);
  };

  return (
    <article
      className={`clue-card clue-card--excerpt${pinned ? ' clue-card--pinned' : ''}`}
      data-testid={`excerpt-card-${excerpt.id}`}
      data-clue-kind="excerpt"
      data-clue-id={excerpt.id}
      draggable
      onDragStart={handleDragStart}
      aria-label={`${sequenceLabel}，摘录自 ${archiveTitle}`}
    >
      <div className="clue-card__top">
        <span className="clue-card__no" data-testid={`excerpt-number-${excerpt.id}`}>
          {sequenceLabel}
        </span>
        <span className="clue-card__time">收录于 {formatTimestamp(excerpt.createdAt)}</span>
      </div>

      <button
        type="button"
        className="clue-quote"
        aria-expanded={expanded}
        aria-label={`${expanded ? '收起' : '展开'}引文：${excerpt.quote.slice(0, 40)}`}
        title={expanded ? '收起引文' : '展开完整引文'}
        onClick={() => setExpanded((value) => !value)}
      >
        「{excerpt.quote}」
      </button>

      <p className="clue-card__source">
        <span className="clue-card__source-title">{archiveTitle}</span>
        <span aria-hidden="true"> · </span>
        <span>{yearLabel}</span>
        <span aria-hidden="true"> · </span>
        <span>{blockLabel}</span>
      </p>

      <div className="clue-card__status-row">
        <label className="clue-card__status-label" htmlFor={statusId}>
          证据状态
        </label>
        <select
          id={statusId}
          className="select clue-card__status"
          value={excerpt.status}
          data-testid={`excerpt-status-${excerpt.id}`}
          onChange={(event) =>
            onStatusChange(excerpt.id, event.target.value as ExcerptStatus)
          }
        >
          {EXCERPT_STATUS_ORDER.map((status) => (
            <option key={status} value={status}>
              {EXCERPT_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </div>
      <p className="clue-card__status-hint">{EXCERPT_STATUS_HINTS[excerpt.status]}</p>

      <label className="visually-hidden" htmlFor={noteId}>
        摘录备注
      </label>
      <textarea
        id={noteId}
        className="textarea clue-card__note"
        value={note}
        rows={2}
        placeholder="写下你的备注：它和哪条材料矛盾？还需要核对什么？"
        data-testid={`excerpt-note-${excerpt.id}`}
        onChange={(event) => setNote(event.target.value)}
        onBlur={saveNote}
      />
      <div className="clue-card__note-actions">
        <button
          type="button"
          className="btn btn--small"
          data-testid={`save-note-${excerpt.id}`}
          disabled={!noteDirty}
          onClick={saveNote}
        >
          保存备注
        </button>
      </div>

      <div className="clue-card__actions">
        <button
          type="button"
          className="btn btn--small"
          data-testid={`trace-excerpt-${excerpt.id}`}
          aria-label={`回到原文：${archiveTitle}，${blockLabel}`}
          onClick={() => onTrace(excerpt.archiveId, excerpt.quote, excerpt.anchor.block)}
        >
          回到原文
        </button>
        <button
          type="button"
          className="btn btn--small"
          data-testid={`pin-excerpt-${excerpt.id}`}
          disabled={pinned}
          title={pinned ? '这条摘录已经在调查墙上' : '把这条摘录放到调查墙，之后可以在墙上建立连接'}
          onClick={() => onPin(excerpt.id)}
        >
          {pinned ? '已在墙上' : '钉到调查墙'}
        </button>

        {confirming ? (
          <div className="clue-card__confirm" role="group" aria-label="确认删除这条摘录">
            <span className="clue-card__confirm-text">确定删除这条摘录？</span>
            <button
              type="button"
              className="btn btn--small btn--danger"
              data-testid={`confirm-delete-${excerpt.id}`}
              onClick={() => onDelete(excerpt.id)}
            >
              确定删除
            </button>
            <button
              type="button"
              className="btn btn--small"
              data-testid={`cancel-delete-${excerpt.id}`}
              onClick={() => setConfirming(false)}
            >
              取消
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn--small btn--danger"
            data-testid={`delete-excerpt-${excerpt.id}`}
            aria-label={`删除摘录 ${sequenceLabel}`}
            onClick={() => setConfirming(true)}
          >
            删除
          </button>
        )}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* 预置证据                                                            */
/* ------------------------------------------------------------------ */

export interface EvidenceCardProps {
  evidence: Evidence;
  archive?: ArchiveDoc;
  pinned: boolean;
  onTrace: (archiveId: string, quote: string, block?: number) => void;
  onPin: (id: string) => void;
}

export function EvidenceCard({
  evidence,
  archive,
  pinned,
  onTrace,
  onPin,
}: EvidenceCardProps) {
  const archiveTitle = archive?.title ?? '未知档案';
  const yearLabel = archive?.yearLabel ?? '年份不详';

  const handleDragStart = (event: DragEvent<HTMLElement>) => {
    writeClueDrag(event, { type: 'evidence', id: evidence.id }, evidence.quote);
  };

  return (
    <article
      className={`clue-card clue-card--evidence${pinned ? ' clue-card--pinned' : ''}`}
      data-testid={`evidence-card-${evidence.id}`}
      data-clue-kind="evidence"
      data-clue-id={evidence.id}
      draggable
      onDragStart={handleDragStart}
      aria-label={`预置证据：${evidence.label}`}
    >
      <div className="clue-card__top">
        <span className="clue-card__evidence-head">
          <KindBadge kind={evidence.kind} />
          <span className="clue-card__evidence-label">{evidence.label}</span>
        </span>
      </div>

      <p className="clue-card__statement">{evidence.statement}</p>
      <blockquote className="clue-card__quote">「{evidence.quote}」</blockquote>

      <p className="clue-card__source">
        <span className="clue-card__source-title">{archiveTitle}</span>
        <span aria-hidden="true"> · </span>
        <span>{yearLabel}</span>
      </p>

      <div className="clue-card__actions">
        <button
          type="button"
          className="btn btn--small"
          data-testid={`trace-evidence-${evidence.id}`}
          aria-label={`回到原文：${archiveTitle}`}
          onClick={() => onTrace(evidence.archiveId, evidence.quote)}
        >
          回到原文
        </button>
        <button
          type="button"
          className="btn btn--small"
          data-testid={`pin-evidence-${evidence.id}`}
          disabled={pinned}
          title={pinned ? '这条证据已经在调查墙上' : '把这条证据放到调查墙，之后可以在墙上建立连接'}
          onClick={() => onPin(evidence.id)}
        >
          {pinned ? '已在墙上' : '钉到调查墙'}
        </button>
      </div>
    </article>
  );
}

export default ExcerptCard;
