/**
 * 索引面板 —— 设计文档 §10.1「档案室」的目录层：时间线 / 人物 / 实验 / 理论 + 跨类检索。
 *
 * 索引只负责「定位与对照」，不承担阅读正文与提取证据的职责：
 * 正文阅读与证据提取留在档案室面板。跨面板跳转一律用内联展开代替，
 * 因此时间线里不会把玩家丢到另一个页签，只提示「在档案室中阅读」。
 */
import { useMemo, useState } from 'react';
import type { ArchiveDoc, Evidence, Experiment, Person, SearchHit, Theory } from '../../types';
import {
  authorNameOf,
  content,
  evidenceById,
  evidenceOfArchive,
} from '../../data';
import {
  ARCHIVE_KIND_LABELS,
  AUTHENTICITY_HINTS,
  AUTHENTICITY_LABELS,
  EVIDENCE_KIND_LABELS,
  EVIDENCE_KIND_ORDER,
} from '../../lib/labels';
import { countByKind } from '../../lib/selectors';
import { searchAll } from '../../lib/search';
import { useGameStore } from '../../store/gameStore';
import { Collapsible, EmptyState, KindBadge, PersonChip, RelationBadge } from '../ui/atoms';
import './indices.css';

type IndexTab = 'timeline' | 'people' | 'experiments' | 'theories';

const TABS: { id: IndexTab; label: string; hint: string }[] = [
  { id: 'timeline', label: '时间线', hint: '按年代排列的档案' },
  { id: 'people', label: '人物', hint: '档案的作者与相关人物' },
  { id: 'experiments', label: '实验', hint: '仪器、步骤与观察记录' },
  { id: 'theories', label: '理论', hint: '历史理论与其面对的困难' },
];

const SEARCH_KIND_LABELS: Record<SearchHit['kind'], string> = {
  archive: '档案',
  evidence: '证据',
  person: '人物',
  experiment: '实验',
  theory: '理论',
};

/* ------------------------------------------------------------------ */
/* 时间线分组                                                          */
/* ------------------------------------------------------------------ */

interface DecadeGroup {
  key: string;
  label: string;
  archives: ArchiveDoc[];
}

interface CenturyGroup {
  key: string;
  label: string;
  count: number;
  decades: DecadeGroup[];
}

/** 按世纪 > 年代分组；年份不详（编者材料）单独放在最后。 */
function groupArchives(archives: ArchiveDoc[]): CenturyGroup[] {
  const dated = archives
    .filter((archive): archive is ArchiveDoc & { year: number } => archive.year !== null)
    .sort((a, b) => a.year - b.year);
  const undated = archives.filter((archive) => archive.year === null);

  const centuries = new Map<number, Map<number, ArchiveDoc[]>>();
  for (const archive of dated) {
    const century = Math.floor(archive.year / 100) + 1;
    const decade = Math.floor(archive.year / 10) * 10;
    const decades = centuries.get(century) ?? new Map<number, ArchiveDoc[]>();
    const list = decades.get(decade) ?? [];
    list.push(archive);
    decades.set(decade, list);
    centuries.set(century, decades);
  }

  const groups: CenturyGroup[] = [...centuries.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([century, decades]) => {
      const decadeGroups: DecadeGroup[] = [...decades.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([decade, list]) => ({
          key: `${decade}`,
          label: `${decade}年代`,
          archives: list,
        }));
      return {
        key: `century-${century}`,
        label: `${century}世纪`,
        count: decadeGroups.reduce((sum, group) => sum + group.archives.length, 0),
        decades: decadeGroups,
      };
    });

  if (undated.length > 0) {
    groups.push({
      key: 'unknown',
      label: '年份不详 · 编者材料',
      count: undated.length,
      decades: [{ key: 'unknown', label: '无年代', archives: undated }],
    });
  }

  return groups;
}

/* ------------------------------------------------------------------ */
/* 共享小工具                                                          */
/* ------------------------------------------------------------------ */

function archivesOfPerson(personId: string): ArchiveDoc[] {
  return content.archives.filter(
    (archive) => archive.authorId === personId || archive.personIds.includes(personId),
  );
}

function evidenceOfPerson(personId: string): Evidence[] {
  return content.evidence.filter((evidence) => evidence.personIds.includes(personId));
}

