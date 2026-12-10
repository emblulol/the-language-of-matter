/**
 * 档案室右栏：证据提取面板。
 *
 * 每条证据先「提取」，再「钉到调查墙」；两者是分开的动作，
 * 对应设计文档 §7.1：观察、解释与后世评价是不同层次的东西，不能混为结论。
 */
import { useEffect, useRef } from 'react';
import type { ArchiveDoc, BoardItem, Evidence } from '../../types';
import { evidenceById } from '../../data';
import { useGameStore } from '../../store/gameStore';
import { EmptyState, KindBadge } from '../ui/atoms';
import ArchiveDetailCard from './ArchiveDetailCard';
import type { ArchiveDetail } from './shared';

export interface EvidenceRailProps {
  doc: ArchiveDoc | null;
  evidence: Evidence[];
  extractedIds: ReadonlySet<string>;
  items: Record<string, BoardItem>;
  focusEvidenceId: string | null;
  detail: ArchiveDetail | null;
  /**
   * 右栏当前是否可交互。窄屏（<1180px）抽屉关闭时为 false：
   * 面板仍在 DOM 中（CSS 只做位移动画），必须加 inert 才能把它移出 Tab 顺序。
   */
  interactive: boolean;
  onCloseDetail: () => void;
  onOpenArchive: (archiveId: string) => void;
  onExtract: (evidenceId: string) => void;
  onPin: (evidenceId: string) => void;
  onJumpToEvidence: (archiveId: string, evidenceId: string) => void;
}

interface EvidenceCardProps {
  evidence: Evidence;
  extracted: boolean;
  pinned: boolean;
  focused: boolean;
  onExtract: (evidenceId: string) => void;
  onPin: (evidenceId: string) => void;
  onJumpToEvidence: (archiveId: string, evidenceId: string) => void;
  /** 回到这条引文在原文中的位置（来源追溯） */
  onTrace: (archiveId: string, quote: string) => void;
}

function EvidenceCard({
  evidence,
  extracted,
  pinned,
  focused,
  onExtract,
  onPin,
  onJumpToEvidence,
  onTrace,
}: EvidenceCardProps) {
  const crossLinks = (evidence.crossLinks ?? [])
    .map((id) => evidenceById(id))
    .filter((linked): linked is Evidence => linked !== undefined);

  const stateClass = pinned
    ? ' evidence-card--pinned'
    : extracted
      ? ' evidence-card--extracted'
      : '';

  let action;
  if (!extracted) {
    action = (
      <button
        type="button"
        className="btn btn--small btn--primary"
        data-testid={`extract-${evidence.id}`}
        onClick={() => onExtract(evidence.id)}
      >
        提取
      </button>
    );
  } else if (!pinned) {
    action = (
      <button
        type="button"
        className="btn btn--small"
        data-testid={`pin-${evidence.id}`}
        onClick={() => onPin(evidence.id)}
        title="把这条证据放到调查墙，之后可以在墙上建立连接"
      >
        钉到调查墙
      </button>
    );
  } else {
    action = (
      <button
        type="button"
        className="btn btn--small"
        data-testid={`pin-${evidence.id}`}
        disabled
        title="这条证据已经在调查墙上"
      >
        已在调查墙上
      </button>
    );
  }

  return (
    <article
      className={`evidence-card${stateClass}${focused ? ' evidence-card--focus' : ''}`}
      data-evidence-id={evidence.id}
      data-testid={`evidence-card-${evidence.id}`}
    >
      <div className="evidence-card__head">
        <KindBadge kind={evidence.kind} />
        <span className="evidence-card__label">{evidence.label}</span>
      </div>
      <p className="evidence-card__statement">{evidence.statement}</p>
      <blockquote className="evidence-card__quote">「{evidence.quote}」</blockquote>
      <div className="evidence-card__trace-row">
        <button
          type="button"
          className="evidence-card__trace"
          data-testid={`trace-${evidence.id}`}
          onClick={() => onTrace(evidence.archiveId, evidence.quote)}
          title="回到这段引文在原文中的位置"
        >
          回到原文
        </button>
      </div>
      {crossLinks.length > 0 && (
        <div className="evidence-card__cross">
          <span className="muted small">相关：</span>
          {crossLinks.map((linked) => (
            <button
              key={linked.id}
              type="button"
              className="chip evidence-card__cross-link"
              onClick={() => onJumpToEvidence(linked.archiveId, linked.id)}
              title={linked.statement}
            >
              {linked.label}
            </button>
          ))}
        </div>
      )}
      <div className="evidence-card__actions">
        <span className={`evidence-card__status${pinned ? ' evidence-card__status--pinned' : ''}`}>
          {pinned ? '已上墙' : extracted ? '已提取' : '未提取'}
        </span>
        {action}
      </div>
    </article>
  );
}

