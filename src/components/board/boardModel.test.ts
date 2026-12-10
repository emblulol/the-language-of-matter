/**
 * 调查墙纯逻辑单测：节点/边映射、关系统计、重复连接检测、假设分组。
 */
import { describe, expect, it } from 'vitest';
import type { BoardEdge, BoardItem, Excerpt, Hypothesis, PlayerNote } from '../../types';
import { RELATION_MAP } from '../../lib/labels';
import {
  boardIsEmpty,
  boardStats,
  buildBoardEdges,
  buildBoardNodes,
  checkConnection,
  CLUE_DRAG_MIME,
  clueDropPosition,
  describeHypothesisEvidence,
  describeItemRelations,
  excerptAnchorLabel,
  findEdgeBetween,
  findTopmostNodeAtPoint,
  formatTimestamp,
  groupHypothesesByStatus,
  hasClueDragPayload,
  itemDisplayName,
  parseClueDragPayload,
  relationCounts,
  shortYearLabel,
  shouldShowConnectHint,
  sortedHypotheses,
  truncate,
  type ArchiveFlowNode,
  type BoardState,
  type EvidenceFlowNode,
  type ExcerptFlowNode,
  type HypothesisFlowNode,
  type NoteFlowNode,
} from './boardModel';

function evidenceItem(id: string, x = 0, y = 0): BoardItem {
  return { id, kind: 'evidence', refId: id, position: { x, y } };
}

function archiveItem(archiveId: string, x = 0, y = 0): BoardItem {
  return { id: `archive:${archiveId}`, kind: 'archive', refId: archiveId, position: { x, y } };
}

function excerptItem(id: string, x = 0, y = 0): BoardItem {
  return { id, kind: 'excerpt', refId: id, position: { x, y } };
}

function makeExcerpt(id: string, overrides: Partial<Excerpt> = {}): Excerpt {
  return {
    id,
    archiveId: 'priestley-1775',
    quote: '蜡烛在脱燃素空气中燃烧得异常明亮。',
    anchor: { block: 0, start: 10, end: 28 },
    createdAt: 1,
    note: '',
    status: 'unverified',
    pinned: true,
    ...overrides,
  };
}

function makeHypothesis(
  id: string,
  overrides: Partial<Hypothesis> = {},
): Hypothesis {
  return {
    id,
    title: `假设 ${id}`,
    statement: `内容 ${id}`,
    createdAt: 1,
    updatedAt: 1,
    status: 'active',
    revisions: [],
    ...overrides,
  };
}

function edge(
  id: string,
  source: string,
  target: string,
  relation: BoardEdge['relation'] = 'supports',
): BoardEdge {
  return { id, source, target, relation };
}

function makeState(overrides: Partial<BoardState> = {}): BoardState {
  return {
    items: {},
    edges: {},
    hypotheses: {},
    notes: {},
    excerpts: {},
    ...overrides,
  };
}