function archivesOfExperiment(experiment: Experiment): ArchiveDoc[] {
  return experiment.archiveIds
    .map((id) => content.archives.find((archive) => archive.id === id))
    .filter((archive): archive is ArchiveDoc => archive !== undefined);
}

function evidenceOfIds(ids: string[]): Evidence[] {
  return ids
    .map((id) => evidenceById(id))
    .filter((evidence): evidence is Evidence => evidence !== undefined);
}

/* ------------------------------------------------------------------ */
/* 主组件                                                              */
/* ------------------------------------------------------------------ */

export function IndexHub() {
  const [tab, setTab] = useState<IndexTab>('timeline');
  const [query, setQuery] = useState('');
  const [expandedArchive, setExpandedArchive] = useState<string | null>(null);
  const [expandedPerson, setExpandedPerson] = useState<string | null>(null);
  const [expandedExperiment, setExpandedExperiment] = useState<string | null>(null);
  const [highlightTheory, setHighlightTheory] = useState<string | null>(null);
  const [highlightEvidence, setHighlightEvidence] = useState<string | null>(null);

  const readArchiveIds = useGameStore((state) => state.readArchiveIds);
  const readSet = useMemo(() => new Set(readArchiveIds), [readArchiveIds]);

  const groups = useMemo(() => groupArchives(content.archives), []);
  const hits = useMemo(() => (query.trim() ? searchAll(query) : []), [query]);

  const countFor = (id: IndexTab): number => {
    if (id === 'timeline') return content.archives.length;
    if (id === 'people') return content.people.length;
    if (id === 'experiments') return content.experiments.length;
    return content.theories.length;
  };

  /** 检索命中：切到对应分类并内联展开，不依赖其它面板。 */
  const openHit = (hit: SearchHit) => {
    switch (hit.kind) {
      case 'archive':
        setTab('timeline');
        setExpandedArchive(hit.id);
        setHighlightEvidence(null);
        break;
      case 'person':
        setTab('people');
        setExpandedPerson(hit.id);
        break;
      case 'experiment':
        setTab('experiments');
        setExpandedExperiment(hit.id);
        break;
      case 'theory':
        setTab('theories');
        setHighlightTheory(hit.id);
        break;
      case 'evidence': {
        const evidence = evidenceById(hit.id);
        if (!evidence) break;
        setTab('timeline');
        setExpandedArchive(evidence.archiveId);
        setHighlightEvidence(evidence.id);
        break;
      }
    }
    setQuery('');
  };

  const toggleArchive = (id: string) => {
    setExpandedArchive((current) => (current === id ? null : id));
    setHighlightEvidence(null);
  };
  const togglePerson = (id: string) => setExpandedPerson((current) => (current === id ? null : id));
  const toggleExperiment = (id: string) =>
    setExpandedExperiment((current) => (current === id ? null : id));

  return (
    <div className="index-hub" data-testid="index-hub">
      <header className="index-hub__head">
        <div className="index-hub__title">
          <h2 className="index-hub__heading">档案索引</h2>
          <p className="muted small">
            按时间、人物、实验与理论浏览这批材料。索引只负责定位，不替代档案本身。
          </p>
        </div>

        <div className="index-search">
          <input
            type="search"
            className="input"
            placeholder="检索档案、证据、人物、实验、理论…"
            aria-label="检索档案索引"
            data-testid="index-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query.trim() && (
            <span className="chip chip--static">
              检索「{query.trim()}」· {hits.length} 条
            </span>
          )}
        </div>

        <div className="index-tabs" role="tablist" aria-label="索引分类">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              className={`index-tab${tab === item.id ? ' is-active' : ''}`}
              aria-selected={tab === item.id}
              title={item.hint}
              data-testid={`index-tab-${item.id}`}
              onClick={() => {
                setTab(item.id);
                setQuery('');
              }}
            >
              {item.label}
              <span className="index-tab__count">{countFor(item.id)}</span>
            </button>
          ))}
        </div>
      </header>

      <div className="index-hub__body scroll">
        {query.trim() ? (
          <SearchResults hits={hits} query={query.trim()} onOpen={openHit} />
        ) : tab === 'timeline' ? (
          <TimelineTab
            groups={groups}
            readSet={readSet}
            expandedArchive={expandedArchive}
            highlightEvidence={highlightEvidence}
            onToggleArchive={toggleArchive}
          />
        ) : tab === 'people' ? (
          <PeopleTab expandedPerson={expandedPerson} onToggle={togglePerson} />
        ) : tab === 'experiments' ? (
          <ExperimentsTab expandedExperiment={expandedExperiment} onToggle={toggleExperiment} />
        ) : (
          <TheoriesTab highlightedTheory={highlightTheory} />
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 检索结果                                                            */
/* ------------------------------------------------------------------ */

function SearchResults({
  hits,
  query,
  onOpen,
}: {
  hits: SearchHit[];
  query: string;
  onOpen: (hit: SearchHit) => void;
}) {
  if (hits.length === 0) {
    return (
      <EmptyState
        title={`没有检索到「${query}」`}
        hint="可以试试「燃素」「天平」「氧化汞」或研究者的人名。"
      />
    );
  }
  return (
    <section className="index-results" aria-label="检索结果">
      <div className="section-title">
        检索结果 <span className="chip chip--static">{hits.length}</span>
      </div>
      <div className="index-results__list">
        {hits.map((hit) => (
          <button
            key={`${hit.kind}:${hit.id}`}
            type="button"
            className="index-result"
            data-testid={`index-hit-${hit.kind}-${hit.id}`}
            onClick={() => onOpen(hit)}
          >
            <span className="chip chip--static index-result__kind">{SEARCH_KIND_LABELS[hit.kind]}</span>
            <span className="index-result__title">{hit.title}</span>
            <span className="index-result__snippet small muted">{hit.snippet}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 时间线                                                              */
/* ------------------------------------------------------------------ */

function TimelineTab({
  groups,
  readSet,
  expandedArchive,
  highlightEvidence,
  onToggleArchive,
}: {
  groups: CenturyGroup[];
  readSet: Set<string>;
  expandedArchive: string | null;
  highlightEvidence: string | null;
  onToggleArchive: (id: string) => void;
}) {
  if (groups.length === 0) {
    return <EmptyState title="档案室是空的" hint="没有可索引的档案。" />;
  }
  return (
    <div className="timeline">
      {groups.map((group) => (
        <div className="timeline__century" key={group.key}>
          <Collapsible title={group.label} count={group.count} defaultOpen>
            {group.decades.map((decade) => (
              <div className="timeline__decade" key={`${group.key}-${decade.key}`}>
                <div className="timeline__decade-label">{decade.label}</div>
                {decade.archives.map((archive) => {
                  const expanded = expandedArchive === archive.id;
                  return (
                    <div
                      className={`timeline-item${expanded ? ' is-open' : ''}`}
                      key={archive.id}
                    >
                      <button
                        type="button"
                        className="timeline-item__head"
                        aria-expanded={expanded}
                        data-testid={`index-archive-${archive.id}`}
                        onClick={() => onToggleArchive(archive.id)}
                      >
                        <span className="timeline-item__year">{archive.year ?? '—'}</span>
                        <span className="timeline-item__main">
                          <span className="timeline-item__title">{archive.title}</span>
                          <span className="timeline-item__meta small muted">
                            {authorNameOf(archive)}
                            {archive.titleOriginal ? ` · ${archive.titleOriginal}` : ''}
                            {' · '}
                            {archive.yearLabel}
                          </span>
                        </span>
                        <span className="chip chip--static">
                          {ARCHIVE_KIND_LABELS[archive.kind]}
                        </span>
                        <span className={`chip chip--static${readSet.has(archive.id) ? ' chip--read' : ' chip--unread'}`}>
                          {readSet.has(archive.id) ? '已读' : '未读'}
                        </span>
                      </button>
                      {expanded && (
                        <ArchiveDetail
                          archive={archive}
                          highlightEvidence={highlightEvidence}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </Collapsible>
        </div>
      ))}
    </div>
  );
}

function ArchiveDetail({
  archive,
  highlightEvidence,
}: {
  archive: ArchiveDoc;
  highlightEvidence: string | null;
}) {
  const evidence = evidenceOfArchive(archive.id);
  const counts = countByKind(evidence);

  return (
    <div className="timeline-detail" data-testid={`index-archive-detail-${archive.id}`}>
      <p className="timeline-detail__summary">{archive.summary}</p>

      <div className="timeline-detail__context">
        <span className="meta-label">历史背景（编者撰写，第二层文本）</span>
        <p className="small">{archive.context}</p>
      </div>

      <div className="meta-grid">
        <div className="meta-grid__cell">
          <span className="meta-label">作者</span>
          {archive.authorId === 'editor' ? (
            <span className="small">编者（游戏原创材料）</span>
          ) : (
            <PersonChip personId={archive.authorId} />
          )}
        </div>
        <div className="meta-grid__cell">
          <span className="meta-label">档案类型</span>
          <span className="small">{ARCHIVE_KIND_LABELS[archive.kind]}</span>
        </div>
        <div className="meta-grid__cell meta-grid__cell--wide">
          <span className="meta-label">来源</span>
          <span className="small">{archive.source.citation}</span>
        </div>
        <div className="meta-grid__cell meta-grid__cell--wide">
          <span className="meta-label">文本层次</span>
          <span className="small">
            {AUTHENTICITY_LABELS[archive.source.authenticity]} ——{' '}
            <span className="muted">{AUTHENTICITY_HINTS[archive.source.authenticity]}</span>
          </span>
        </div>
        {archive.place && (
          <div className="meta-grid__cell">
            <span className="meta-label">地点</span>
            <span className="small">{archive.place}</span>
          </div>
        )}
        <div className="meta-grid__cell">
          <span className="meta-label">相关人物</span>
          <span className="meta-grid__people">
            {archive.personIds.map((personId) => (
              <PersonChip key={personId} personId={personId} />
            ))}
          </span>
        </div>
      </div>

      <div className="section-title">
        关键证据 <span className="chip chip--static">{evidence.length}</span>
      </div>
      {evidence.length === 0 ? (
        <p className="muted small">这份档案暂时没有被提取为证据的条目。</p>
      ) : (
        <ul className="evidence-list">
          {evidence.map((item) => (
            <li
              key={item.id}
              className={`evidence-list__item${highlightEvidence === item.id ? ' is-highlight' : ''}`}
              data-testid={`index-evidence-${item.id}`}
            >
              <span className="evidence-list__badges">
                <RelationBadge relation="derives" />
                <KindBadge kind={item.kind} />
              </span>
              <span className="evidence-list__body">
                <strong>{item.label}</strong>
                <span className="small muted">{item.statement}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="section-title">证据类型分布</div>
      <div className="kind-distribution">
        {EVIDENCE_KIND_ORDER.filter((kind) => counts[kind] > 0).map((kind) => (
          <div className="kind-distribution__row" key={kind}>
            <span className="kind-distribution__label">
              <span className={`kind-dot kind--${kind}`} aria-hidden="true" />
              {EVIDENCE_KIND_LABELS[kind]}
            </span>
            <span className="kind-distribution__track">
              <span
                className={`kind-distribution__bar kind--${kind}`}
                style={{ width: `${Math.round((counts[kind] / evidence.length) * 100)}%` }}
              />
            </span>
            <span className="kind-distribution__count">{counts[kind]}</span>
          </div>
        ))}
      </div>

      <div className="notice">
        <span>
          在档案室中阅读：<strong>{archive.title}</strong>（档案编号 <code>{archive.id}</code>）。
          索引只给出位置与上下文；正文阅读与证据提取在「档案室」面板完成。
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 人物                                                                */
/* ------------------------------------------------------------------ */

function PeopleTab({
  expandedPerson,
  onToggle,
}: {
  expandedPerson: string | null;
  onToggle: (id: string) => void;
}) {
  if (content.people.length === 0) {
    return <EmptyState title="还没有人物条目" hint="内容数据中未收录人物。" />;
  }
  return (
    <div className="person-grid">
      {content.people.map((person) => (
        <PersonCard
          key={person.id}
          person={person}
          expanded={expandedPerson === person.id}
          onToggle={() => onToggle(person.id)}
        />
      ))}
    </div>
  );
}

function PersonCard({
  person,
  expanded,
  onToggle,
}: {
  person: Person;
  expanded: boolean;
  onToggle: () => void;
}) {
  const archives = archivesOfPerson(person.id);
  const evidence = evidenceOfPerson(person.id);
  const theories = content.theories.filter((theory) => theory.personIds.includes(person.id));

  return (
    <article className={`person-card${expanded ? ' is-open' : ''}`}>
      <button
        type="button"
        className="person-card__head"
        aria-expanded={expanded}
        data-testid={`index-person-${person.id}`}
        onClick={onToggle}
      >
        <span className="person-card__avatar" style={{ background: person.color }} aria-hidden="true">
          {person.monogram}
        </span>
        <span className="person-card__names">
          <span className="person-card__name">{person.name}</span>
          <span className="person-card__original small muted">
            {person.nameOriginal} · {person.lifespan}
          </span>
          <span className="person-card__role small">{person.role}</span>
        </span>
        <span className="person-card__toggle" aria-hidden="true">
          {expanded ? '▾' : '▸'}
        </span>
      </button>

      <div className="person-card__tags">
        <span className="chip chip--static">{archives.length} 份档案</span>
        {theories.map((theory) => (
          <span className="tag" key={theory.id}>
            {theory.name}
          </span>
        ))}
      </div>

      {expanded && (
        <div className="person-card__body">
          <p className="person-card__bio">{person.bio}</p>

          <div className="section-title">相关档案</div>
          {archives.length === 0 ? (
            <p className="muted small">没有直接关联的档案。</p>
          ) : (
            <ul className="plain-list">
              {archives.map((archive) => (
                <li key={archive.id}>
                  <strong>{archive.title}</strong>
                  <span className="small muted"> · {archive.yearLabel}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="section-title">
            相关证据 <span className="chip chip--static">{evidence.length}</span>
          </div>
          {evidence.length === 0 ? (
            <p className="muted small">没有以这位人物为主要报告者的证据。</p>
          ) : (
            <ul className="evidence-list">
              {evidence.map((item) => (
                <li key={item.id} className="evidence-list__item">
                  <span className="evidence-list__badges">
                    <RelationBadge relation="reports" />
                    <KindBadge kind={item.kind} />
                  </span>
                  <span className="evidence-list__body">
                    <strong>{item.label}</strong>
                    <span className="small muted">{item.statement}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* 实验                                                                */
/* ------------------------------------------------------------------ */

function ExperimentsTab({
  expandedExperiment,
  onToggle,
}: {
  expandedExperiment: string | null;
  onToggle: (id: string) => void;
}) {
  if (content.experiments.length === 0) {
    return <EmptyState title="还没有实验条目" hint="内容数据中未收录实验。" />;
  }
  return (
    <div className="experiment-grid">
      {content.experiments.map((experiment) => (
        <ExperimentCard
          key={experiment.id}
          experiment={experiment}
          expanded={expandedExperiment === experiment.id}
          onToggle={() => onToggle(experiment.id)}
        />
      ))}
    </div>
  );
}

function ExperimentCard({
  experiment,
  expanded,
  onToggle,
}: {
  experiment: Experiment;
  expanded: boolean;
  onToggle: () => void;
}) {
  const archives = archivesOfExperiment(experiment);
  const evidence = evidenceOfIds(experiment.evidenceIds);

  return (
    <article className={`experiment-card${expanded ? ' is-open' : ''}`}>
      <button
        type="button"
        className="experiment-card__head"
        aria-expanded={expanded}
        data-testid={`index-experiment-${experiment.id}`}
        onClick={onToggle}
      >
        <span className="experiment-card__main">
          <span className="experiment-card__title">{experiment.title}</span>
          <span className="small muted">{experiment.yearLabel}</span>
        </span>
        <span className="experiment-card__people">
          {experiment.personIds.map((personId) => (
            <PersonChip key={personId} personId={personId} />
          ))}
        </span>
        <span className="experiment-card__toggle" aria-hidden="true">
          {expanded ? '▾' : '▸'}
        </span>
      </button>

      {expanded && (
        <div className="experiment-card__body">
          <div className="experiment-block">
            <h4>仪器与材料</h4>
            <p>{experiment.apparatus}</p>
          </div>

          <div className="experiment-block">
            <h4>步骤</h4>
            <ol className="procedure-list">
              {experiment.procedure.map((step, index) => (
                <li key={`${experiment.id}-step-${index}`}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="experiment-block experiment-block--observations">
            <h4>
              观察到的现象
              <span className="experiment-block__note">观察记录，不是结论</span>
            </h4>
            <ul className="observation-list">
              {experiment.observations.map((observation, index) => (
                <li key={`${experiment.id}-obs-${index}`}>{observation}</li>
              ))}
            </ul>
            <p className="small muted">
              以上只记录看到了什么，不包含「为什么」。对现象的解释属于理论层，见「理论」页签。
            </p>
          </div>

          <div className="section-title">相关档案</div>
          {archives.length === 0 ? (
            <p className="muted small">这次实验没有直接对应的档案。</p>
          ) : (
            <ul className="plain-list">
              {archives.map((archive) => (
                <li key={archive.id}>
                  <strong>{archive.title}</strong>
                  <span className="small muted"> · {archive.yearLabel}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="section-title">
            可提取证据 <span className="chip chip--static">{evidence.length}</span>
          </div>
          {evidence.length === 0 ? (
            <p className="muted small">暂时没有与这次实验对应的证据条目。</p>
          ) : (
            <ul className="evidence-list">
              {evidence.map((item) => (
                <li key={item.id} className="evidence-list__item">
                  <span className="evidence-list__badges">
                    <KindBadge kind={item.kind} />
                  </span>
                  <span className="evidence-list__body">
                    <strong>{item.label}</strong>
                    <span className="small muted">{item.statement}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* 理论                                                                */
/* ------------------------------------------------------------------ */

function TheoriesTab({ highlightedTheory }: { highlightedTheory: string | null }) {
  const historical = content.theories.filter((theory) => theory.status === 'historical');
  const modern = content.theories.filter((theory) => theory.status === 'modern');

  if (content.theories.length === 0) {
    return <EmptyState title="还没有理论条目" hint="内容数据中未收录理论。" />;
  }

  return (
    <div className="theories">
      <div className="notice notice--warn theory-warning">
        <strong>理论 ≠ 事实。</strong>
        下面列出的是历史人物对现象的解释，以及这些解释面对的困难。它们不是游戏给出的「正确答案」，
        也不因为后来被取代就变成愚蠢的迷信 —— 请自己判断哪条证据让旧解释难以维持。
      </div>

      <div className="theories__group">
        <Collapsible title="历史理论" count={historical.length} defaultOpen>
          <div className="theory-grid">
            {historical.map((theory) => (
              <TheoryCard
                key={theory.id}
                theory={theory}
                highlighted={highlightedTheory === theory.id}
              />
            ))}
          </div>
        </Collapsible>
      </div>

      <div className="theories__group">
        <Collapsible title="后世 / 现代解释" count={modern.length} defaultOpen>
          <div className="theory-grid">
            {modern.map((theory) => (
              <TheoryCard
                key={theory.id}
                theory={theory}
                highlighted={highlightedTheory === theory.id}
              />
            ))}
          </div>
        </Collapsible>
      </div>
    </div>
  );
}

function TheoryCard({ theory, highlighted }: { theory: Theory; highlighted: boolean }) {
  const evidence = evidenceOfIds(theory.evidenceIds);

  return (
    <article
      className={`theory-card theory-card--${theory.status}${highlighted ? ' is-highlight' : ''}`}
      data-testid={`index-theory-${theory.id}`}
    >
      <header className="theory-card__head">
        <h3 className="theory-card__name">{theory.name}</h3>
        <span className="chip chip--static">{theory.yearLabel}</span>
        <span className={`theory-card__status theory-card__status--${theory.status}`}>
          {theory.status === 'historical' ? '历史解释' : '后世解释'}
        </span>
      </header>

      <div className="theory-card__proponents small">
        <span className="meta-label">提出者</span>
        {theory.proponents.map((proponent) => (
          <span className="tag" key={proponent}>
            {proponent}
          </span>
        ))}
      </div>

      <div className="theory-card__columns">
        <section className="theory-block theory-block--claims">
          <h4>核心主张</h4>
          <ul>
            {theory.claims.map((claim, index) => (
              <li key={`${theory.id}-claim-${index}`}>{claim}</li>
            ))}
          </ul>
        </section>
        <section className="theory-block theory-block--explains">
          <h4>能解释的现象</h4>
          <ul>
            {theory.explains.map((item, index) => (
              <li key={`${theory.id}-explain-${index}`}>{item}</li>
            ))}
          </ul>
        </section>
        <section className="theory-block theory-block--difficulties">
          <h4>面对的困难</h4>
          <ul>
            {theory.difficulties.map((item, index) => (
              <li key={`${theory.id}-difficulty-${index}`}>{item}</li>
            ))}
          </ul>
        </section>
      </div>

      <div className="theory-card__evidence">
        <span className="meta-label">相关证据</span>
        <ul className="theory-evidence-list">
          {evidence.map((item) => (
            <li key={item.id}>
              <KindBadge kind={item.kind} />
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      </div>

      <footer className="theory-card__footer small muted">
        这是解释，不是事实：主张、解释能力与困难需要分别阅读。
      </footer>
    </article>
  );
}

export default IndexHub;