export function EvidenceRail({
  doc,
  evidence,
  extractedIds,
  items,
  focusEvidenceId,
  detail,
  interactive,
  onCloseDetail,
  onOpenArchive,
  onExtract,
  onPin,
  onJumpToEvidence,
}: EvidenceRailProps) {
  const asideRef = useRef<HTMLElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  /** 来源追溯：把引文请求交给阅读区定位（同一 store，不经过本地状态） */
  const requestTrace = useGameStore((state) => state.requestTrace);

  // 窄屏抽屉收起时，面板视觉上移出屏幕但仍在 DOM 里：
  // 用 inert 把它的按钮/输入彻底移出 Tab 顺序与无障碍树，展开时再恢复。
  useEffect(() => {
    const rail = asideRef.current;
    if (!rail) return;
    if (interactive) {
      rail.removeAttribute('inert');
      rail.removeAttribute('aria-hidden');
    } else {
      rail.setAttribute('inert', '');
      rail.setAttribute('aria-hidden', 'true');
    }
  }, [interactive]);

  useEffect(() => {
    if (!focusEvidenceId) return;
    const container = bodyRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(
      `[data-evidence-id="${focusEvidenceId}"]`,
    );
    // jsdom 不实现 scrollIntoView；只在真实浏览器里滚动
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ block: 'nearest' });
    }
  }, [focusEvidenceId, doc?.id]);

  const extractedCount = evidence.filter((item) => extractedIds.has(item.id)).length;
  const pinnedCount = evidence.filter((item) => Boolean(items[item.id])).length;

  return (
    <aside className="archive-rail" id="archive-rail" aria-label="证据提取面板" ref={asideRef}>
      <header className="archive-rail__head">
        <div className="section-title">
          <span>证据提取</span>
          <span className="archive-rail__count" data-testid="extracted-count">
            已提取 {extractedCount} / {evidence.length}
          </span>
        </div>
        <p className="notice archive-rail__notice">
          证据不等于结论：观察、解释与后世评价是三层不同的东西。
        </p>
        {pinnedCount > 0 && (
          <p className="archive-rail__sub small muted">
            其中 {pinnedCount} 条已钉到调查墙，可在调查墙继续连接与批注。
          </p>
        )}
      </header>

      <div className="archive-rail__body scroll" ref={bodyRef}>
        {detail && (
          <ArchiveDetailCard detail={detail} onClose={onCloseDetail} onOpenArchive={onOpenArchive} />
        )}

        {!doc ? (
          <EmptyState title="没有可提取的证据" hint="先选择一份档案。" />
        ) : evidence.length === 0 ? (
          <EmptyState
            title="这份档案没有可提取的证据"
            hint="它可能只是背景材料；参考其它档案中的观察与实验记录。"
          />
        ) : (
          evidence.map((item) => (
            <EvidenceCard
              key={item.id}
              evidence={item}
              extracted={extractedIds.has(item.id)}
              pinned={Boolean(items[item.id])}
              focused={focusEvidenceId === item.id}
              onExtract={onExtract}
              onPin={onPin}
              onJumpToEvidence={onJumpToEvidence}
              onTrace={requestTrace}
            />
          ))
        )}
      </div>
    </aside>
  );
}

export default EvidenceRail;
