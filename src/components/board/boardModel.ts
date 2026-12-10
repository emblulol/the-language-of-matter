/**
 * 调查墙的纯逻辑层。
 *
 * 这一层只做「玩家状态 + 只读内容」→「界面数据」的映射：
 * 把 store 里的 items / edges / hypotheses / notes 变成 React Flow 的节点与边，
 * 以及关系统计、重复连接检测、假设分组等可单测的规则。
 *
 * 不包含 React 组件，也不写 store —— 渲染与交互在 InvestigationBoard.tsx。
 */
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type {
  ArchiveDoc,
  BoardEdge,
  BoardItem,
  BoardItemKind,
  Evidence,
  EvidenceKind,
  Excerpt,
  ExcerptAnchor,
  Hypothesis,
  PlayerNote,
  RelationKind,
} from '../../types';
import {
  archiveById,
  authorNameOf,
  evidenceById,
} from '../../data';
import {
  ARCHIVE_KIND_LABELS,
  HYPOTHESIS_STATUS_LABELS,
  RELATIONS,
  RELATION_MAP,
} from '../../lib/labels';
import {
  edgesArray,
  evidenceSourceLabel,
  hypothesisTally,
  itemsArray,
} from '../../lib/selectors';
import type { GameData } from '../../store/gameStore';

/** 调查墙渲染需要的最小状态切片（store 满足，测试可以用普通对象构造）。 */
export type BoardState = Pick<
  GameData,
  'items' | 'edges' | 'hypotheses' | 'notes' | 'excerpts'
>;

export const BOARD_ITEM_KIND_LABELS: Record<BoardItemKind, string> = {
  evidence: '证据',
  hypothesis: '假设',
  note: '笔记',
  archive: '档案',
  excerpt: '摘录',
};

/** MiniMap 上不同对象类型的颜色 */
export const MINIMAP_KIND_COLORS: Record<BoardItemKind, string> = {
  evidence: '#8a5a2b',
  hypothesis: '#4a3b2a',
  note: '#b8863b',
  archive: '#6b5a3e',
  excerpt: '#b08d3f',
};

/* ------------------------------------------------------------------ */
/* 节点                                                                 */
/* ------------------------------------------------------------------ */

export type EvidenceNodeData = {
  evidence: Evidence;
  sourceTitle: string;
  sourceYear: string;
  relationCount: number;
  pinned: boolean;
};

export type HypothesisNodeData = {
  hypothesis: Hypothesis;
  tally: { supports: number; refutes: number; total: number };
};

export type NoteNodeData = {
  note: PlayerNote;
};

export type ArchiveNodeData = {
  archive: ArchiveDoc;
  authorName: string;
  archiveKindLabel: string;
  evidenceCount: number;
};

/** 玩家从文献里亲手摘录的片段：卡片上要能读出原文与出处。 */
export type ExcerptNodeData = {
  excerpt: Excerpt;
  /** 来源档案标题（档案可能已被删除，因此这里存字符串而不是 id） */
  sourceTitle: string;
  /** 段落位置，例如「第 2 段 · 第 35–52 字」 */
  anchorLabel: string;
  relationCount: number;
};

export type EvidenceFlowNode = Node<EvidenceNodeData, 'evidence'>;
export type HypothesisFlowNode = Node<HypothesisNodeData, 'hypothesis'>;
export type NoteFlowNode = Node<NoteNodeData, 'note'>;
export type ArchiveFlowNode = Node<ArchiveNodeData, 'archive'>;
export type ExcerptFlowNode = Node<ExcerptNodeData, 'excerpt'>;

export type BoardFlowNode =
  | EvidenceFlowNode
  | HypothesisFlowNode
  | NoteFlowNode
  | ArchiveFlowNode
  | ExcerptFlowNode;

export interface BuildNodesOptions {
  /** 当前选中的对象 id（选中态由本组件维护，因为节点由 store 派生） */
  selectedId?: string | null;
  /** 拖拽过程中的临时位置（只在拖拽期间存在，结束时写回 store 并清空） */
  dragPositions?: Record<string, { x: number; y: number }>;
  /**
   * React Flow 量到的节点尺寸。受控模式下尺寸变化也要回填到节点上，
   * 否则 MiniMap 无法画出节点（它会跳过没有尺寸的节点）。
   */
  measurements?: Record<string, { width?: number; height?: number }>;
}

function countRelations(state: BoardState, itemId: string): number {
  return edgesArray(state.edges).filter(
    (edge) => edge.source === itemId || edge.target === itemId,
  ).length;
}

