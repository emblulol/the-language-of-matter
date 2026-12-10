/**
 * 全项目唯一的游戏状态存储（zustand + localStorage 持久化）。
 *
 * 契约：UI 组件只能通过本文件导出的 action 修改状态，不要直接改 state 字段。
 * 内容数据（档案/证据/理论）是只读的，来自 src/data；玩家状态才是本 store 的内容。
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  BoardEdge,
  BoardItem,
  BoardItemKind,
  Excerpt,
  ExcerptAnchor,
  ExcerptStatus,
  Hypothesis,
  NoteKind,
  PlayerNote,
  RelationKind,
  ThoughtLogEntry,
  ThoughtLogKind,
  TraceTarget,
} from '../types';
import { newId } from '../lib/id';

export const SAVE_KEY = 'the-language-of-matter/save-v1';

export interface GameData {
  /** 已读档案 */
  readArchiveIds: string[];
  /** 已提取证据 */
  extractedEvidenceIds: string[];
  /** 调查墙对象 */
  items: Record<string, BoardItem>;
  /** 调查墙连接 */
  edges: Record<string, BoardEdge>;
  /** 玩家假设 */
  hypotheses: Record<string, Hypothesis>;
  /** 玩家笔记 / 问题 */
  notes: Record<string, PlayerNote>;
  /** 玩家从文献中亲手摘录的文字（ARG 式调查的核心） */
  excerpts: Record<string, Excerpt>;
  /** 从线索板跳到原文的定位请求（不持久化） */
  traceTarget: TraceTarget | null;
  /** 思想日志 */
  log: ThoughtLogEntry[];
  /** 是否已看过开场说明 */
  introSeen: boolean;
  /** 首页已查看的未知物质样本（设计文档 §12：已查看的首页内容，可选保存） */
  seenSpecimens: string[];
  /** 首页已展开的历史阶段 */
  seenStages: string[];
  /** 玩家在存档里写下的第一印象（结尾对照用） */
  initialImpression: string;
  startedAt: number | null;
  updatedAt: number | null;
}

export interface GameActions {
  markArchiveRead: (archiveId: string) => void;
  /** 提取一条证据；重复提取无副作用 */
  extractEvidence: (evidenceId: string) => void;
  /** 把证据钉到调查墙（会顺带标记为已提取） */
  pinEvidence: (evidenceId: string, position?: { x: number; y: number }) => void;
  /** 把档案钉到调查墙 */
  pinArchive: (archiveId: string, position?: { x: number; y: number }) => void;
  moveItem: (id: string, position: { x: number; y: number }) => void;
  toggleItemPinned: (id: string) => void;
  removeItem: (id: string) => void;
  addEdge: (source: string, target: string, relation: RelationKind) => void;
  updateEdgeRelation: (edgeId: string, relation: RelationKind) => void;
  updateEdgeNote: (edgeId: string, note: string) => void;
  removeEdge: (edgeId: string) => void;
  addHypothesis: (title: string, statement: string) => string;
  updateHypothesis: (id: string, patch: { title?: string; statement?: string }) => void;
  reviseHypothesis: (id: string, nextStatement: string, reason: string) => void;
  setHypothesisStatus: (id: string, status: Hypothesis['status']) => void;
  addNote: (kind: NoteKind, text: string, archiveId?: string) => string;
  updateNote: (id: string, patch: { text?: string; resolved?: boolean }) => void;
  deleteNote: (id: string) => void;
  addLog: (kind: ThoughtLogKind, text: string, refs?: string[]) => void;
  deleteLogEntry: (id: string) => void;
  /** 首页交互：记录已查看的样本 / 历史阶段（不影响调查进度） */
  markSpecimenSeen: (specimenId: string) => void;
  markStageSeen: (stageId: string) => void;
  /* ---- ARG 式调查：摘录与线索板 ---- */
  /** 从文献中摘录一段文字；返回摘录 id */
  addExcerpt: (input: {
    archiveId: string;
    quote: string;
    anchor: ExcerptAnchor;
    context?: string;
  }) => string;
  updateExcerpt: (id: string, patch: { note?: string; status?: ExcerptStatus }) => void;
  /** 删除摘录；若已上墙则同时移除墙上卡片与关系线 */
  deleteExcerpt: (id: string) => void;
  /** 把摘录钉到调查墙 */
  pinExcerpt: (id: string, position?: { x: number; y: number }) => void;
  /** 请求回到文献原文（source tracing） */
  requestTrace: (archiveId: string, quote: string, block?: number) => void;
  clearTrace: () => void;
  setIntroSeen: (seen: boolean) => void;
  setInitialImpression: (text: string) => void;
  /** 清空全部玩家状态（保留内容数据） */
  resetGame: () => void;
}

