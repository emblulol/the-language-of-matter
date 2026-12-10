/**
 * 首页「未知的物质」样本区（设计文档 §2.3、§9.3、§10.2）。
 *
 * 以卡片网格呈现 4 个当年无法解释的物质现象：编号、名称、一句观察记录与一个问题。
 * 点击卡片打开观察面板（SpecimenPanel），并记录首页浏览状态（seenSpecimens，
 * 只用于「已查阅」标记，不影响调查进度）。
 *
 * 内容原则：只呈现历史人物当年能观察到的事实，绝不显示现代答案。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { SPECIMENS, type Specimen } from '../../data/home';
import { useGameStore } from '../../store/gameStore';
import { useReveal } from '../../lib/homeHooks';
import { SpecimenPanel } from './SpecimenPanel';
import './specimens.css';

export interface SpecimensSectionProps {
  /** 进入游戏并在调查中打开指定档案（由首页组装器注入） */
  onOpenArchive: (archiveId: string) => void;
}

export function SpecimensSection({ onOpenArchive }: SpecimensSectionProps) {
  const seenSpecimens = useGameStore((state) => state.seenSpecimens);
  const markSpecimenSeen = useGameStore((state) => state.markSpecimenSeen);
  const { ref: revealRef, visible } = useReveal<HTMLDivElement>({ threshold: 0.08 });

  const [openId, setOpenId] = useState<string | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const triggerRef = useRef<HTMLDivElement | null>(null);

  const openSpecimen = useCallback(
    (specimen: Specimen) => {
      triggerRef.current = cardRefs.current[specimen.id] ?? null;
      markSpecimenSeen(specimen.id);
      setOpenId(specimen.id);
    },
    [markSpecimenSeen],
  );

  const closePanel = useCallback(() => setOpenId(null), []);

  // 关闭面板后，把焦点还给触发它的卡片。
  useEffect(() => {
    if (openId === null && triggerRef.current) {
      triggerRef.current.focus();
      triggerRef.current = null;
    }
  }, [openId]);

  const openSpecimenData = openId
    ? SPECIMENS.find((specimen) => specimen.id === openId) ?? null
    : null;

  return (
    <section id="unknown" className="home-section" data-testid="specimens-section">
      <div className="home-container">
        <header className="specimens-head">
          <p className="home-eyebrow">THE UNKNOWN</p>
          <h2 className="home-h2">未知的物质</h2>
          <p className="home-lead">
            在它们拥有名字之前，先看清它们做了什么。四种当时无法解释的现象——答案不在这一页。
          </p>
        </header>

        <div
          ref={revealRef}
          className={`specimens-grid home-reveal${visible ? ' home-reveal--visible' : ''}`}
        >
          {SPECIMENS.map((specimen) => {
            const seen = seenSpecimens.includes(specimen.id);
            return (
              <div
                key={specimen.id}
                ref={(element) => {
                  cardRefs.current[specimen.id] = element;
                }}
                className="specimen-card"
                data-testid={`specimen-card-${specimen.id}`}
                role="button"
                tabIndex={0}
                aria-haspopup="dialog"
                aria-label={`查看 ${specimen.code}「${specimen.name}」的观察面板`}
                onClick={() => openSpecimen(specimen)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openSpecimen(specimen);
                  }
                }}
              >
                <figure className="specimen-card__figure">
                  <img
                    src={specimen.image.src}
                    alt={specimen.image.alt}
                    loading="lazy"
                    decoding="async"
                  />
                </figure>

                <div className="specimen-card__body">
                  <div className="specimen-card__top">
                    <p className="specimen-card__code">{specimen.code}</p>
                    {seen && <span className="specimen-card__seen">已查阅</span>}
                  </div>
                  <h3 className="specimen-card__name">{specimen.name}</h3>
                  <p className="specimen-card__en">{specimen.englishName}</p>
                  <p className="specimen-card__observation">{specimen.observation}</p>
                  <p className="specimen-card__question">{specimen.question}</p>
                  <span className="specimen-card__hint" aria-hidden="true">
                    查看观察记录 →
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {openSpecimenData && (
        <SpecimenPanel
          specimen={openSpecimenData}
          onClose={closePanel}
          onOpenArchive={onOpenArchive}
        />
      )}
    </section>
  );
}

export default SpecimensSection;