function archiveIdOfItem(item: BoardItem): string {
  return item.refId ?? item.id.replace(/^archive:/, '');
}

/**
 * 把 store.items 映射为 React Flow 节点。
 *
 * - 位置来自 item.position；拖拽中的临时位置会覆盖它。
 * - 内容对象（证据/档案/假设/笔记/摘录）只读地从 data / store 取出。
 * - 引用内容已经不存在时跳过该节点，避免渲染空卡片。
 */
export function buildBoardNodes(
  state: BoardState,
  options: BuildNodesOptions = {},
): BoardFlowNode[] {
  const dragPositions = options.dragPositions ?? {};
  const nodes: BoardFlowNode[] = [];

  for (const item of itemsArray(state.items)) {
    const position = dragPositions[item.id] ?? item.position;
    const selected = options.selectedId === item.id;
    const measured = options.measurements?.[item.id];
    // 固定过的卡片不再随手拖走；取消固定后恢复可拖动。
    const draggable = !item.pinned;

    if (item.kind === 'evidence') {
      const evidence = evidenceById(item.refId ?? item.id);
      if (!evidence) continue;
      const archive = archiveById(evidence.archiveId);
      nodes.push({
        id: item.id,
        type: 'evidence',
        position,
        selected,
        draggable,
        ...(measured ? { measured } : {}),
        data: {
          evidence,
          sourceTitle: evidenceSourceLabel(evidence),
          sourceYear: archive?.yearLabel ?? '',
          relationCount: countRelations(state, item.id),
          pinned: Boolean(item.pinned),
        },
      });
      continue;
    }

    if (item.kind === 'hypothesis') {
      const hypothesis = state.hypotheses[item.refId ?? item.id];
      if (!hypothesis) continue;
      nodes.push({
        id: item.id,
        type: 'hypothesis',
        position,
        selected,
        draggable,
        ...(measured ? { measured } : {}),
        data: {
          hypothesis,
          tally: hypothesisTally(state, hypothesis.id),
        },
      });
      continue;
    }

    if (item.kind === 'note') {
      const note = state.notes[item.refId ?? item.id];
      if (!note) continue;
      nodes.push({
        id: item.id,
        type: 'note',
        position,
        selected,
        draggable,
        ...(measured ? { measured } : {}),
        data: { note },
      });
      continue;
    }

    if (item.kind === 'excerpt') {
      // 摘录本身保存在 store.excerpts；从墙上移除时摘录仍保留（pinned 置回 false）。
      const excerpt = state.excerpts[item.refId ?? item.id];
      if (!excerpt) continue;
      const excerptArchive = archiveById(excerpt.archiveId);
      nodes.push({
        id: item.id,
        type: 'excerpt',
        position,
        selected,
        draggable,
        ...(measured ? { measured } : {}),
        data: {
          excerpt,
          sourceTitle: excerptArchive?.title ?? '未知档案',
          anchorLabel: excerptAnchorLabel(excerpt.anchor),
          relationCount: countRelations(state, item.id),
        },
      });
      continue;
    }

    const archive = archiveById(archiveIdOfItem(item));
    if (!archive) continue;
    nodes.push({
      id: item.id,
      type: 'archive',
      position,
      selected,
      draggable,
      ...(measured ? { measured } : {}),
      data: {
        archive,
        authorName: authorNameOf(archive),
        archiveKindLabel: ARCHIVE_KIND_LABELS[archive.kind],
        evidenceCount: archive.evidenceIds.length,
      },
    });
  }

  return nodes.sort((a, b) => a.id.localeCompare(b.id));
}

/* ------------------------------------------------------------------ */
/* 边                                                                   */
/* ------------------------------------------------------------------ */

export type RelationEdgeData = {
  relation: RelationKind;
  note: string;
};

export type RelationFlowEdge = Edge<RelationEdgeData, 'relation'>;

/**
 * 把 store.edges 映射为 React Flow 边。
 * 只渲染两端都还在墙上的连接；颜色与箭头由关系类型决定（设计文档 §6.2）。
 */
export function buildBoardEdges(
  state: BoardState,
  selectedEdgeId?: string | null,
): RelationFlowEdge[] {
  const result: RelationFlowEdge[] = [];
  for (const edge of edgesArray(state.edges)) {
    if (!state.items[edge.source] || !state.items[edge.target]) continue;
    const meta = RELATION_MAP[edge.relation];
    result.push({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: 'relation',
      selected: selectedEdgeId === edge.id,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: meta.color,
        width: 18,
        height: 18,
      },
      data: { relation: edge.relation, note: edge.note ?? '' },
    });
  }
  return result.sort((a, b) => a.id.localeCompare(b.id));
}

