/**
 * 档案室主界面（设计文档 §10.1「档案室」）。
 *
 * 三栏：左侧检索/筛选/问题簇与档案列表，中间阅读区，右侧证据提取面板。
 * 数据全部来自只读内容（src/data），玩家状态只经由 store action 修改：
 * - 打开档案 → markArchiveRead
 * - 提取证据 → extractEvidence
 * - 钉到调查墙 → pinEvidence
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SearchHit } from '../../types';
import {
  archiveById,
  content,
  evidenceById,
  evidenceOfArchive,
  experimentById,
  personById,
  theoryById,
} from '../../data';
import { useGameStore } from '../../store/gameStore';
import ArchiveSidebar from './ArchiveSidebar';
import ArchiveReader from './ArchiveReader';
import EvidenceRail from './EvidenceRail';
import {
  archivesOfCluster,
  defaultArchiveId,
  filterArchives,
  hasFilterConditions,
  INITIAL_FILTERS,
  type ArchiveDetail,
  type ArchiveFilters,
} from './shared';
import './archive.css';

export interface ArchiveRoomProps {
  /** 从首页进入时希望直接打开的档案（例如从「未知物质」样本点进来） */
  initialArchiveId?: string;
  /** 摘录成功后打开线索板（ARG 式调查：阅读与整理即时循环） */
  onOpenClueBoard?: () => void;
}

