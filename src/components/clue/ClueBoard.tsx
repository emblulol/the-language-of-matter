/**
 * 线索板：全局右侧抽屉（设计文档 §3.2、§4.2–§4.3、§6.2、§11）。
 *
 * 这里是玩家长期使用的个人档案区：亲手摘录的句子与从档案里提取的预置证据
 * 都保留原文、来源、段落位置、收录时间与备注，可以随时回到原文或钉到调查墙。
 * 抽屉不属于某个工作区，因此任何页签都可以打开它（由 App 统一挂载）。
 *
 * 交互与可访问性：
 * - 遮罩点击、ESC、右上角关闭按钮都能关闭；打开期间锁定 body 滚动；
 * - 打开时焦点进入关闭按钮，Tab 在抽屉内循环；
 * - 状态、备注、钉墙、删除等变化通过 aria-live="polite" 简短播报。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ArchiveDoc, Evidence, Excerpt, ExcerptStatus } from '../../types';
import { archiveById, evidenceById } from '../../data';
import { CLUE_BOARD_LABELS, EXCERPT_STATUS_LABELS } from '../../lib/labels';
import { useGameStore } from '../../store/gameStore';
import { EvidenceCard, ExcerptCard } from './ClueCard';
import './clue.css';

export interface ClueBoardProps {
  open: boolean;
  onClose: () => void;
  /** 回到文献原文；block 为译文段落序号（从 0 开始） */
  onTrace: (archiveId: string, quote: string, block?: number) => void;
  /** 前往调查墙整理线索 */
  onGoToBoard: () => void;
}

type ClueFilter = 'all' | 'excerpt' | 'evidence';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function normalize(value: string): string {
  return value.toLocaleLowerCase();
}

function matchesQuery(query: string, values: Array<string | undefined>): boolean {
  if (!query) return true;
  return values.some((value) => typeof value === 'string' && normalize(value).includes(query));
}

interface ExcerptEntry {
  excerpt: Excerpt;
  archive?: ArchiveDoc;
}

interface EvidenceEntry {
  evidence: Evidence;
  archive?: ArchiveDoc;
}