/* ------------------------------------------------------------------ */
/* 关系统计与连接规则                                                    */
/* ------------------------------------------------------------------ */

export function emptyRelationCounts(): Record<RelationKind, number> {
  const counts = {} as Record<RelationKind, number>;
  for (const relation of RELATIONS) counts[relation.kind] = 0;
  return counts;
}

/** 每种关系各有多少条（图例与统计用）。 */
export function relationCounts(
  state: Pick<BoardState, 'edges'>,
): Record<RelationKind, number> {
  const counts = emptyRelationCounts();
  for (const edge of edgesArray(state.edges)) {
    counts[edge.relation] = (counts[edge.relation] ?? 0) + 1;
  }
  return counts;
}

export interface BoardStats {
  /** 墙上的对象数 */
  nodes: number;
  evidence: number;
  hypothesesOnBoard: number;
  notes: number;
  archives: number;
  /** 玩家亲手摘录、已放在墙上的片段 */
  excerpts: number;
  /** 墙上的连接数 */
  relations: number;
  /** 玩家建立过的假设总数（含不在墙上的） */
  hypotheses: number;
  relationCounts: Record<RelationKind, number>;
}

export function boardStats(state: BoardState): BoardStats {
  const items = itemsArray(state.items);
  return {
    nodes: items.length,
    evidence: items.filter((item) => item.kind === 'evidence').length,
    hypothesesOnBoard: items.filter((item) => item.kind === 'hypothesis').length,
    notes: items.filter((item) => item.kind === 'note').length,
    archives: items.filter((item) => item.kind === 'archive').length,
    excerpts: items.filter((item) => item.kind === 'excerpt').length,
    relations: Object.keys(state.edges).length,
    hypotheses: Object.keys(state.hypotheses).length,
    relationCounts: relationCounts(state),
  };
}

/** 两个对象之间是否已有连接（方向不限，与 store.addEdge 的拒绝规则一致）。 */
export function findEdgeBetween(
  edges: Record<string, BoardEdge>,
  source: string,
  target: string,
): BoardEdge | undefined {
  return edgesArray(edges).find(
    (edge) =>
      (edge.source === source && edge.target === target) ||
      (edge.source === target && edge.target === source),
  );
}

export type ConnectionCheck =
  | { ok: true }
  | { ok: false; reason: 'self' | 'duplicate' | 'missing' };

/** 连接前置校验：自己连自己、重复连接、对象不在墙上。 */
export function checkConnection(
  state: BoardState,
  source: string,
  target: string,
): ConnectionCheck {
  if (!source || !target || source === target) return { ok: false, reason: 'self' };
  if (!state.items[source] || !state.items[target]) return { ok: false, reason: 'missing' };
  const existing = findEdgeBetween(state.edges, source, target);
  if (existing) return { ok: false, reason: 'duplicate' };
  return { ok: true };
}

export function connectionProblemMessage(reason: 'self' | 'duplicate' | 'missing'): string {
  if (reason === 'duplicate') {
    return '这两个对象之间已经有一条关系了——直接点击那条线就能修改关系或备注。';
  }
  if (reason === 'self') return '一张卡片不能和它自己建立关系。';
  return '对象已经不在墙上了，请刷新后再试。';
}

/* ------------------------------------------------------------------ */
/* 显示名称 / 时间 / 截断                                               */
/* ------------------------------------------------------------------ */

/**
 * 摘录在原文中的位置。段落从 0 开始存储，显示时从 1 开始。
 * 设计文档 §11.1：每条摘录必须保存原始文献 ID、位置和上下文。
 */
export function excerptAnchorLabel(anchor: ExcerptAnchor): string {
  const block = Number.isFinite(anchor.block) ? Math.max(0, Math.trunc(anchor.block)) : 0;
  const start = Number.isFinite(anchor.start) ? Math.max(0, Math.trunc(anchor.start)) : 0;
  const end = Number.isFinite(anchor.end) ? Math.max(start, Math.trunc(anchor.end)) : start;
  const blockLabel = `第 ${block + 1} 段`;
  if (end > start) return `${blockLabel} · 第 ${start + 1}–${end} 字`;
  return blockLabel;
}

/**
 * 一个墙对象的短名字，用于关系选择器、边检查器、关联列表。
 * 传入的 id 可以是 BoardItem.id，也可以是内容 id（证据/假设）。
 */