export function ArchiveRoom({ initialArchiveId, onOpenClueBoard }: ArchiveRoomProps = {}) {
  const readArchiveIds = useGameStore((state) => state.readArchiveIds);
  const extractedEvidenceIds = useGameStore((state) => state.extractedEvidenceIds);
  const items = useGameStore((state) => state.items);
  const traceTarget = useGameStore((state) => state.traceTarget);
  const markArchiveRead = useGameStore((state) => state.markArchiveRead);
  const extractEvidence = useGameStore((state) => state.extractEvidence);
  const pinEvidence = useGameStore((state) => state.pinEvidence);

  const [filters, setFilters] = useState<ArchiveFilters>(INITIAL_FILTERS);
  // 默认选中第一份未读档案；若从首页指定了档案，则优先打开它。
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (initialArchiveId && archiveById(initialArchiveId)) return initialArchiveId;
    return defaultArchiveId(content.archives, new Set(useGameStore.getState().readArchiveIds));
  });
  const [detail, setDetail] = useState<ArchiveDetail | null>(null);
  const [focusEvidenceId, setFocusEvidenceId] = useState<string | null>(null);
  const [railOpen, setRailOpen] = useState(false);
  /** 与 archive.css 的 1180px 断点保持一致：窄屏时右栏是抽屉 */
  const [narrowViewport, setNarrowViewport] = useState(false);

  const readIds = useMemo(() => new Set(readArchiveIds), [readArchiveIds]);
  const extractedIds = useMemo(() => new Set(extractedEvidenceIds), [extractedEvidenceIds]);

  // 内容数据可能被替换/扩充：选中项失效时回退到第一份档案
  const activeId =
    selectedId && archiveById(selectedId) ? selectedId : (content.archives[0]?.id ?? null);
  const activeDoc = activeId ? (archiveById(activeId) ?? null) : null;
  const activeEvidence = useMemo(
    () => (activeId ? evidenceOfArchive(activeId) : []),
    [activeId],
  );

  useEffect(() => {
    if (activeId) markArchiveRead(activeId);
  }, [activeId, markArchiveRead]);

  // 窄屏右栏是抽屉：记录断点状态，供 EvidenceRail 在抽屉关闭时加 inert。
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(max-width: 1180px)');
    setNarrowViewport(media.matches);
    const handleChange = (event: MediaQueryListEvent) => setNarrowViewport(event.matches);
    media.addEventListener?.('change', handleChange);
    return () => {
      media.removeEventListener?.('change', handleChange);
    };
  }, []);

  const visibleArchives = useMemo(
    () => filterArchives(content.archives, filters, readIds),
    [filters, readIds],
  );

  // 上一份/下一份在当前可见列表里移动；若当前档案不在可见列表里则按全部档案移动
  const navIds = useMemo(() => {
    const visibleIds = visibleArchives.map((doc) => doc.id);
    if (activeId && visibleIds.includes(activeId)) return visibleIds;
    return content.archives.map((doc) => doc.id);
  }, [visibleArchives, activeId]);
  const position = activeId ? navIds.indexOf(activeId) : -1;

  const selectArchive = useCallback((archiveId: string, evidenceId: string | null = null) => {
    setSelectedId(archiveId);
    setDetail(null);
    setFocusEvidenceId(evidenceId);
  }, []);

  // 来源追溯：线索板 / 证据卡请求「回到原文」时，nonce 变化就定位一次。
  // 目标档案不同则先切换选中档案，再由 ArchiveReader 负责高亮与滚动。
  const lastTraceNonce = useRef(0);
  useEffect(() => {
    if (!traceTarget) return;
    if (lastTraceNonce.current === traceTarget.nonce) return;
    lastTraceNonce.current = traceTarget.nonce;
    if (traceTarget.archiveId !== activeId && archiveById(traceTarget.archiveId)) {
      selectArchive(traceTarget.archiveId);
    }
  }, [activeId, selectArchive, traceTarget]);

  const handleFiltersChange = useCallback((patch: Partial<ArchiveFilters>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
  }, []);

  const handleClearFilters = useCallback(() => {
    setFilters((previous) => ({ ...INITIAL_FILTERS, query: previous.query }));
  }, []);

  const handleCluster = useCallback(
    (clusterId: string) => {
      setFilters((previous) => ({
        ...previous,
        clusterId: previous.clusterId === clusterId ? null : clusterId,
      }));
      if (filters.clusterId === clusterId) return;
      const candidates = archivesOfCluster(clusterId);
      const target = candidates.find((doc) => !readIds.has(doc.id)) ?? candidates[0];
      if (target) selectArchive(target.id);
    },
    [filters.clusterId, readIds, selectArchive],
  );

  const openPerson = useCallback((personId: string) => {
    const person = personById(personId);
    if (!person) return;
    setDetail({ kind: 'person', person });
    setRailOpen(true);
  }, []);

  const openTheory = useCallback((theoryId: string) => {
    const theory = theoryById(theoryId);
    if (!theory) return;
    setDetail({ kind: 'theory', theory });
    setRailOpen(true);
  }, []);

  const openExperiment = useCallback((experimentId: string) => {
    const experiment = experimentById(experimentId);
    if (!experiment) return;
    setDetail({ kind: 'experiment', experiment });
    setRailOpen(true);
  }, []);

  const handleHitSelect = useCallback(
    (hit: SearchHit) => {
      switch (hit.kind) {
        case 'archive':
          selectArchive(hit.id);
          break;
        case 'evidence': {
          const evidence = evidenceById(hit.id);
          if (!evidence) break;
          selectArchive(evidence.archiveId, evidence.id);
          setRailOpen(true);
          break;
        }
        case 'person':
          openPerson(hit.id);
          break;
        case 'theory':
          openTheory(hit.id);
          break;
        case 'experiment':
          openExperiment(hit.id);
          break;
      }
    },
    [openExperiment, openPerson, openTheory, selectArchive],
  );

  const handleJumpToEvidence = useCallback(
    (archiveId: string, evidenceId: string) => {
      selectArchive(archiveId, evidenceId);
      setRailOpen(true);
    },
    [selectArchive],
  );

  const goPrev = useCallback(() => {
    if (position > 0) selectArchive(navIds[position - 1]);
  }, [navIds, position, selectArchive]);

  const goNext = useCallback(() => {
    if (position >= 0 && position < navIds.length - 1) selectArchive(navIds[position + 1]);
  }, [navIds, position, selectArchive]);

  const searching = filters.query.trim().length > 0;
  const showingFilterState = searching || hasFilterConditions(filters);

  return (
    <div
      className={`archive-room${railOpen ? ' archive-room--rail-open' : ''}`}
      data-testid="archive-room"
    >
      <ArchiveSidebar
        filters={filters}
        onFiltersChange={handleFiltersChange}
        onClearFilters={handleClearFilters}
        archives={visibleArchives}
        allArchives={content.archives}
        selectedId={activeId}
        onSelect={selectArchive}
        readIds={readIds}
        onCluster={handleCluster}
        onHitSelect={handleHitSelect}
      />

      <ArchiveReader
        doc={activeDoc}
        position={position}
        total={navIds.length}
        hasPrev={position > 0}
        hasNext={position >= 0 && position < navIds.length - 1}
        onPrev={goPrev}
        onNext={goNext}
        onOpenPerson={openPerson}
        onOpenExperiment={openExperiment}
        onOpenTheory={openTheory}
        traceTarget={traceTarget}
        onOpenClueBoard={onOpenClueBoard}
      />

      <EvidenceRail
        doc={activeDoc}
        evidence={activeEvidence}
        extractedIds={extractedIds}
        items={items}
        focusEvidenceId={focusEvidenceId}
        detail={detail}
        interactive={!narrowViewport || railOpen}
        onCloseDetail={() => setDetail(null)}
        onOpenArchive={selectArchive}
        onExtract={extractEvidence}
        onPin={pinEvidence}
        onJumpToEvidence={handleJumpToEvidence}
      />

      <button
        type="button"
        className={`archive-rail-toggle btn btn--small${railOpen ? ' btn--active' : ''}`}
        aria-expanded={railOpen}
        aria-controls="archive-rail"
        onClick={() => setRailOpen((open) => !open)}
      >
        {railOpen ? '收起证据面板' : '证据面板'}
      </button>

      {showingFilterState && (
        <span className="visually-hidden" aria-live="polite">
          当前列表共 {visibleArchives.length} 份档案
        </span>
      )}
    </div>
  );
}

export default ArchiveRoom;
