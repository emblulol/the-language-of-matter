/**
 * 档案阅读区：元数据、原文（第一层）、译文、历史背景（第二层）、
 * 相关材料、来源与许可、标签。对应设计文档 §5.2 与 §11.3 的文本三层。
 */
import type { ArchiveDoc, Experiment, Person, Theory } from '../../types';
import { experimentById, personById, theoryById } from '../../data';
import {
  ARCHIVE_KIND_LABELS,
  AUTHENTICITY_HINTS,
  AUTHENTICITY_LABELS,
} from '../../lib/labels';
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
}

export function ArchiveReader({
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
}: ArchiveReaderProps) {
  if (!doc) {
    return (
      <section className="archive-reader archive-reader--empty" data-testid="archive-reader">
        <EmptyState title="还没有选中档案" hint="在左侧列表中选择一份档案，开始阅读。" />
      </section>
    );
  }

  const authenticity = doc.source.authenticity;
  const author: Person | undefined = doc.authorId === 'editor' ? undefined : personById(doc.authorId);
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

      <div className="archive-reader__body scroll">
        <div className="archive-reader__inner">
          {doc.original && (
            <section className="archive-block archive-block--original">
              <div className="archive-block__head">
                <span className="archive-block__label">原文 · {originalMode}</span>
                <span className="archive-block__lang">{LOCALE_LABELS[doc.original.lang]}</span>
              </div>
              {doc.original.label && <p className="archive-block__note">{doc.original.label}</p>}
              <div className="archive-block__text archive-block__text--original" lang={doc.original.lang}>
                {doc.original.text}
              </div>
            </section>
          )}

          <section className="archive-block archive-block--translation">
            <div className="archive-block__head">
              <span className="archive-block__label">译文</span>
              <span className="archive-block__lang">{doc.translation.label ?? '编者译文'}</span>
            </div>
            <div className="archive-block__text">{doc.translation.text}</div>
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
    </section>
  );
}

export default ArchiveReader;