export function itemDisplayName(state: BoardState, itemId: string, maxLength = 22): string {
  const item = state.items[itemId];
  if (item) {
    if (item.kind === 'evidence') {
      const evidence = evidenceById(item.refId ?? item.id);
      if (evidence) return truncate(evidence.label, maxLength);
    } else if (item.kind === 'hypothesis') {
      const hypothesis = state.hypotheses[item.refId ?? item.id];
      if (hypothesis) return truncate(hypothesis.title, maxLength);
    } else if (item.kind === 'note') {
      const note = state.notes[item.refId ?? item.id];
      if (note) return truncate(note.text || '空白笔记', maxLength);
    } else if (item.kind === 'excerpt') {
      const excerpt = state.excerpts[item.refId ?? item.id];
      if (excerpt) return truncate(excerpt.quote || '空白摘录', maxLength);
    } else {
      const archive = archiveById(archiveIdOfItem(item));
      if (archive) return truncate(archive.title, maxLength);
    }
  }

  // 容错：对象已经不在墙上，但仍能按内容 id 找到名字。
  const evidence = evidenceById(itemId);
  if (evidence) return truncate(evidence.label, maxLength);
  const hypothesis = state.hypotheses[itemId];
  if (hypothesis) return truncate(hypothesis.title, maxLength);
  const excerpt = state.excerpts[itemId];
  if (excerpt) return truncate(excerpt.quote || '空白摘录', maxLength);
  return '未知对象';
}