describe('buildBoardNodes', () => {
  it('把四种墙对象映射成对应类型的 React Flow 节点', () => {
    const note: PlayerNote = {
      id: 'note-1',
      kind: 'question',
      text: '为什么金属煅烧后质量增加？',
      createdAt: 10,
    };
    const hypothesis = makeHypothesis('hyp-1', { title: '煅烧结合空气' });
    const state = makeState({
      items: {
        'ev-scheele-prep-fire-air': evidenceItem('ev-scheele-prep-fire-air', 10, 20),
        'archive:priestley-1775': archiveItem('priestley-1775', 30, 40),
        'hyp-1': {
          id: 'hyp-1',
          kind: 'hypothesis',
          refId: 'hyp-1',
          position: { x: 50, y: 60 },
        },
        'note-1': { id: 'note-1', kind: 'note', refId: 'note-1', position: { x: 70, y: 80 } },
      },
      hypotheses: { 'hyp-1': hypothesis },
      notes: { 'note-1': note },
      edges: {
        'e1': edge('e1', 'ev-scheele-prep-fire-air', 'hyp-1', 'supports'),
        'e2': edge('e2', 'ev-scheele-prep-fire-air', 'hyp-1', 'refutes'),
      },
    });

    const nodes = buildBoardNodes(state);

    expect(nodes.map((node) => node.type)).toEqual(['archive', 'evidence', 'hypothesis', 'note']);
    const evidenceNode = nodes.find(
      (node) => node.type === 'evidence',
    ) as EvidenceFlowNode;
    expect(evidenceNode.id).toBe('ev-scheele-prep-fire-air');
    expect(evidenceNode.position).toEqual({ x: 10, y: 20 });
    expect(evidenceNode.data.evidence.id).toBe('ev-scheele-prep-fire-air');
    expect(evidenceNode.data.relationCount).toBe(2);

    const hypothesisNode = nodes.find(
      (node) => node.type === 'hypothesis',
    ) as HypothesisFlowNode;
    expect(hypothesisNode.data.hypothesis.title).toBe('煅烧结合空气');
    expect(hypothesisNode.data.tally).toEqual({ supports: 1, refutes: 1, total: 2 });

    const archiveNode = nodes.find((node) => node.type === 'archive') as ArchiveFlowNode;
    expect(archiveNode.data.archive.id).toBe('priestley-1775');
    expect(archiveNode.data.authorName).not.toBe('');

    const noteNode = nodes.find((node) => node.type === 'note') as NoteFlowNode;
    expect(noteNode.data.note.text).toContain('质量增加');
  });

  it('把摘录映射成 excerpt 节点，并带上来源与段落位置', () => {
    const excerpt = makeExcerpt('excerpt-1', {
      quote: '蜡烛在脱燃素空气中燃烧得异常明亮。',
      note: '要和另一封信对读',
    });
    const state = makeState({
      items: {
        'excerpt-1': excerptItem('excerpt-1', 12, 34),
        'hyp-1': { id: 'hyp-1', kind: 'hypothesis', refId: 'hyp-1', position: { x: 0, y: 0 } },
      },
      hypotheses: { 'hyp-1': makeHypothesis('hyp-1') },
      excerpts: { 'excerpt-1': excerpt },
      edges: { e1: edge('e1', 'excerpt-1', 'hyp-1', 'supports') },
    });

    const nodes = buildBoardNodes(state);
    const excerptNode = nodes.find((node) => node.type === 'excerpt') as ExcerptFlowNode;

    expect(excerptNode.id).toBe('excerpt-1');
    expect(excerptNode.position).toEqual({ x: 12, y: 34 });
    expect(excerptNode.data.excerpt.quote).toContain('蜡烛');
    expect(excerptNode.data.sourceTitle).toContain('空气');
    expect(excerptNode.data.anchorLabel).toBe('第 1 段 · 第 11–28 字');
    expect(excerptNode.data.relationCount).toBe(1);
  });

  it('摘录内容不存在时跳过该节点，而不是渲染空卡片', () => {
    const state = makeState({
      items: { 'excerpt-ghost': excerptItem('excerpt-ghost') },
    });

    expect(buildBoardNodes(state)).toEqual([]);
  });

  it('选中态、固定态与拖拽中的临时位置都会反映到节点上', () => {
    const state = makeState({
      items: {
        'ev-scheele-candle-bright': {
          ...evidenceItem('ev-scheele-candle-bright', 0, 0),
          pinned: true,
        },
      },
    });

    const [node] = buildBoardNodes(state, {
      selectedId: 'ev-scheele-candle-bright',
      dragPositions: { 'ev-scheele-candle-bright': { x: 123, y: 456 } },
    }) as EvidenceFlowNode[];

    expect(node.selected).toBe(true);
    expect(node.draggable).toBe(false);
    expect(node.position).toEqual({ x: 123, y: 456 });
    expect(node.data.pinned).toBe(true);
  });

  it('引用内容不存在的对象会被跳过，而不是渲染空卡片', () => {
    const state = makeState({
      items: {
        'missing-evidence': evidenceItem('missing-evidence'),
        'hyp-orphan': {
          id: 'hyp-orphan',
          kind: 'hypothesis',
          refId: 'hyp-orphan',
          position: { x: 0, y: 0 },
        },
        'ev-scheele-candle-bright': evidenceItem('ev-scheele-candle-bright'),
      },
    });

    expect(buildBoardNodes(state).map((node) => node.id)).toEqual(['ev-scheele-candle-bright']);
  });

  it('把 React Flow 量到的尺寸回填到节点上（MiniMap 依赖它）', () => {
    const state = makeState({
      items: { 'ev-scheele-candle-bright': evidenceItem('ev-scheele-candle-bright') },
    });

    const [node] = buildBoardNodes(state, {
      measurements: { 'ev-scheele-candle-bright': { width: 264, height: 196 } },
    }) as EvidenceFlowNode[];

    expect(node.measured).toEqual({ width: 264, height: 196 });
  });
});

