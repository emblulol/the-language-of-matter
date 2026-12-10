/**
 * 右栏上方的关联材料详情卡片：
 * 人物小传 / 理论的主张与困难 / 实验的步骤与观察。
 * 只读内容数据，点击相关档案可跳回阅读区。
 */
import type { ArchiveDoc } from '../../types';
import { PersonChip } from '../ui/atoms';
import {
  archivesOfExperiment,
  archivesOfPerson,
  archivesOfTheory,
  type ArchiveDetail,
} from './shared';

export interface ArchiveDetailCardProps {
  detail: ArchiveDetail;
  onClose: () => void;
  onOpenArchive: (archiveId: string) => void;
}

const THEORY_STATUS_LABELS = {
  historical: '历史理论',
  modern: '后世/现代解释',
} as const;

function RelatedArchives({
  archives,
  onOpenArchive,
}: {
  archives: ArchiveDoc[];
  onOpenArchive: (archiveId: string) => void;
}) {
  if (archives.length === 0) return null;
  return (
    <div className="archive-detail__section">
      <div className="section-title">相关档案</div>
      <div className="archive-detail__archives">
        {archives.map((archive) => (
          <button
            key={archive.id}
            type="button"
            className="archive-detail__archive"
            onClick={() => onOpenArchive(archive.id)}
          >
            <span>{archive.title}</span>
            <span className="muted small">{archive.yearLabel}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ArchiveDetailCard({ detail, onClose, onOpenArchive }: ArchiveDetailCardProps) {
  const kicker =
    detail.kind === 'person' ? '人物小传' : detail.kind === 'theory' ? '理论速览' : '实验速览';

  return (
    <section className="archive-detail paper" aria-label={kicker} data-testid="archive-detail">
      <header className="archive-detail__head">
        <span className="archive-detail__kicker">{kicker}</span>
        <button type="button" className="btn btn--ghost btn--small" onClick={onClose}>
          ← 返回证据
        </button>
      </header>

      {detail.kind === 'person' && (
        <div className="archive-detail__body">
          <div className="archive-detail__person">
            <span
              className="archive-detail__monogram"
              style={{ background: detail.person.color }}
              aria-hidden="true"
            >
              {detail.person.monogram}
            </span>
            <div>
              <h3 className="archive-detail__name">{detail.person.name}</h3>
              <p className="archive-detail__meta">
                {detail.person.nameOriginal} · {detail.person.lifespan}
              </p>
            </div>
          </div>
          <p className="archive-detail__role">{detail.person.role}</p>
          <p className="archive-detail__text">{detail.person.bio}</p>
          <RelatedArchives archives={archivesOfPerson(detail.person.id)} onOpenArchive={onOpenArchive} />
        </div>
      )}

      {detail.kind === 'theory' && (
        <div className="archive-detail__body">
          <div className="archive-detail__person">
            <div>
              <h3 className="archive-detail__name">{detail.theory.name}</h3>
              <p className="archive-detail__meta">
                {detail.theory.yearLabel} · {THEORY_STATUS_LABELS[detail.theory.status]}
              </p>
            </div>
          </div>
          {detail.theory.proponents.length > 0 && (
            <p className="archive-detail__text small">
              提出/支持者：{detail.theory.proponents.join('、')}
            </p>
          )}
          <div className="archive-detail__section">
            <div className="section-title">核心主张</div>
            <ul className="archive-detail__list">
              {detail.theory.claims.map((claim) => (
                <li key={claim}>{claim}</li>
              ))}
            </ul>
          </div>
          {detail.theory.explains.length > 0 && (
            <div className="archive-detail__section">
              <div className="section-title">能解释的现象</div>
              <ul className="archive-detail__list">
                {detail.theory.explains.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="archive-detail__section">
            <div className="section-title">面对的困难</div>
            <ul className="archive-detail__list archive-detail__list--warn">
              {detail.theory.difficulties.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <RelatedArchives archives={archivesOfTheory(detail.theory.id)} onOpenArchive={onOpenArchive} />
        </div>
      )}

      {detail.kind === 'experiment' && (
        <div className="archive-detail__body">
          <div className="archive-detail__person">
            <div>
              <h3 className="archive-detail__name">{detail.experiment.title}</h3>
              <p className="archive-detail__meta">{detail.experiment.yearLabel}</p>
            </div>
          </div>
          <div className="archive-detail__persons">
            {detail.experiment.personIds.map((personId) => (
              <PersonChip key={personId} personId={personId} />
            ))}
          </div>
          <div className="archive-detail__section">
            <div className="section-title">仪器与材料</div>
            <p className="archive-detail__text">{detail.experiment.apparatus}</p>
          </div>
          <div className="archive-detail__section">
            <div className="section-title">步骤</div>
            <ol className="archive-detail__list archive-detail__list--ordered">
              {detail.experiment.procedure.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
          <div className="archive-detail__section">
            <div className="section-title">观察</div>
            <ul className="archive-detail__list archive-detail__list--observe">
              {detail.experiment.observations.map((observation) => (
                <li key={observation}>{observation}</li>
              ))}
            </ul>
          </div>
          <RelatedArchives
            archives={archivesOfExperiment(detail.experiment.id)}
            onOpenArchive={onOpenArchive}
          />
        </div>
      )}
    </section>
  );
}

export default ArchiveDetailCard;
