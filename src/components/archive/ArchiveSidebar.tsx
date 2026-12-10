/**
 * 档案室左栏：检索 / 筛选 / 问题簇入口 / 阅读进度 / 档案列表。
 *
 * 检索使用 src/lib/search.ts 的 searchAll（跨档案、证据、人物、理论、实验），
 * 结果按设计文档 §10.1 的分类分组展示；检索态下用结果列表替换档案列表。
 */
import { useMemo } from 'react';
import type { ArchiveDoc, ArchiveKind, SearchHit } from '../../types';
import { content } from '../../data';
import { authorNameOf } from '../../data';
import { ARCHIVE_KIND_LABELS } from '../../lib/labels';
import { searchAll } from '../../lib/search';
import { EmptyState, Meter } from '../ui/atoms';
import {
  groupHits,
  hasActiveFilters,
  hasFilterConditions,
  kindsPresent,
  peopleOfArchives,
  type ArchiveFilters,
} from './shared';

export interface ArchiveSidebarProps {
  filters: ArchiveFilters;
  onFiltersChange: (patch: Partial<ArchiveFilters>) => void;
  onClearFilters: () => void;
  /** 已应用筛选的档案（保持数据原始顺序） */
  archives: ArchiveDoc[];
  allArchives: ArchiveDoc[];
  selectedId: string | null;
  onSelect: (archiveId: string) => void;
  readIds: ReadonlySet<string>;
  onCluster: (clusterId: string) => void;
  onHitSelect: (hit: SearchHit) => void;
}