export function truncate(text: string, maxLength = 72): string {
  const clean = text.trim();
  if (!clean) return '';
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, Math.max(1, maxLength - 1))}…`;
}

const pad2 = (value: number): string => String(value).padStart(2, '0');

/**
 * 从冗长的 yearLabel（例如「1777年（实验约作于1771–1772年）」）里取出一个短年份，
 * 避免档案卡片底部在 250px 宽内溢出。
 */
export function shortYearLabel(yearLabel: string): string {
  const clean = yearLabel.trim();
  if (!clean) return '';
  const match = clean.match(/(\d{4})/);
  if (match) return `${match[1]}年`;
  if (clean.includes('无年代') || clean.includes('不详')) return '年代不详';
  return truncate(clean, 8);
}

/** 节点在画布坐标系里的矩形（用于「拖到卡片主体上也能连线」的落点判定）。 */
export interface NodeRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function findTopmostNodeAtPoint(
  rects: NodeRect[],
  point: { x: number; y: number },
): NodeRect | undefined {
  for (let index = rects.length - 1; index >= 0; index -= 1) {
    const rect = rects[index];
    if (
      point.x >= rect.x &&
      point.x <= rect.x + rect.width &&
      point.y >= rect.y &&
      point.y <= rect.y + rect.height
    ) {
      return rect;
    }
  }
  return undefined;
}

/** 本地时间，形如 2026-12-10 21:05（用于假设的更新时间与修订历史）。 */
export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '时间不详';
  return (
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ` +
    `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
  );
}

/* ------------------------------------------------------------------ */
/* 假设                                                                 */
/* ------------------------------------------------------------------ */

export function hypothesisStatusLabel(status: Hypothesis['status']): string {
  return HYPOTHESIS_STATUS_LABELS[status];
}

export type HypothesisGroups = Record<Hypothesis['status'], Hypothesis[]>;

function byUpdatedAtDesc(a: Hypothesis, b: Hypothesis): number {
  if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
  return b.createdAt - a.createdAt;
}

/**
 * 按状态分组（仍在考察 / 已修正 / 已放弃），每组内部按 updatedAt 倒序。
 * 右侧假设面板按这个顺序展示，最近改过的假设排在最前面。
 */
export function groupHypothesesByStatus(
  hypotheses: Record<string, Hypothesis>,
): HypothesisGroups {
  const groups: HypothesisGroups = { active: [], revised: [], abandoned: [] };
  for (const hypothesis of Object.values(hypotheses)) {
    groups[hypothesis.status].push(hypothesis);
  }
  groups.active.sort(byUpdatedAtDesc);
  groups.revised.sort(byUpdatedAtDesc);
  groups.abandoned.sort(byUpdatedAtDesc);
  return groups;
}

/** 假设列表：按最近更新时间倒序（与 lib/selectors.hypothesisList 一致，但保留此处可单测）。 */
export function sortedHypotheses(hypotheses: Record<string, Hypothesis>): Hypothesis[] {
  return Object.values(hypotheses).sort(byUpdatedAtDesc);
}

export interface HypothesisEvidenceLink {
  edgeId: string;
  evidenceId: string;
  evidenceLabel: string;
  evidenceKind: EvidenceKind;
  archiveTitle: string;
  relation: RelationKind;
  /** out：假设 → 证据；in：证据 → 假设 */
  direction: 'in' | 'out';
}

/** 一个假设连到的所有证据（用于面板的「证据连接」）。 */
export function describeHypothesisEvidence(
  state: BoardState,
  hypothesisId: string,
): HypothesisEvidenceLink[] {
  const links: HypothesisEvidenceLink[] = [];
  for (const edge of edgesArray(state.edges)) {
    if (edge.source !== hypothesisId && edge.target !== hypothesisId) continue;
    const otherId = edge.source === hypothesisId ? edge.target : edge.source;
    const evidence = evidenceById(otherId);
    if (!evidence) continue;
    links.push({
      edgeId: edge.id,
      evidenceId: evidence.id,
      evidenceLabel: evidence.label,
      evidenceKind: evidence.kind,
      archiveTitle: archiveById(evidence.archiveId)?.title ?? '未知档案',
      relation: edge.relation,
      direction: edge.source === hypothesisId ? 'out' : 'in',
    });
  }
  return links.sort((a, b) => a.evidenceLabel.localeCompare(b.evidenceLabel));
}

export interface ItemRelationLink {
  edgeId: string;
  otherId: string;
  otherLabel: string;
  relation: RelationKind;
  note: string;
  /** out：当前对象 → 对方；in：对方 → 当前对象 */
  direction: 'in' | 'out';
}

/** 任意墙对象的全部连接（用于选中对象时的检视面板）。 */
export function describeItemRelations(
  state: BoardState,
  itemId: string,
): ItemRelationLink[] {
  const links: ItemRelationLink[] = [];
  for (const edge of edgesArray(state.edges)) {
    if (edge.source !== itemId && edge.target !== itemId) continue;
    const otherId = edge.source === itemId ? edge.target : edge.source;
    links.push({
      edgeId: edge.id,
      otherId,
      otherLabel: itemDisplayName(state, otherId),
      relation: edge.relation,
      note: edge.note ?? '',
      direction: edge.source === itemId ? 'out' : 'in',
    });
  }
  return links.sort((a, b) => a.otherLabel.localeCompare(b.otherLabel));
}

/* ------------------------------------------------------------------ */
/* 杂项                                                                 */
/* ------------------------------------------------------------------ */

/** 墙上没有任何对象时为 true —— 用于显示上手引导。 */
export function boardIsEmpty(state: Pick<BoardState, 'items'>): boolean {
  return Object.keys(state.items).length === 0;
}

/** 有对象但还没有任何连接时，给一个“怎么连线”的小提示。 */
export function shouldShowConnectHint(state: Pick<BoardState, 'items' | 'edges'>): boolean {
  return Object.keys(state.items).length >= 2 && Object.keys(state.edges).length === 0;
}

/** 简单的 classNames 拼装 */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/* ------------------------------------------------------------------ */
/* 从线索板拖入调查墙                                                    */
/* ------------------------------------------------------------------ */

/**
 * 线索板与调查墙之间的拖拽协议（设计文档 §3.3「把线索拖入工作区」）。
 * 只接受摘录与预置证据；关系与假设仍由玩家自己建立，系统不自动生成。
 */
export const CLUE_DRAG_MIME = 'application/x-clue';

export interface ClueDragPayload {
  type: 'excerpt' | 'evidence';
  id: string;
}

/** 读取并校验线索板写入 dataTransfer 的 JSON；坏数据一律返回 null。 */
export function parseClueDragPayload(raw: string | null | undefined): ClueDragPayload | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  const type = record.type;
  const id = record.id;
  if (type !== 'excerpt' && type !== 'evidence') return null;
  if (typeof id !== 'string') return null;
  const cleanId = id.trim();
  if (!cleanId) return null;
  return { type, id: cleanId };
}

/** dataTransfer.types 里是否带有线索板载荷（dragenter/dragover 阶段读不到 getData）。 */
export function hasClueDragPayload(types: readonly string[] | null | undefined): boolean {
  return Boolean(types?.includes(CLUE_DRAG_MIME));
}

/** 让卡片左上角落在指针附近，而不是让指针顶住卡片左上角。 */
export const CLUE_DROP_OFFSET = { x: 132, y: 60 } as const;

/** 把屏幕坐标换算后的画布坐标调整为卡片左上角坐标。 */
export function clueDropPosition(
  flowPoint: { x: number; y: number },
  offset: { x: number; y: number } = CLUE_DROP_OFFSET,
): { x: number; y: number } {
  return {
    x: Math.round(flowPoint.x - offset.x),
    y: Math.round(flowPoint.y - offset.y),
  };
}