describe('buildBoardEdges', () => {
  it('按关系着色、加箭头，并过滤掉端点不在墙上的连接', () => {
    const state = makeState({
      items: {
        'ev-scheele-candle-bright': evidenceItem('ev-scheele-candle-bright'),
        'ev-priestley-candle-bright': evidenceItem('ev-priestley-candle-bright'),
      },
      edges: {
        'e-valid': edge('e-valid', 'ev-scheele-candle-bright', 'ev-priestley-candle-bright', 'compares'),
        'e-dangling': edge(
          'e-dangling',
          'ev-scheele-candle-bright',
          'ev-not-on-board',
          'supports',
        ),
      },
    });

    const edges = buildBoardEdges(state, 'e-valid');

    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({
      id: 'e-valid',
      source: 'ev-scheele-candle-bright',
      target: 'ev-priestley-candle-bright',
      type: 'relation',
      selected: true,
    });
    expect(edges[0].data).toEqual({ relation: 'compares', note: '' });
    expect(edges[0].markerEnd).toMatchObject({ color: RELATION_MAP.compares.color });
  });

  it('保留以摘录为端点的连接（与八种关系完全兼容）', () => {
    const state = makeState({
      items: {
        'excerpt-1': excerptItem('excerpt-1'),
        'ev-scheele-candle-bright': evidenceItem('ev-scheele-candle-bright'),
      },
      edges: {
        e1: edge('e1', 'excerpt-1', 'ev-scheele-candle-bright', 'derives'),
      },
    });

    const edges = buildBoardEdges(state);
    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({
      source: 'excerpt-1',
      target: 'ev-scheele-candle-bright',
      data: { relation: 'derives', note: '' },
    });
  });
});

describe('连接规则', () => {
  const state = makeState({
    items: {
      'ev-a': evidenceItem('ev-a'),
      'ev-b': evidenceItem('ev-b'),
    },
    edges: { 'e1': edge('e1', 'ev-a', 'ev-b', 'supports') },
  });

  it('重复连接检测不考虑方向（与 store.addEdge 的拒绝规则一致）', () => {
    expect(findEdgeBetween(state.edges, 'ev-a', 'ev-b')?.id).toBe('e1');
    expect(findEdgeBetween(state.edges, 'ev-b', 'ev-a')?.id).toBe('e1');
    expect(findEdgeBetween(state.edges, 'ev-a', 'ev-a')).toBeUndefined();
  });

  it('checkConnection 给出 self / duplicate / missing 三种拒绝原因', () => {
    expect(checkConnection(state, 'ev-a', 'ev-a')).toEqual({ ok: false, reason: 'self' });
    expect(checkConnection(state, 'ev-b', 'ev-a')).toEqual({ ok: false, reason: 'duplicate' });
    expect(checkConnection(state, 'ev-a', 'ev-ghost')).toEqual({ ok: false, reason: 'missing' });
  });
});

describe('关系统计', () => {
  it('relationCounts 覆盖全部八种关系，缺省为 0', () => {
    const counts = relationCounts({
      edges: {
        e1: edge('e1', 'a', 'b', 'supports'),
        e2: edge('e2', 'a', 'c', 'supports'),
        e3: edge('e3', 'b', 'c', 'refutes'),
      },
    });

    expect(Object.keys(counts)).toHaveLength(8);
    expect(counts.supports).toBe(2);
    expect(counts.refutes).toBe(1);
    expect(counts.uncertain).toBe(0);
  });

  it('boardStats 汇总墙上对象、连接与假设总数（摘录计入对象）', () => {
    const state = makeState({
      items: {
        'ev-a': evidenceItem('ev-a'),
        'ev-b': evidenceItem('ev-b'),
        'hyp-1': { id: 'hyp-1', kind: 'hypothesis', refId: 'hyp-1', position: { x: 0, y: 0 } },
        'excerpt-1': excerptItem('excerpt-1'),
      },
      edges: { e1: edge('e1', 'ev-a', 'hyp-1', 'supports') },
      hypotheses: { 'hyp-1': makeHypothesis('hyp-1') },
      excerpts: { 'excerpt-1': makeExcerpt('excerpt-1') },
    });

    const stats = boardStats(state);
    expect(stats.nodes).toBe(4);
    expect(stats.evidence).toBe(2);
    expect(stats.hypothesesOnBoard).toBe(1);
    expect(stats.excerpts).toBe(1);
    expect(stats.relations).toBe(1);
    expect(stats.hypotheses).toBe(1);
    expect(stats.relationCounts.supports).toBe(1);
  });
});