export function ArchiveSidebar({
  filters,
  onFiltersChange,
  onClearFilters,
  archives,
  allArchives,
  selectedId,
  onSelect,
  readIds,
  onCluster,
  onHitSelect,
}: ArchiveSidebarProps) {
  const searching = filters.query.trim().length > 0;
  const hits = useMemo(
    () => (searching ? searchAll(filters.query, 80) : []),
    [searching, filters.query],
  );
  const groupedHits = useMemo(() => groupHits(hits), [hits]);
  const kinds = useMemo(() => kindsPresent(allArchives), [allArchives]);
  const people = useMemo(() => peopleOfArchives(allArchives), [allArchives]);
  const clusters = content.chapter.questionClusters;
  const readCount = useMemo(
    () => allArchives.filter((doc) => readIds.has(doc.id)).length,
    [allArchives, readIds],
  );

  const toggleKind = (kind: ArchiveKind) => {
    const active = filters.kinds.includes(kind);
    onFiltersChange({
      kinds: active ? filters.kinds.filter((item) => item !== kind) : [...filters.kinds, kind],
    });
  };

  return (
    <aside className="archive-sidebar" aria-label="档案检索与列表">
      <div className="archive-sidebar__top">
        <div className="archive-search">
          <input
            type="search"
            className="input archive-search__input"
            data-testid="archive-search"
            value={filters.query}
            onChange={(event) => onFiltersChange({ query: event.target.value })}
            placeholder="检索档案、证据、人物、理论、实验…"
            aria-label="检索档案室"
          />
          {searching && (
            <button
              type="button"
              className="btn btn--ghost btn--small archive-search__clear"
              onClick={() => onFiltersChange({ query: '' })}
              aria-label="清除检索"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {searching ? (
        <div className="archive-sidebar__scroll scroll" data-testid="archive-search-results">
          <div className="archive-hits__summary small muted">
            检索「{filters.query.trim()}」共 {hits.length} 条匹配
          </div>
          {groupedHits.length === 0 ? (
            <EmptyState title="没有找到匹配项" hint="换一个关键词，或清除检索后浏览档案列表。" />
          ) : (
            groupedHits.map((group) => (
              <section key={group.kind} className="archive-hits" aria-label={`${group.label}结果`}>
                <div className="archive-hits__title">
                  <span>{group.label}</span>
                  <span className="chip chip--static">{group.hits.length}</span>
                </div>
                {group.hits.map((hit) => (
                  <button
                    key={`${hit.kind}-${hit.id}`}
                    type="button"
                    className="archive-hit"
                    data-testid={`search-hit-${hit.kind}-${hit.id}`}
                    onClick={() => onHitSelect(hit)}
                    title={hit.snippet}
                  >
                    <span className="archive-hit__title">{hit.title}</span>
                    <span className="archive-hit__snippet">{hit.snippet}</span>
                  </button>
                ))}
              </section>
            ))
          )}
        </div>
      ) : (
        <>
          <div className="archive-sidebar__filters scroll">
            <section className="archive-sidebar__section">
              <div className="section-title">
                <span>问题簇</span>
                <span className="small muted" style={{ textTransform: 'none', letterSpacing: 0 }}>
                  {clusters.length}
                </span>
              </div>
              <div className="archive-clusters">
                {clusters.map((cluster, index) => {
                  const active = filters.clusterId === cluster.id;
                  return (
                    <button
                      key={cluster.id}
                      type="button"
                      data-testid={`cluster-${cluster.id}`}
                      className={`archive-cluster${active ? ' archive-cluster--active' : ''}`}
                      aria-pressed={active}
                      title={`${cluster.question}\n\n${cluster.summary}`}
                      onClick={() => onCluster(cluster.id)}
                    >
                      <span className="archive-cluster__index">{String(index + 1).padStart(2, '0')}</span>
                      <span className="archive-cluster__text">{cluster.title}</span>
                      <span className="archive-cluster__count">{cluster.archiveIds.length}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="archive-sidebar__section">
              <div className="section-title">
                <span>筛选</span>
                {hasFilterConditions(filters) && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--small"
                    onClick={onClearFilters}
                    style={{ textTransform: 'none', letterSpacing: 0 }}
                  >
                    清除
                  </button>
                )}
              </div>
              <div className="archive-kinds" role="group" aria-label="按档案类型筛选">
                <button
                  type="button"
                  className={`chip archive-kind${filters.kinds.length === 0 ? ' archive-kind--active' : ''}`}
                  aria-pressed={filters.kinds.length === 0}
                  onClick={() => onFiltersChange({ kinds: [] })}
                >
                  全部
                </button>
                {kinds.map((kind) => {
                  const active = filters.kinds.includes(kind);
                  return (
                    <button
                      key={kind}
                      type="button"
                      data-testid={`filter-kind-${kind}`}
                      className={`chip archive-kind${active ? ' archive-kind--active' : ''}`}
                      aria-pressed={active}
                      onClick={() => toggleKind(kind)}
                    >
                      {ARCHIVE_KIND_LABELS[kind]}
                    </button>
                  );
                })}
              </div>
              <label className="archive-person">
                <span className="visually-hidden">按人物筛选</span>
                <select
                  className="select"
                  data-testid="filter-person"
                  value={filters.personId}
                  onChange={(event) => onFiltersChange({ personId: event.target.value })}
                >
                  <option value="">全部人物</option>
                  {people.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className={`archive-toggle${filters.unreadOnly ? ' archive-toggle--on' : ''}`}
                data-testid="filter-unread"
                aria-pressed={filters.unreadOnly}
                onClick={() => onFiltersChange({ unreadOnly: !filters.unreadOnly })}
              >
                <span className="archive-toggle__box" aria-hidden="true">
                  {filters.unreadOnly ? '✓' : ''}
                </span>
                只看未读
              </button>
            </section>

            <section className="archive-sidebar__section archive-progress">
              <div className="archive-progress__label">
                <span>阅读进度</span>
                <span>
                  <strong>{readCount}</strong> / {allArchives.length}
                </span>
              </div>
              <Meter value={readCount} total={allArchives.length} />
            </section>
          </div>

          {hasActiveFilters(filters) && (
            <div className="archive-sidebar__banner small">
              <span>已筛选：{archives.length} 份档案</span>
              <button type="button" className="btn btn--ghost btn--small" onClick={onClearFilters}>
                清除筛选
              </button>
            </div>
          )}

          <div
            className="archive-sidebar__list scroll"
            data-testid="archive-list"
            role="listbox"
            aria-label="档案列表"
          >
            {archives.length === 0 ? (
              <EmptyState title="没有符合条件的档案" hint="试试清除筛选，或改换人物与档案类型。" />
            ) : (
              archives.map((doc) => {
                const active = selectedId === doc.id;
                const read = readIds.has(doc.id);
                return (
                  <button
                    key={doc.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    aria-current={active ? 'true' : undefined}
                    data-testid={`archive-item-${doc.id}`}
                    className={`archive-item${active ? ' archive-item--active' : ''}${read ? ' archive-item--read' : ''}`}
                    onClick={() => onSelect(doc.id)}
                  >
                    <span className="archive-item__top">
                      <span className="archive-item__title">{doc.title}</span>
                      <span
                        className={`archive-item__readmark${read ? ' archive-item__readmark--read' : ''}`}
                        title={read ? '已读' : '未读'}
                        aria-label={read ? '已读' : '未读'}
                      >
                        {read ? '✓' : '●'}
                      </span>
                    </span>
                    <span className="archive-item__meta">
                      <span className="chip chip--static">{ARCHIVE_KIND_LABELS[doc.kind]}</span>
                      <span className="archive-item__author">{authorNameOf(doc)}</span>
                      <span className="muted archive-item__year">{doc.yearLabel}</span>
                    </span>
                    <span className="archive-item__summary">{doc.summary}</span>
                  </button>
                );
              })
            )}
          </div>
        </>
      )}
    </aside>
  );
}

export default ArchiveSidebar;
