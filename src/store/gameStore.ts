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
  Hypothesis,
  NoteKind,
  PlayerNote,
  RelationKind,
  ThoughtLogEntry,
  ThoughtLogKind,
} from '../types';
import { newId } from '../lib/id';

export const SAVE_KEY = 'the-language-of-matter/save-v1';

const HYPOTHESIS_OFFSET_X = 520;
const HYPOTHESIS_OFFSET_Y = 60;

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
  /** 思想日志 */
  log: ThoughtLogEntry[];
  /** 是否已看过开场说明 */
  introSeen: boolean;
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
    log: [],
    introSeen: false,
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

/** 在调查墙上找一个不重叠的位置 */
export function nextFreePosition(
  items: Record<string, BoardItem>,
  kind: BoardItemKind,
): { x: number; y: number } {
  const count = Object.values(items).filter((i) => i.kind === kind).length;
  if (kind === 'hypothesis') {
    return {
      x: HYPOTHESIS_OFFSET_X + (count % 3) * 60,
      y: HYPOTHESIS_OFFSET_Y + count * 190,
    };
  }
  if (kind === 'note') {
    return { x: 40 + (count % 2) * 40, y: 500 + count * 120 };
  }
  return {
    x: 80 + (count % 5) * 230,
    y: 80 + Math.floor(count / 5) * 220,
  };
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
          const items = { ...s.items };
          delete items[id];
          const edges = Object.fromEntries(
            Object.entries(s.edges).filter(([, e]) => e.source !== id && e.target !== id),
          );
          return { items, edges, ...touch(s) };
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
        log: state.log,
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
