/**
 * 样本详情面板 —— 首页「未知的物质」的观察面板（设计文档 §9.3、§10.2）。
 *
 * 内容原则：
 * - 只呈现历史人物当年能观察到的事实，不给出「它是什么」的现代答案；
 * - 证据条目全部来自 content 数据（evidenceById），逐条标明来源档案（sourceTitleOf）；
 * - 历史背景是编者说明，观察笔记是编者据史料改写，二者都在面板上明确标注。
 *
 * 交互：ESC / 遮罩点击 / 右上角 ✕ 关闭；打开时焦点进入面板，Tab 在面板内循环。
 */
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Evidence } from '../../types';
import type { Specimen } from '../../data/home';
import { archiveById, evidenceById, sourceTitleOf } from '../../data';
import { KindBadge } from '../ui/atoms';
import './specimens.css';

export interface SpecimenPanelProps {
  specimen: Specimen;
  onClose: () => void;
  /** 进入游戏并在调查中打开某份档案 */
  onOpenArchive: (archiveId: string) => void;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** 证据来源行：年份 · 档案标题（档案缺失时降级为可读文本） */
function sourceLine(evidence: Evidence): string {
  const archive = archiveById(evidence.archiveId);
  if (!archive) return '来源档案不详';
  return `${archive.yearLabel} · ${sourceTitleOf(evidence)}`;
}

export function SpecimenPanel({ specimen, onClose, onOpenArchive }: SpecimenPanelProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  const evidenceItems = specimen.evidenceIds
    .map((evidenceId) => evidenceById(evidenceId))
    .filter((evidence): evidence is Evidence => Boolean(evidence));

  /** 样本的主档案：优先取 archiveIds[0] */
  const primaryArchiveId = specimen.archiveIds[0];

  // 打开时把焦点移入面板；ESC 关闭；Tab 在面板内循环。
  useEffect(() => {
    const panel = panelRef.current;
    panel?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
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
        if (active === first || active === panel) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // 面板打开期间锁定页面滚动，关闭后恢复。
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  // 挂到 .home 根节点下，既继承 --home-* token，又不受页面区域层叠上下文限制；
  // 没有首页容器时（独立渲染）退回 body。
  const portalTarget =
    typeof document === 'undefined'
      ? null
      : document.querySelector<HTMLElement>('.home') ?? document.body;

  if (!portalTarget) return null;

  return createPortal(
    <div
      className="specimen-modal"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="specimen-panel"
        data-testid="specimen-panel"
        role="dialog"
        aria-modal="true"
        aria-label={`${specimen.code}「${specimen.name}」观察面板`}
        tabIndex={-1}
        ref={panelRef}
      >
        <header className="specimen-panel__bar">
          <div>
            <p className="specimen-panel__code">
              {specimen.code}
              <span className="specimen-panel__era"> · {specimen.era}</span>
            </p>
            <h2 className="specimen-panel__title">{specimen.name}</h2>
            <p className="specimen-panel__en">{specimen.englishName}</p>
          </div>
          <button
            type="button"
            className="specimen-panel__close"
            data-testid="specimen-panel-close"
            onClick={onClose}
            aria-label="关闭观察面板"
          >
            ✕
          </button>
        </header>

        <div className="specimen-panel__body">
          <figure className="home-figure specimen-panel__figure">
            <img
              src={specimen.image.src}
              alt={specimen.image.alt}
              loading="lazy"
              decoding="async"
            />
          </figure>
          <p className="home-caption">
            {specimen.image.title} · {specimen.image.creator} · {specimen.image.institution} ·{' '}
            {specimen.image.license}
          </p>

          <div className="specimen-panel__cols">
            <div className="specimen-panel__col">
              <section className="specimen-block">
                <h3 className="specimen-block__label">OBSERVED · 当时可观察到的现象</h3>
                <p className="specimen-block__text">{specimen.observation}</p>
              </section>

              <section className="specimen-block">
                <h3 className="specimen-block__label">THE QUESTION · 尚未解释的问题</h3>
                <p className="specimen-question">{specimen.question}</p>
              </section>
            </div>

            <section className="specimen-block">
              <h3 className="specimen-block__label">CONTEXT · 历史背景（编者说明）</h3>
              <p className="specimen-block__text">{specimen.context}</p>
              <p className="specimen-block__note">
                编者说明：本段由游戏编者撰写，用来交代背景，不是史料原文，也不是现代结论。
              </p>
            </section>
          </div>

          <section className="specimen-block">
            <h3 className="specimen-block__label">NOTES · 观察笔记</h3>
            <p className="specimen-block__note">编者据史料改写，非逐字原文。</p>
            <ol className="specimen-notes">
              {specimen.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ol>
          </section>

          <section className="specimen-block">
            <h3 className="specimen-block__label">FROM THE ARCHIVES · 档案中的原始记录</h3>
            <p className="specimen-block__note">
              以下条目取自游戏中的调查档案，每条都标明来源；它们只是当时记录下来的事实，不包含今天的答案。
            </p>
            <div className="specimen-evidences">
              {evidenceItems.map((evidence) => (
                <article
                  key={evidence.id}
                  className="specimen-evidence"
                  data-testid={`specimen-evidence-${evidence.id}`}
                >
                  <div className="specimen-evidence__head">
                    <KindBadge kind={evidence.kind} />
                    <h4 className="specimen-evidence__label">{evidence.label}</h4>
                  </div>
                  <p className="specimen-evidence__statement">{evidence.statement}</p>
                  <blockquote className="specimen-evidence__quote">{evidence.quote}</blockquote>
                  <p className="specimen-evidence__source">来源档案：{sourceLine(evidence)}</p>
                  <button
                    type="button"
                    className="specimen-evidence__open"
                    data-testid={`specimen-evidence-archive-${evidence.id}`}
                    onClick={() => onOpenArchive(evidence.archiveId)}
                  >
                    在调查中打开《{sourceTitleOf(evidence)}》→
                  </button>
                </article>
              ))}
              {evidenceItems.length === 0 && (
                <p className="specimen-block__note">这份样本暂时没有可展示的档案条目。</p>
              )}
            </div>
          </section>

          <footer className="specimen-panel__footer">
            <p className="specimen-block__note">
              合上这份样本，带着问题继续往下读；答案要留给调查。
            </p>
            <button
              type="button"
              className="home-btn home-btn--primary"
              data-testid="specimen-open-archive"
              onClick={() => {
                if (primaryArchiveId) onOpenArchive(primaryArchiveId);
              }}
              disabled={!primaryArchiveId}
            >
              在调查中打开这份记录 →
            </button>
          </footer>
        </div>
      </div>
    </div>,
    portalTarget,
  );
}

export default SpecimenPanel;