export type GameStore = GameData & GameActions;

function initialData(): GameData {
  return {
    readArchiveIds: [],
    extractedEvidenceIds: [],
    items: {},
    edges: {},
    hypotheses: {},
    notes: {},
    excerpts: {},
    traceTarget: null,
    log: [],
    introSeen: false,
    seenSpecimens: [],
    seenStages: [],
    initialImpression: '',
    startedAt: null,
    updatedAt: null,
  };
}

function now(): number {
  return Date.now();
}

function touch(state: GameData): Partial<GameData> {
  return { updatedAt: now(), startedAt: state.startedAt ?? now() };
}

/**
 * 在调查墙上找一个不重叠的位置。
 *
 * 布局约定（画布坐标）：
 * - 证据：左侧网格，3 列 × 300px，行距 270px（保证 1440 宽下卡片可读）
 * - 假设：证据网格下方，两列
 * - 笔记 / 档案：依次排在更下方
 */
export function nextFreePosition(
  items: Record<string, BoardItem>,
  kind: BoardItemKind,
): { x: number; y: number } {
  const all = Object.values(items);
  const ofKind = (k: BoardItemKind) => all.filter((i) => i.kind === k);
  const maxY = (list: BoardItem[], fallback: number) =>
    list.length === 0 ? fallback : Math.max(...list.map((i) => i.position.y));

  const evidence = ofKind('evidence');
  const hypotheses = ofKind('hypothesis');
  const notes = ofKind('note');
  const archives = ofKind('archive');
  const excerpts = ofKind('excerpt');

  const CARD_HEIGHT = 250;
  const ROW_GAP = 280;

  if (kind === 'evidence') {
    return {
      x: 40 + (evidence.length % 3) * 300,
      y: 40 + Math.floor(evidence.length / 3) * 270,
    };
  }

  const evidenceBottom = evidence.length === 0 ? 40 : maxY(evidence, 40) + CARD_HEIGHT + 30;

  if (kind === 'hypothesis') {
    return {
      x: 40 + (hypotheses.length % 2) * 420,
      y: evidenceBottom + 40 + Math.floor(hypotheses.length / 2) * ROW_GAP,
    };
  }

  const hypothesisBottom =
    hypotheses.length === 0 ? evidenceBottom : maxY(hypotheses, evidenceBottom) + CARD_HEIGHT + 30;
  const noteTop = Math.max(evidenceBottom, hypothesisBottom) + 30;

  if (kind === 'note') {
    return {
      x: 40 + (notes.length % 2) * 420,
      y: noteTop + Math.floor(notes.length / 2) * 200,
    };
  }

  // 摘录卡片单独成区：排在笔记下方，3 列
  if (kind === 'excerpt') {
    const excerptTop = noteTop + Math.ceil(notes.length / 2) * 200 + 40;
    return {
      x: 40 + (excerpts.length % 3) * 300,
      y: excerptTop + Math.floor(excerpts.length / 3) * 260,
    };
  }

  return { x: 40 + (archives.length % 2) * 420, y: noteTop + notes.length * 40 + 240 };
}