export function ClueBoard({ open, onClose, onTrace, onGoToBoard }: ClueBoardProps) {
  const excerpts = useGameStore((state) => state.excerpts);
  const extractedEvidenceIds = useGameStore((state) => state.extractedEvidenceIds);
  const items = useGameStore((state) => state.items);
  const updateExcerpt = useGameStore((state) => state.updateExcerpt);
  const deleteExcerpt = useGameStore((state) => state.deleteExcerpt);
  const pinExcerpt = useGameStore((state) => state.pinExcerpt);
  const pinEvidence = useGameStore((state) => state.pinEvidence);

  const [filter, setFilter] = useState<ClueFilter>('all');
  const [query, setQuery] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const panelRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const announcementTimer = useRef<number | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const announce = useCallback((message: string) => {
    setAnnouncement(message);
    if (announcementTimer.current !== null) {
      window.clearTimeout(announcementTimer.current);
    }
    announcementTimer.current = window.setTimeout(() => {
      setAnnouncement('');
      announcementTimer.current = null;
    }, 2600);
  }, []);

  useEffect(
    () => () => {
      if (announcementTimer.current !== null) {
        window.clearTimeout(announcementTimer.current);
      }
    },
    [],
  );

  /* ---------- 打开：焦点、ESC、Tab 循环、滚动锁定 ---------- */
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        // 抽屉在最上层：不要让 ESC 继续传给后面的调查墙/阅读器。
        event.stopPropagation();
        // 先让正在编辑的备注失焦，避免 ESC 关闭时丢掉未保存的草稿。
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;

      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        // 从第一个可聚焦元素（或抽屉外）Shift+Tab 回到最后一个
        if (active === first || active === panel || !panel.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  /* ---------- 数据整理 ---------- */

  // 摘录按收录时间倒序；同一毫秒内用 id 兜底，保证顺序稳定。
  const excerptEntries = useMemo<ExcerptEntry[]>(() => {
    return Object.values(excerpts)
      .sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id))
      .map((excerpt) => ({ excerpt, archive: archiveById(excerpt.archiveId) }));
  }, [excerpts]);

  // 编号按时间正序分配：最旧的摘录固定为 EXCERPT-01，删除其它卡片不会改号。
  const sequenceById = useMemo(() => {
    const chronological = Object.values(excerpts).sort(
      (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
    );
    return new Map(chronological.map((excerpt, index) => [excerpt.id, index + 1] as const));
  }, [excerpts]);

  const evidenceEntries = useMemo<EvidenceEntry[]>(() => {
    return extractedEvidenceIds
      .map((id) => evidenceById(id))
      .filter((evidence): evidence is Evidence => evidence !== undefined)
      .map((evidence) => ({ evidence, archive: archiveById(evidence.archiveId) }));
  }, [extractedEvidenceIds]);

  const normalizedQuery = normalize(query.trim());

  const visibleExcerpts = useMemo(() => {
    return excerptEntries.filter(({ excerpt, archive }) =>
      matchesQuery(normalizedQuery, [
        excerpt.quote,
        excerpt.note,
        archive?.title,
        archive?.yearLabel,
        EXCERPT_STATUS_LABELS[excerpt.status],
      ]),
    );
  }, [excerptEntries, normalizedQuery]);

  const visibleEvidence = useMemo(() => {
    return evidenceEntries.filter(({ evidence, archive }) =>
      matchesQuery(normalizedQuery, [
        evidence.label,
        evidence.statement,
        evidence.quote,
        archive?.title,
        archive?.yearLabel,
      ]),
    );
  }, [evidenceEntries, normalizedQuery]);

  const total = excerptEntries.length + evidenceEntries.length;
  const visibleCount =
    (filter === 'evidence' ? 0 : visibleExcerpts.length) +
    (filter === 'excerpt' ? 0 : visibleEvidence.length);

  /* ---------- 操作 ---------- */

  const handleTrace = useCallback(
    (archiveId: string, quote: string, block?: number) => {
      announce('正在回到原文');
      // 预置证据没有段落信息：保持两参调用，与 onTrace 的契约一致。
      if (block === undefined) onTrace(archiveId, quote);
      else onTrace(archiveId, quote, block);
    },
    [announce, onTrace],
  );

  const handlePinExcerpt = useCallback(
    (id: string) => {
      pinExcerpt(id);
      announce('摘录已钉到调查墙');
    },
    [announce, pinExcerpt],
  );

  const handlePinEvidence = useCallback(
    (id: string) => {
      pinEvidence(id);
      announce('证据已钉到调查墙');
    },
    [announce, pinEvidence],
  );

  const handleDeleteExcerpt = useCallback(
    (id: string) => {
      deleteExcerpt(id);
      announce('摘录已删除');
    },
    [announce, deleteExcerpt],
  );

  const handleStatusChange = useCallback(
    (id: string, status: ExcerptStatus) => {
      updateExcerpt(id, { status });
      announce(`摘录状态已改为「${EXCERPT_STATUS_LABELS[status]}」`);
    },
    [announce, updateExcerpt],
  );

  const handleSaveNote = useCallback(
    (id: string, note: string) => {
      updateExcerpt(id, { note });
      announce(note.trim() ? '备注已保存' : '备注已清空');
    },
    [announce, updateExcerpt],
  );

  if (!open) return null;

  const filterOptions: { value: ClueFilter; label: string; count: number }[] = [
    { value: 'all', label: CLUE_BOARD_LABELS.filterAll, count: total },
    { value: 'excerpt', label: CLUE_BOARD_LABELS.filterExcerpts, count: excerptEntries.length },
    { value: 'evidence', label: CLUE_BOARD_LABELS.filterEvidence, count: evidenceEntries.length },
  ];

  return (
    <>
      <div
        className="clue-board__backdrop"
        data-testid="clue-board-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />

      <aside
        ref={panelRef}
        className="clue-board"
        id="clue-board"
        data-testid="clue-board"
        role="complementary"
        aria-label="线索板"
        tabIndex={-1}
      >
        <header className="clue-board__head">
          <div className="clue-board__head-row">
            <div>
              <p className="clue-board__kicker">调查工作台</p>
              <h2 className="clue-board__title" id="clue-board-title">
                {CLUE_BOARD_LABELS.title}
              </h2>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              className="btn btn--ghost btn--small clue-board__close"
              data-testid="clue-board-close"
              aria-label="关闭线索板"
              onClick={onClose}
            >
              ✕
            </button>
          </div>

          <p className="clue-board__subtitle">{CLUE_BOARD_LABELS.subtitle}</p>

          <div className="clue-board__count-row">
            <span className="clue-board__count" data-testid="clue-board-count">
              共 {total} 条线索
            </span>
            {(query.trim() !== '' || filter !== 'all') && (
              <span className="clue-board__filtered" data-testid="clue-board-filtered-count">
                当前显示 {visibleCount} 条
              </span>
            )}
          </div>

          <div className="clue-board__toolbar">
            <input
              type="search"
              className="input clue-board__search"
              value={query}
              placeholder="搜索引文、标题或来源档案"
              aria-label="搜索线索"
              data-testid="clue-board-search"
              onChange={(event) => setQuery(event.target.value)}
            />
            <div className="clue-board__filters" role="group" aria-label="线索类型筛选">
              {filterOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="clue-board__filter"
                  aria-pressed={filter === option.value}
                  aria-label={`${option.label}，${option.count} 条`}
                  data-testid={`clue-filter-${option.value}`}
                  onClick={() => setFilter(option.value)}
                >
                  {option.label}
                  <span className="clue-board__filter-count">{option.count}</span>
                </button>
              ))}
            </div>
          </div>
        </header>

        <div className="clue-board__body scroll">
          {total === 0 ? (
            <div className="clue-board__empty" data-testid="clue-board-empty">
              <span className="clue-board__empty-mark" aria-hidden="true">
                ▤
              </span>
              <p className="clue-board__empty-text">{CLUE_BOARD_LABELS.empty}</p>
              <p className="clue-board__empty-hint">
                提示：在文献里按住右键拖动选中文字，或使用「摘录所选」，句子就会带着来源和段落位置出现在这里。
              </p>
            </div>
          ) : visibleCount === 0 ? (
            <div className="clue-board__empty" data-testid="clue-board-no-results">
              <span className="clue-board__empty-mark" aria-hidden="true">
                ⌕
              </span>
              <p className="clue-board__empty-text">没有符合当前筛选的线索。</p>
              <p className="clue-board__empty-hint">换一个词，或把筛选切回「全部」。</p>
              {query.trim() !== '' && (
                <button
                  type="button"
                  className="btn btn--small"
                  data-testid="clue-board-clear-search"
                  onClick={() => setQuery('')}
                >
                  清空搜索
                </button>
              )}
            </div>
          ) : (
            <>
              {filter !== 'evidence' && (
                <section
                  className="clue-board__section"
                  aria-labelledby="clue-board-excerpts-title"
                >
                  <div className="clue-board__section-head">
                    <h3 className="clue-board__section-title" id="clue-board-excerpts-title">
                      {CLUE_BOARD_LABELS.filterExcerpts}
                    </h3>
                    <span className="clue-board__section-count">
                      {visibleExcerpts.length} / {excerptEntries.length}
                    </span>
                  </div>
                  {visibleExcerpts.length === 0 ? (
                    <p className="clue-board__section-empty">
                      还没有亲手摘录。阅读时选中一句话，用「摘录所选」把它放进来。
                    </p>
                  ) : (
                    visibleExcerpts.map(({ excerpt, archive }) => (
                      <ExcerptCard
                        key={excerpt.id}
                        excerpt={excerpt}
                        archive={archive}
                        sequence={sequenceById.get(excerpt.id) ?? 1}
                        pinned={excerpt.pinned || Boolean(items[excerpt.id])}
                        onTrace={handleTrace}
                        onPin={handlePinExcerpt}
                        onDelete={handleDeleteExcerpt}
                        onStatusChange={handleStatusChange}
                        onSaveNote={handleSaveNote}
                      />
                    ))
                  )}
                </section>
              )}

              {filter !== 'excerpt' && (
                <section
                  className="clue-board__section"
                  aria-labelledby="clue-board-evidence-title"
                >
                  <div className="clue-board__section-head">
                    <h3 className="clue-board__section-title" id="clue-board-evidence-title">
                      {CLUE_BOARD_LABELS.filterEvidence}
                    </h3>
                    <span className="clue-board__section-count">
                      {visibleEvidence.length} / {evidenceEntries.length}
                    </span>
                  </div>
                  {visibleEvidence.length === 0 ? (
                    <p className="clue-board__section-empty">
                      还没有提取预置证据。在档案室右栏点「提取」，它们会汇总到这里。
                    </p>
                  ) : (
                    visibleEvidence.map(({ evidence, archive }) => (
                      <EvidenceCard
                        key={evidence.id}
                        evidence={evidence}
                        archive={archive}
                        pinned={Boolean(items[evidence.id])}
                        onTrace={handleTrace}
                        onPin={handlePinEvidence}
                      />
                    ))
                  )}
                </section>
              )}
            </>
          )}
        </div>

        <footer className="clue-board__footer">
          <p className="clue-board__drag-hint">{CLUE_BOARD_LABELS.dragHint}</p>
          <button
            type="button"
            className="btn btn--primary clue-board__go-board"
            data-testid="clue-board-go-board"
            onClick={onGoToBoard}
          >
            在调查墙上整理这些线索
          </button>
        </footer>

        <p
          className="visually-hidden"
          role="status"
          aria-live="polite"
          data-testid="clue-board-live"
        >
          {announcement}
        </p>
      </aside>
    </>
  );
}

export default ClueBoard;
