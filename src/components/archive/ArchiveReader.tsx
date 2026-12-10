/**
 * 档案阅读区：元数据、原文（第一层）、译文、历史背景（第二层）、
 * 相关材料、来源与许可、标签。对应设计文档 §5.2 与 §11.3 的文本三层。
 *
 * ARG 式调查 P0（设计文档 §4.2 / §4.3 / §11）：
 * - 译文与原文按空行分段渲染，段落带稳定的 data-block-index；
 * - 在文字区域内右键拖动选择，或普通选择后点「摘录所选」（Ctrl/Cmd+Shift+E 同效），
 *   把选区换算成 {block,start,end,quote,context} 写入 store.excerpts；
 * - 收到 traceTarget 时在原文中高亮引文并滚动到视野中央；
 *   找不到时只在阅读区顶部提示，不崩溃。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import type {
  ArchiveDoc,
  Experiment,
  Person,
  Theory,
  TraceTarget,
} from '../../types';
import { experimentById, personById, theoryById } from '../../data';
import {
  ARCHIVE_KIND_LABELS,
  AUTHENTICITY_HINTS,
  AUTHENTICITY_LABELS,
} from '../../lib/labels';
import {
  anchorOfSelection,
  blockElementOf,
  buildExcerptContext,
  caretPointAt,
  isEditableTarget,
  locateQuote,
  readDocumentSelection,
  selectionViewportRect,
  splitParagraphs,
  type CaretPoint,
  type ExcerptArea,
  type ReaderSelection,
} from '../../lib/textSelection';
import { useGameStore } from '../../store/gameStore';
import { EmptyState, PersonChip } from '../ui/atoms';
import { LOCALE_LABELS } from './shared';

export interface ArchiveReaderProps {
  doc: ArchiveDoc | null;
  position: number;
  total: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onOpenPerson: (personId: string) => void;
  onOpenExperiment: (experimentId: string) => void;
  onOpenTheory: (theoryId: string) => void;
  /** 来自线索板的「回到原文」请求（非持久化） */
  traceTarget?: TraceTarget | null;
  /** 摘录成功后轻提示里的「查看」：打开线索板 */
  onOpenClueBoard?: () => void;
}

interface ArchiveReaderBodyProps extends Omit<ArchiveReaderProps, 'doc'> {
  doc: ArchiveDoc;
}

interface PopoverState extends ReaderSelection {
  /** 视口坐标（position: fixed） */
  left: number;
  top: number;
}

interface HighlightTarget {
  area: ExcerptArea;
  block: number;
  start: number;
  end: number;
  /** 每次定位递增，用来重新触发闪烁动画 */
  nonce: number;
}

interface RightDragState {
  pointerId: number;
  anchor: CaretPoint;
}

/** 阅读区内只接管上下文菜单，不干扰页面其它区域 */
function preventContextMenu(event: ReactMouseEvent<HTMLElement>) {
  event.preventDefault();
}

function popoverFromSelection(root: HTMLElement | null): PopoverState | null {
  const selection = readDocumentSelection(root);
  if (!selection) return null;
  const rect = selectionViewportRect();
  const viewportWidth = typeof window === 'undefined' ? 1024 : window.innerWidth;
  const rawLeft = rect ? rect.left + rect.width / 2 - 48 : 24;
  const rawTop = rect ? rect.top - 42 : 72;
  return {
    ...selection,
    left: Math.max(12, Math.min(rawLeft, viewportWidth - 132)),
    top: Math.max(8, rawTop),
  };
}

/**
 * 右键拖动选择：只在文字区域 pointerdown button===2 时启动，
 * 用 caretRangeFromPoint / caretPositionFromPoint 扩展选区，pointerup 收尾。
 * 只接管阅读区，普通左键与页面右键行为不受影响。
 */