function latestHypothesisTitle(hypotheses: Record<string, Hypothesis>): string {
  const list = Object.values(hypotheses).sort((a, b) => b.updatedAt - a.updatedAt);
  return list[0]?.title ?? '';
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      ...initialData(),

      markArchiveRead: (archiveId) => {
        const { readArchiveIds } = get();
        if (readArchiveIds.includes(archiveId)) return;
        set((s) => ({
          readArchiveIds: [...readArchiveIds, archiveId],
          ...touch(s),
        }));
      },

      extractEvidence: (evidenceId) => {
        const { extractedEvidenceIds } = get();
        if (extractedEvidenceIds.includes(evidenceId)) return;
        set((s) => ({
          extractedEvidenceIds: [...extractedEvidenceIds, evidenceId],
          ...touch(s),
        }));
      },

      pinEvidence: (evidenceId, position) => {
        const state = get();
        const existing = state.items[evidenceId];
        if (existing) {
          // 已在墙上：不再重复添加
          return;
        }
        const item: BoardItem = {
          id: evidenceId,
          kind: 'evidence',
          refId: evidenceId,
          position: position ?? nextFreePosition(state.items, 'evidence'),
        };
        set((s) => ({
          items: { ...s.items, [item.id]: item },
          extractedEvidenceIds: s.extractedEvidenceIds.includes(evidenceId)
            ? s.extractedEvidenceIds
            : [...s.extractedEvidenceIds, evidenceId],
          ...touch(s),
        }));
      },

      pinArchive: (archiveId, position) => {
        const state = get();
        const id = `archive:${archiveId}`;
        if (state.items[id]) return;
        const item: BoardItem = {
          id,
          kind: 'archive',
          refId: archiveId,
          position: position ?? nextFreePosition(state.items, 'archive'),
        };
        set((s) => ({ items: { ...s.items, [item.id]: item }, ...touch(s) }));
      },

      moveItem: (id, position) => {
        const item = get().items[id];
        if (!item) return;
        if (item.position.x === position.x && item.position.y === position.y) return;
        set((s) => ({
          items: { ...s.items, [id]: { ...item, position } },
          ...touch(s),
        }));
      },

      toggleItemPinned: (id) => {
        const item = get().items[id];
        if (!item) return;
        set((s) => ({
          items: { ...s.items, [id]: { ...item, pinned: !item.pinned } },
          ...touch(s),
        }));
      },

      removeItem: (id) => {
        set((s) => {
          const removed = s.items[id];
          const items = { ...s.items };
          delete items[id];
          const edges = Object.fromEntries(
            Object.entries(s.edges).filter(([, e]) => e.source !== id && e.target !== id),
          );
          // 摘录卡片离开调查墙时，线索板里仍保留摘录本身，只把 pinned 重置。
          let excerpts = s.excerpts;
          if (removed?.kind === 'excerpt' && removed.refId && s.excerpts[removed.refId]) {
            excerpts = {
              ...s.excerpts,
              [removed.refId]: { ...s.excerpts[removed.refId], pinned: false },
            };
          }
          return { items, edges, excerpts, ...touch(s) };
        });
      },

      addEdge: (source, target, relation) => {
        if (!source || !target || source === target) return;
        const state = get();
        const duplicate = Object.values(state.edges).some(
          (e) =>
            (e.source === source && e.target === target) ||
            (e.source === target && e.target === source),
        );
        if (duplicate) return;
        const edge: BoardEdge = { id: newId('edge'), source, target, relation };
        set((s) => ({ edges: { ...s.edges, [edge.id]: edge }, ...touch(s) }));
      },

      updateEdgeRelation: (edgeId, relation) => {
        const edge = get().edges[edgeId];
        if (!edge || edge.relation === relation) return;
        set((s) => ({
          edges: { ...s.edges, [edgeId]: { ...edge, relation } },
          ...touch(s),
        }));
      },

      updateEdgeNote: (edgeId, note) => {
        const edge = get().edges[edgeId];
        if (!edge) return;
        set((s) => ({
          edges: { ...s.edges, [edgeId]: { ...edge, note } },
          ...touch(s),
        }));
      },

      removeEdge: (edgeId) => {
        set((s) => {
          const edges = { ...s.edges };
          delete edges[edgeId];
          return { edges, ...touch(s) };
        });
      },

      addHypothesis: (title, statement) => {
        const id = newId('hyp');
        const at = now();
        const hypothesis: Hypothesis = {
          id,
          title: title.trim() || '未命名假设',
          statement: statement.trim(),
          createdAt: at,
          updatedAt: at,
          status: 'active',
          revisions: [],
        };
        set((s) => ({
          hypotheses: { ...s.hypotheses, [id]: hypothesis },
          items: {
            ...s.items,
            [id]: {
              id,
              kind: 'hypothesis',
              refId: id,
              position: nextFreePosition(s.items, 'hypothesis'),
            },
          },
          log: [
            {
              id: newId('log'),
              kind: 'hypothesis',
              text: `提出假设「${hypothesis.title}」`,
              createdAt: at,
              refs: [id],
            },
            ...s.log,
          ],
          ...touch(s),
        }));
        return id;
      },

      updateHypothesis: (id, patch) => {
        const hypothesis = get().hypotheses[id];
        if (!hypothesis) return;
        const title = patch.title ?? hypothesis.title;
        const statement = patch.statement ?? hypothesis.statement;
        if (title === hypothesis.title && statement === hypothesis.statement) return;
        set((s) => ({
          hypotheses: {
            ...s.hypotheses,
            [id]: { ...hypothesis, title, statement, updatedAt: now() },
          },
          ...touch(s),
        }));
      },

      reviseHypothesis: (id, nextStatement, reason) => {
        const state = get();
        const hypothesis = state.hypotheses[id];
        if (!hypothesis) return;
        const at = now();
        const revision = {
          at,
          from: hypothesis.statement,
          to: nextStatement,
          reason,
        };
        set((s) => ({
          hypotheses: {
            ...s.hypotheses,
            [id]: {
              ...hypothesis,
              statement: nextStatement,
              status: 'active',
              updatedAt: at,
              revisions: [...hypothesis.revisions, revision],
            },
          },
          log: [
            {
              id: newId('log'),
              kind: 'revision',
              text: `修正假设「${hypothesis.title}」：${reason}`,
              createdAt: at,
              refs: [id],
            },
            ...s.log,
          ],
          ...touch(s),
        }));
      },

      setHypothesisStatus: (id, status) => {
        const hypothesis = get().hypotheses[id];
        if (!hypothesis) return;
        set((s) => ({
          hypotheses: {
            ...s.hypotheses,
            [id]: { ...hypothesis, status, updatedAt: now() },
          },
          ...touch(s),
        }));
      },

      addNote: (kind, text, archiveId) => {
        const id = newId('note');
        const note: PlayerNote = { id, kind, text: text.trim(), createdAt: now(), archiveId };
        set((s) => ({
          notes: { ...s.notes, [id]: note },
          items: {
            ...s.items,
            [id]: { id, kind: 'note', refId: id, position: nextFreePosition(s.items, 'note') },
          },
          log: [
            {
              id: newId('log'),
              kind: kind === 'question' ? 'question' : 'unresolved',
              text: note.text,
              createdAt: note.createdAt,
              refs: [id],
            },
            ...s.log,
          ],
          ...touch(s),
        }));
        return id;
      },

      updateNote: (id, patch) => {
        const note = get().notes[id];
        if (!note) return;
        set((s) => ({
          notes: { ...s.notes, [id]: { ...note, ...patch } },
          ...touch(s),
        }));
      },

      deleteNote: (id) => {
        set((s) => {
          const notes = { ...s.notes };
          delete notes[id];
          const items = { ...s.items };
          delete items[id];
          const edges = Object.fromEntries(
            Object.entries(s.edges).filter(([, e]) => e.source !== id && e.target !== id),
          );
          return { notes, items, edges, ...touch(s) };
        });
      },

      addLog: (kind, text, refs) => {
        const entry: ThoughtLogEntry = {
          id: newId('log'),
          kind,
          text: text.trim(),
          createdAt: now(),
          refs,
        };
        if (!entry.text) return;
        set((s) => ({ log: [entry, ...s.log], ...touch(s) }));
      },

      deleteLogEntry: (id) => {
        set((s) => ({ log: s.log.filter((e) => e.id !== id), ...touch(s) }));
      },

      markSpecimenSeen: (specimenId) => {
        const { seenSpecimens } = get();
        if (seenSpecimens.includes(specimenId)) return;
        set((s) => ({ seenSpecimens: [...seenSpecimens, specimenId], ...touch(s) }));
      },

      markStageSeen: (stageId) => {
        const { seenStages } = get();
        if (seenStages.includes(stageId)) return;
        set((s) => ({ seenStages: [...seenStages, stageId], ...touch(s) }));
      },

      addExcerpt: ({ archiveId, quote, anchor, context }) => {
        const id = newId('excerpt');
        const excerpt: Excerpt = {
          id,
          archiveId,
          quote: quote.trim(),
          anchor,
          context,
          createdAt: now(),
          note: '',
          status: 'unverified',
          pinned: false,
        };
        set((s) => ({
          excerpts: { ...s.excerpts, [id]: excerpt },
          ...touch(s),
        }));
        return id;
      },

      updateExcerpt: (id, patch) => {
        const excerpt = get().excerpts[id];
        if (!excerpt) return;
        set((s) => ({
          excerpts: { ...s.excerpts, [id]: { ...excerpt, ...patch } },
          ...touch(s),
        }));
      },

      deleteExcerpt: (id) => {
        set((s) => {
          const excerpts = { ...s.excerpts };
          delete excerpts[id];
          const items = { ...s.items };
          delete items[id];
          const edges = Object.fromEntries(
            Object.entries(s.edges).filter(([, e]) => e.source !== id && e.target !== id),
          );
          return { excerpts, items, edges, ...touch(s) };
        });
      },

      pinExcerpt: (id, position) => {
        const state = get();
        const excerpt = state.excerpts[id];
        if (!excerpt) return;
        if (state.items[id]) return;
        const item: BoardItem = {
          id,
          kind: 'excerpt',
          refId: id,
          position: position ?? nextFreePosition(state.items, 'excerpt'),
        };
        set((s) => ({
          items: { ...s.items, [item.id]: item },
          excerpts: { ...s.excerpts, [id]: { ...excerpt, pinned: true } },
          ...touch(s),
        }));
      },

      requestTrace: (archiveId, quote, block) => {
        set((s) => ({
          traceTarget: { archiveId, quote, block, nonce: (s.traceTarget?.nonce ?? 0) + 1 },
        }));
      },

      clearTrace: () => set({ traceTarget: null }),

      setIntroSeen: (seen) => {
        set((s) => ({ introSeen: seen, startedAt: s.startedAt ?? now() }));
      },

      setInitialImpression: (text) => {
        set((s) => ({ initialImpression: text, ...touch(s) }));
      },

      resetGame: () => {
        set({ ...initialData(), updatedAt: now() });
      },
    }),
    {
      name: SAVE_KEY,
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: (state): GameData => ({
        readArchiveIds: state.readArchiveIds,
        extractedEvidenceIds: state.extractedEvidenceIds,
        items: state.items,
        edges: state.edges,
        hypotheses: state.hypotheses,
        notes: state.notes,
        excerpts: state.excerpts,
        traceTarget: null,
        log: state.log,
        seenSpecimens: state.seenSpecimens,
        seenStages: state.seenStages,
        introSeen: state.introSeen,
        initialImpression: state.initialImpression,
        startedAt: state.startedAt,
        updatedAt: state.updatedAt,
      }),
    },
  ),
);

/** 便于测试/调试：读取当前快照（非响应式） */
export function getGameSnapshot(): GameStore {
  return useGameStore.getState();
}

export { latestHypothesisTitle };