describe('假设分组与连接', () => {
  const hypotheses: Record<string, Hypothesis> = {
    activeOld: makeHypothesis('activeOld', { status: 'active', updatedAt: 100 }),
    activeNew: makeHypothesis('activeNew', { status: 'active', updatedAt: 300 }),
    revised: makeHypothesis('revised', { status: 'revised', updatedAt: 200 }),
    abandoned: makeHypothesis('abandoned', { status: 'abandoned', updatedAt: 50 }),
  };

  it('按状态分组，组内按 updatedAt 倒序', () => {
    const groups = groupHypothesesByStatus(hypotheses);
    expect(groups.active.map((h) => h.id)).toEqual(['activeNew', 'activeOld']);
    expect(groups.revised.map((h) => h.id)).toEqual(['revised']);
    expect(groups.abandoned.map((h) => h.id)).toEqual(['abandoned']);
    expect(sortedHypotheses(hypotheses).map((h) => h.id)).toEqual([
      'activeNew',
      'revised',
      'activeOld',
      'abandoned',
    ]);
  });

  it('describeHypothesisEvidence 给出证据、关系与方向', () => {
    const hypothesis = makeHypothesis('hyp-1');
    const state = makeState({
      items: {
        'ev-lavoisier-calx-heavier': evidenceItem('ev-lavoisier-calx-heavier'),
        'hyp-1': { id: 'hyp-1', kind: 'hypothesis', refId: 'hyp-1', position: { x: 0, y: 0 } },
      },
      hypotheses: { 'hyp-1': hypothesis },
      edges: {
        'e1': edge('e1', 'ev-lavoisier-calx-heavier', 'hyp-1', 'refutes'),
        'e2': edge('e2', 'hyp-1', 'ev-lavoisier-calx-heavier', 'supports'),
      },
    });

    // 同一对节点在真实 store 里只允许一条边；这里只为验证两个方向都能读出来。
    const links = describeHypothesisEvidence(state, 'hyp-1');
    expect(links).toHaveLength(2);
    expect(links[0].evidenceId).toBe('ev-lavoisier-calx-heavier');
    expect(links.map((link) => link.direction).sort()).toEqual(['in', 'out']);
    expect(links.find((link) => link.edgeId === 'e1')?.relation).toBe('refutes');
  });

  it('describeItemRelations 用对方卡片的显示名描述连接', () => {
    const state = makeState({
      items: {
        'ev-scheele-candle-bright': evidenceItem('ev-scheele-candle-bright'),
        'hyp-1': { id: 'hyp-1', kind: 'hypothesis', refId: 'hyp-1', position: { x: 0, y: 0 } },
      },
      hypotheses: { 'hyp-1': makeHypothesis('hyp-1', { title: '火空气是一种成分' }) },
      edges: {
        e1: edge('e1', 'ev-scheele-candle-bright', 'hyp-1', 'supports'),
      },
    });

    const links = describeItemRelations(state, 'hyp-1');
    expect(links).toHaveLength(1);
    expect(links[0].otherId).toBe('ev-scheele-candle-bright');
    expect(links[0].otherLabel).toContain('烛火');
    expect(links[0].direction).toBe('in');
  });
});