function useRightDragSelection(
  rootRef: RefObject<HTMLElement | null>,
  onFinish: () => void,
) {
  const dragRef = useRef<RightDragState | null>(null);
  const draggingRef = useRef(false);
  const detachRef = useRef<(() => void) | null>(null);

  const detach = useCallback(() => {
    detachRef.current?.();
    detachRef.current = null;
  }, []);

  useEffect(() => () => detach(), [detach]);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 2) return;
      const root = rootRef.current;
      if (!root) return;
      const point = caretPointAt(event.clientX, event.clientY);
      if (!point || !blockElementOf(point.node, root)) return;

      event.preventDefault();
      dragRef.current = { pointerId: event.pointerId, anchor: point };
      draggingRef.current = true;

      const handleMove = (moveEvent: PointerEvent) => {
        const drag = dragRef.current;
        const currentRoot = rootRef.current;
        if (!drag || !currentRoot) return;
        const focus = caretPointAt(moveEvent.clientX, moveEvent.clientY);
        // 指针移出文字区域就不继续扩展，避免把页头/侧栏也算进选区
        if (!focus || !blockElementOf(focus.node, currentRoot)) return;

        try {
          const range = document.createRange();
          range.setStart(drag.anchor.node, drag.anchor.offset);
          range.setEnd(focus.node, focus.offset);
          if (range.collapsed) {
            // 反向拖动：交换起点与终点
            range.setStart(focus.node, focus.offset);
            range.setEnd(drag.anchor.node, drag.anchor.offset);
          }
          const selection = window.getSelection();
          if (!selection) return;
          selection.removeAllRanges();
          selection.addRange(range);
        } catch {
          // 坐标落在不可选中节点上时忽略这一帧
        }
      };

      const handleUp = (upEvent: PointerEvent) => {
        if (!dragRef.current || upEvent.button !== 2) return;
        dragRef.current = null;
        draggingRef.current = false;
        detach();
        onFinish();
      };

      const handleCancel = () => {
        dragRef.current = null;
        draggingRef.current = false;
        detach();
      };

      detach();
      document.addEventListener('pointermove', handleMove);
      document.addEventListener('pointerup', handleUp);
      document.addEventListener('pointercancel', handleCancel);
      // 窗口失焦时没有 pointerup，兜底结束拖动，避免浮层被永久抑制
      window.addEventListener('blur', handleCancel);
      detachRef.current = () => {
        document.removeEventListener('pointermove', handleMove);
        document.removeEventListener('pointerup', handleUp);
        document.removeEventListener('pointercancel', handleCancel);
        window.removeEventListener('blur', handleCancel);
      };
    },
    [detach, onFinish, rootRef],
  );

  return { onPointerDown, draggingRef };
}