describe('显示名称与空状态', () => {
  const state = makeState({
    items: {
      'ev-scheele-candle-bright': evidenceItem('ev-scheele-candle-bright'),
      'archive:priestley-1775': archiveItem('priestley-1775'),
      'note-1': { id: 'note-1', kind: 'note', refId: 'note-1', position: { x: 0, y: 0 } },
    },
    notes: {
      'note-1': { id: 'note-1', kind: 'note', text: '这条笔记很长很长很长很长很长很长', createdAt: 1 },
    },
    excerpts: {
      'excerpt-1': makeExcerpt('excerpt-1', { quote: '这段文字值得回看' }),
    },
  });

  it('itemDisplayName 能解析证据 / 档案 / 笔记 / 假设 / 摘录', () => {
    expect(itemDisplayName(state, 'ev-scheele-candle-bright')).toContain('烛火');
    expect(itemDisplayName(state, 'archive:priestley-1775')).toContain('空气');
    expect(itemDisplayName(state, 'note-1')).toContain('笔记很长');
    expect(itemDisplayName(state, 'excerpt-1')).toBe('这段文字值得回看');
    expect(itemDisplayName(makeState({ hypotheses: { h: makeHypothesis('h', { title: '我的假设' }) } }), 'h')).toBe(
      '我的假设',
    );
    expect(itemDisplayName(state, 'unknown-id')).toBe('未知对象');
  });

  it('truncate 保留短文本、截断长文本', () => {
    expect(truncate('短文本', 10)).toBe('短文本');
    expect(truncate('一二三四五六七八九十', 5)).toBe('一二三四…');
    expect(truncate('   ', 5)).toBe('');
  });

  it('boardIsEmpty / shouldShowConnectHint 控制引导出现的时机', () => {
    expect(boardIsEmpty(makeState())).toBe(true);
    expect(boardIsEmpty(state)).toBe(false);
    // 有对象但还没有连接 → 提示如何拉线
    expect(shouldShowConnectHint(state)).toBe(true);
    expect(shouldShowConnectHint(makeState({ items: { a: evidenceItem('ev-a') } }))).toBe(false);
    expect(
      shouldShowConnectHint(
        makeState({ items: { a: evidenceItem('ev-a'), b: evidenceItem('ev-b') } }),
      ),
    ).toBe(true);
  });

  it('formatTimestamp 输出可读时间', () => {
    expect(formatTimestamp(0)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    expect(formatTimestamp(Number.NaN)).toBe('时间不详');
  });

  it('shortYearLabel 把冗长年份压成短标签，避免卡片底部溢出', () => {
    expect(shortYearLabel('1777年（实验约作于1771–1772年）')).toBe('1777年');
    expect(shortYearLabel('1774年8月实验，1775年出版')).toBe('1774年');
    expect(shortYearLabel('编者材料（无年代）')).toBe('年代不详');
    expect(shortYearLabel('')).toBe('');
  });

  it('findTopmostNodeAtPoint 判断连线松手时落在哪张卡片上', () => {
    const rects = [
      { id: 'a', x: 0, y: 0, width: 264, height: 120 },
      { id: 'b', x: 300, y: 0, width: 264, height: 120 },
    ];
    expect(findTopmostNodeAtPoint(rects, { x: 10, y: 10 })?.id).toBe('a');
    expect(findTopmostNodeAtPoint(rects, { x: 400, y: 60 })?.id).toBe('b');
    expect(findTopmostNodeAtPoint(rects, { x: 280, y: 60 })).toBeUndefined();
    expect(findTopmostNodeAtPoint(rects, { x: 600, y: 60 })).toBeUndefined();
  });
});

describe('摘录位置与拖放协议', () => {
  it('excerptAnchorLabel 把 0 基段落转成 1 基可读位置', () => {
    expect(excerptAnchorLabel({ block: 0, start: 0, end: 0 })).toBe('第 1 段');
    expect(excerptAnchorLabel({ block: 2, start: 4, end: 9 })).toBe('第 3 段 · 第 5–9 字');
    // 异常数据不应产生「第 0 段 / 第 -2 段」这类文案。
    expect(excerptAnchorLabel({ block: -3, start: 10, end: 4 })).toBe('第 1 段');
  });

  it('parseClueDragPayload 只接受摘录/证据的合法载荷', () => {
    expect(parseClueDragPayload(JSON.stringify({ type: 'excerpt', id: 'ex-1' }))).toEqual({
      type: 'excerpt',
      id: 'ex-1',
    });
    expect(parseClueDragPayload(JSON.stringify({ type: 'evidence', id: ' ev-1 ' }))).toEqual({
      type: 'evidence',
      id: 'ev-1',
    });
    expect(parseClueDragPayload(null)).toBeNull();
    expect(parseClueDragPayload('')).toBeNull();
    expect(parseClueDragPayload('not-json')).toBeNull();
    expect(parseClueDragPayload(JSON.stringify({ type: 'note', id: 'n1' }))).toBeNull();
    expect(parseClueDragPayload(JSON.stringify({ type: 'excerpt' }))).toBeNull();
    expect(parseClueDragPayload(JSON.stringify({ type: 'excerpt', id: '  ' }))).toBeNull();
    expect(parseClueDragPayload(JSON.stringify(['excerpt']))).toBeNull();
  });

  it('hasClueDragPayload 检查 dataTransfer.types', () => {
    expect(hasClueDragPayload([CLUE_DRAG_MIME])).toBe(true);
    expect(hasClueDragPayload(['text/plain', CLUE_DRAG_MIME])).toBe(true);
    expect(hasClueDragPayload(['text/plain'])).toBe(false);
    expect(hasClueDragPayload(undefined)).toBe(false);
  });

  it('clueDropPosition 让卡片中心落在指针位置附近', () => {
    expect(clueDropPosition({ x: 400, y: 300 })).toEqual({ x: 268, y: 240 });
    expect(clueDropPosition({ x: 10, y: 10 }, { x: 0, y: 0 })).toEqual({ x: 10, y: 10 });
  });
});