function ArchiveReaderBody({
  doc,
  position,
  total,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onOpenPerson,
  onOpenExperiment,
  onOpenTheory,
  traceTarget = null,
  onOpenClueBoard,
}: ArchiveReaderBodyProps) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const addExcerpt = useGameStore((state) => state.addExcerpt);

  const translationParagraphs = useMemo(
    () => splitParagraphs(doc.translation.text),
    [doc.translation.text],
  );
  const originalText = doc.original?.text;
  const originalParagraphs = useMemo(
    () => (originalText ? splitParagraphs(originalText) : []),
    [originalText],
  );

  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [toast, setToast] = useState<{ excerptId: string } | null>(null);
  const [highlight, setHighlight] = useState<HighlightTarget | null>(null);
  const [traceMissing, setTraceMissing] = useState(false);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearToastTimer = useCallback(() => {
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearToastTimer, [clearToastTimer]);

  /**
   * 部分浏览器（尤其触屏）在点浮层按钮前会先清空选区。
   * 这里把「隐藏浮层」延迟一点，并允许按钮的 pointerdown 取消它；
   * 真正取消选择时浮层仍会在 150ms 后消失。
   */
  const pendingHideRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelPendingHide = useCallback(() => {
    if (pendingHideRef.current !== null) {
      clearTimeout(pendingHideRef.current);
      pendingHideRef.current = null;
    }
  }, []);
  useEffect(() => cancelPendingHide, [cancelPendingHide]);

  const showToast = useCallback(
    (excerptId: string) => {
      clearToastTimer();
      setToast({ excerptId });
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 3000);
    },
    [clearToastTimer],
  );

  const refreshPopover = useCallback(() => {
    const next = popoverFromSelection(bodyRef.current);
    if (next) {
      cancelPendingHide();
      setPopover(next);
      return;
    }
    if (pendingHideRef.current === null) {
      pendingHideRef.current = setTimeout(() => {
        pendingHideRef.current = null;
        setPopover(null);
      }, 150);
    }
  }, [cancelPendingHide]);

  const { onPointerDown, draggingRef } = useRightDragSelection(bodyRef, refreshPopover);

  // 普通左键选择 / 触屏长按选择：选区一变化就尝试浮现「摘录所选」
  useEffect(() => {
    const handleSelectionChange = () => {
      if (draggingRef.current) return;
      refreshPopover();
    };
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, [draggingRef, refreshPopover]);

  const commitSelection = useCallback(
    (selection: ReaderSelection) => {
      const paragraphs =
        selection.area === 'original' ? originalParagraphs : translationParagraphs;
      const context = buildExcerptContext(
        paragraphs,
        selection.block,
        selection.start,
        selection.end,
      );
      const excerptId = addExcerpt({
        archiveId: doc.id,
        quote: selection.quote,
        anchor: anchorOfSelection(selection),
        context,
      });
      cancelPendingHide();
      setPopover(null);
      window.getSelection()?.removeAllRanges();
      showToast(excerptId);
    },
    [
      addExcerpt,
      cancelPendingHide,
      doc.id,
      originalParagraphs,
      showToast,
      translationParagraphs,
    ],
  );

  // 键盘替代：Ctrl/Cmd+Shift+E 摘录当前选区
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || !event.shiftKey) return;
      if (event.key.toLowerCase() !== 'e') return;
      if (isEditableTarget(event.target)) return;
      const selection = readDocumentSelection(bodyRef.current);
      if (!selection) return;
      event.preventDefault();
      commitSelection(selection);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [commitSelection]);

  // 来源追溯：优先 traceTarget.block，再按引文查找；译文找不到时再查原文
  useEffect(() => {
    if (!traceTarget) return;
    if (traceTarget.archiveId !== doc.id) return;
    const quote = traceTarget.quote.trim();
    if (!quote) return;

    const translationHit = locateQuote(translationParagraphs, quote, traceTarget.block);
    if (translationHit) {
      setHighlight({ area: 'translation', ...translationHit, nonce: traceTarget.nonce });
      setTraceMissing(false);
      return;
    }
    const originalHit = locateQuote(originalParagraphs, quote, traceTarget.block);
    if (originalHit) {
      setHighlight({ area: 'original', ...originalHit, nonce: traceTarget.nonce });
      setTraceMissing(false);
      return;
    }
    setHighlight(null);
    setTraceMissing(true);
  }, [doc.id, originalParagraphs, traceTarget, translationParagraphs]);

  // 高亮出现后滚动到视野中央；jsdom 等环境没有 scrollIntoView，跳过即可
  useEffect(() => {
    if (!highlight) return;
    const scrollToMark = () => {
      const mark = bodyRef.current?.querySelector<HTMLElement>(
        '[data-testid="archive-highlight"]',
      );
      if (mark && typeof mark.scrollIntoView === 'function') {
        mark.scrollIntoView({ block: 'center' });
      }
    };
    scrollToMark();
    // 从线索板跳回时页签切换可能发生在同一帧：下一帧再滚一次，确保面板已可见
    const frame =
      typeof requestAnimationFrame === 'function' ? requestAnimationFrame(scrollToMark) : null;
    return () => {
      if (frame !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(frame);
      }
    };
  }, [highlight]);

  const authenticity = doc.source.authenticity;
  const author: Person | undefined =
    doc.authorId === 'editor' ? undefined : personById(doc.authorId);
  /** 原文是第一层史料：只有 verbatim 才敢说“原文照录” */
  const originalMode = authenticity === 'verbatim' ? '原文照录' : '编者译述';
  const persons = doc.personIds
    .map((id) => personById(id))
    .filter((person): person is Person => person !== undefined);
  const experiments = doc.experimentIds
    .map((id) => experimentById(id))
    .filter((experiment): experiment is Experiment => experiment !== undefined);
  const theories = doc.theoryIds
    .map((id) => theoryById(id))
    .filter((theory): theory is Theory => theory !== undefined);
  const hasRelated = persons.length > 0 || experiments.length > 0 || theories.length > 0;

  const paragraphContent = (area: ExcerptArea, index: number, text: string) => {
    if (!highlight || highlight.area !== area || highlight.block !== index) return text;
    const start = Math.min(highlight.start, text.length);
    const end = Math.min(highlight.end, text.length);
    if (end <= start) return text;
    return (
      <>
        {text.slice(0, start)}
        <mark
          className="archive-highlight"
          data-testid="archive-highlight"
          key={`highlight-${highlight.nonce}`}
        >
          {text.slice(start, end)}
        </mark>
        {text.slice(end)}
      </>
    );
  };

  return (
    <section className="archive-reader" data-testid="archive-reader" aria-label="档案阅读">
      <header className="archive-reader__head">
        <div className="archive-reader__inner">
          <div className="archive-reader__topbar">
            <span className="archive-reader__position">
              第 {position + 1} / {total} 份
            </span>
            <div className="archive-reader__nav">
              <button
                type="button"
                className="btn btn--small"
                data-testid="archive-prev"
                onClick={onPrev}
                disabled={!hasPrev}
              >
                ← 上一份
              </button>
              <button
                type="button"
                className="btn btn--small"
                data-testid="archive-next"
                onClick={onNext}
                disabled={!hasNext}
              >
                下一份 →
              </button>
            </div>
          </div>

          <h2 className="archive-reader__title" data-testid="archive-title">
            {doc.title}
          </h2>
          {doc.titleOriginal && (
            <p className="archive-reader__original-title" lang="en">
              {doc.titleOriginal}
            </p>
          )}

          <div className="archive-reader__meta">
            {author ? (
              <button
                type="button"
                className="archive-author"
                onClick={() => onOpenPerson(author.id)}
                title={`查看 ${author.name} 的小传`}
              >
                <PersonChip person={author} />
              </button>
            ) : (
              <span className="archive-author archive-author--editor">编者</span>
            )}
            <span className="archive-reader__meta-sep" aria-hidden="true">
              ·
            </span>
            <span className="archive-reader__metaitem">{doc.yearLabel}</span>
            {doc.place && (
              <>
                <span className="archive-reader__meta-sep" aria-hidden="true">
                  ·
                </span>
                <span className="archive-reader__metaitem">地点：{doc.place}</span>
              </>
            )}
            <span className="archive-reader__metaitem">
              <span className="chip chip--static">{ARCHIVE_KIND_LABELS[doc.kind]}</span>
            </span>
            <span
              className={`authenticity authenticity--${authenticity}`}
              title={AUTHENTICITY_HINTS[authenticity]}
            >
              {AUTHENTICITY_LABELS[authenticity]}
            </span>
          </div>
        </div>
      </header>

      <div className="archive-reader__body scroll" ref={bodyRef}>
        <div className="archive-reader__inner">
          {traceMissing && (
            <p className="archive-trace-missing" role="status" data-testid="archive-trace-missing">
              找不到原文位置
            </p>
          )}

          {doc.original && (
            <section className="archive-block archive-block--original">
              <div className="archive-block__head">
                <span className="archive-block__label">原文 · {originalMode}</span>
                <span className="archive-block__lang">{LOCALE_LABELS[doc.original.lang]}</span>
              </div>
              {doc.original.label && <p className="archive-block__note">{doc.original.label}</p>}
              <div
                className="archive-block__text archive-block__text--original"
                lang={doc.original.lang}
                onPointerDown={onPointerDown}
                onContextMenu={preventContextMenu}
              >
                {originalParagraphs.map((paragraph, index) => (
                  <p
                    key={index}
                    className="archive-block__paragraph"
                    data-original-block-index={index}
                    data-testid={`original-block-${index}`}
                  >
                    {paragraphContent('original', index, paragraph)}
                  </p>
                ))}
              </div>
            </section>
          )}

          <section className="archive-block archive-block--translation">
            <div className="archive-block__head">
              <span className="archive-block__label">译文</span>
              <span className="archive-block__lang">{doc.translation.label ?? '编者译文'}</span>
            </div>
            <div
              className="archive-block__text"
              onPointerDown={onPointerDown}
              onContextMenu={preventContextMenu}
            >
              {translationParagraphs.map((paragraph, index) => (
                <p
                  key={index}
                  className="archive-block__paragraph"
                  data-block-index={index}
                  data-testid={`translation-block-${index}`}
                >
                  {paragraphContent('translation', index, paragraph)}
                </p>
              ))}
            </div>
          </section>

          <section className="archive-block archive-block--context">
            <div className="archive-block__head">
              <span className="archive-block__label">历史背景</span>
              <span className="chip chip--static">编者说明</span>
            </div>
            <p className="archive-block__context">{doc.context}</p>
          </section>

          {hasRelated && (
            <section className="archive-block archive-block--related">
              <div className="section-title">相关材料</div>
              {persons.length > 0 && (
                <div className="archive-related">
                  <span className="archive-related__label">人物</span>
                  <div className="archive-related__chips">
                    {persons.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        className="archive-related__chip"
                        onClick={() => onOpenPerson(person.id)}
                        title={`${person.name}（${person.nameOriginal}）的小传`}
                      >
                        <PersonChip person={person} />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {experiments.length > 0 && (
                <div className="archive-related">
                  <span className="archive-related__label">实验</span>
                  <div className="archive-related__chips">
                    {experiments.map((experiment) => (
                      <button
                        key={experiment.id}
                        type="button"
                        className="chip archive-related__chip"
                        onClick={() => onOpenExperiment(experiment.id)}
                        title={`${experiment.yearLabel} · ${experiment.apparatus}`}
                      >
                        {experiment.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {theories.length > 0 && (
                <div className="archive-related">
                  <span className="archive-related__label">理论</span>
                  <div className="archive-related__chips">
                    {theories.map((theory) => (
                      <button
                        key={theory.id}
                        type="button"
                        className="chip archive-related__chip"
                        onClick={() => onOpenTheory(theory.id)}
                        title={`${theory.yearLabel} · ${theory.claims[0] ?? ''}`}
                      >
                        {theory.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          <section className="archive-block archive-block--source">
            <div className="section-title">来源</div>
            <p className="archive-source__citation">{doc.source.citation}</p>
            <dl className="archive-source__facts">
              <div>
                <dt>许可</dt>
                <dd>{doc.source.license}</dd>
              </div>
              <div>
                <dt>文本性质</dt>
                <dd>
                  {AUTHENTICITY_LABELS[authenticity]} —— {AUTHENTICITY_HINTS[authenticity]}
                </dd>
              </div>
              {doc.source.url && (
                <div>
                  <dt>参考链接</dt>
                  <dd className="archive-source__url" title="离线存档，仅作展示">
                    {doc.source.url}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {doc.tags.length > 0 && (
            <section className="archive-block archive-block--tags">
              <div className="section-title">标签</div>
              <div className="archive-tags">
                {doc.tags.map((tag) => (
                  <span key={tag} className="tag">
                    {tag}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {popover && (
        <div
          className="excerpt-popover"
          data-testid="excerpt-popover"
          style={{ left: popover.left, top: popover.top }}
        >
          <button
            type="button"
            className="excerpt-popover__action"
            data-testid="excerpt-selected"
            onPointerDown={cancelPendingHide}
            onMouseDown={(event) => {
              cancelPendingHide();
              // 防止按下按钮时选区被浏览器收起
              event.preventDefault();
            }}
            onClick={() => commitSelection(popover)}
            title="把选中的这段文字放进线索板"
          >
            摘录所选
          </button>
        </div>
      )}

      {toast && (
        <div
          className="excerpt-toast"
          role="status"
          data-testid="excerpt-toast"
          data-excerpt-id={toast.excerptId}
        >
          <span>已放入线索板 · </span>
          <button
            type="button"
            className="excerpt-toast__open"
            data-testid="excerpt-toast-open"
            onClick={() => {
              setToast(null);
              onOpenClueBoard?.();
            }}
          >
            查看
          </button>
        </div>
      )}
    </section>
  );
}

export function ArchiveReader(props: ArchiveReaderProps) {
  const { doc } = props;
  if (!doc) {
    return (
      <section className="archive-reader archive-reader--empty" data-testid="archive-reader">
        <EmptyState title="还没有选中档案" hint="在左侧列表中选择一份档案，开始阅读。" />
      </section>
    );
  }

  // 每份档案重新挂载内部阅读区：选区浮层、提示与高亮不会串到下一份档案。
  return <ArchiveReaderBody key={doc.id} {...props} doc={doc} />;
}

export default ArchiveReader;
