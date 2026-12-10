import { beforeEach, describe, expect, it } from 'vitest';
import { SAVE_KEY, useGameStore } from '../store/gameStore';
import { content } from '../data';

const reset = () => {
  useGameStore.getState().resetGame();
};

beforeEach(() => {
  localStorage.clear();
  reset();
});

describe('游戏状态', () => {
  it('提取证据：重复提取不会产生重复记录', () => {
    const evidence = content.evidence[0];
    const store = useGameStore.getState();
    store.extractEvidence(evidence.id);
    store.extractEvidence(evidence.id);
    expect(useGameStore.getState().extractedEvidenceIds).toEqual([evidence.id]);
  });

  it('钉到调查墙：同时标记为已提取，且同一证据只出现一次', () => {
    const evidence = content.evidence[0];
    const store = useGameStore.getState();
    store.pinEvidence(evidence.id);
    store.pinEvidence(evidence.id);
    const state = useGameStore.getState();
    expect(state.extractedEvidenceIds).toContain(evidence.id);
    expect(Object.keys(state.items)).toHaveLength(1);
    expect(state.items[evidence.id].kind).toBe('evidence');
  });

  it('关系线：不允许自环，也不允许重复连接同一对对象', () => {
    const store = useGameStore.getState();
    store.pinEvidence(content.evidence[0].id);
    store.pinEvidence(content.evidence[1].id);
    const [a, b] = [content.evidence[0].id, content.evidence[1].id];

    store.addEdge(a, a, 'supports');
    expect(Object.keys(useGameStore.getState().edges)).toHaveLength(0);

    store.addEdge(a, b, 'supports');
    store.addEdge(b, a, 'refutes');
    store.addEdge(a, b, 'supports');
    expect(Object.keys(useGameStore.getState().edges)).toHaveLength(1);
  });

  it('建立假设会自动上墙并写入思想日志', () => {
    const id = useGameStore.getState().addHypothesis('燃烧是燃素逸出', '燃素从可燃物中离开。');
    const state = useGameStore.getState();
    expect(state.hypotheses[id]).toBeDefined();
    expect(state.items[id].kind).toBe('hypothesis');
    expect(state.log[0].kind).toBe('hypothesis');
    expect(state.log[0].refs).toContain(id);
  });

  it('修正假设会保留修订历史并记录日志', () => {
    const id = useGameStore.getState().addHypothesis('旧假设', '旧解释');
    useGameStore.getState().reviseHypothesis(id, '新解释', '质量数据无法支持旧说法');
    const hypothesis = useGameStore.getState().hypotheses[id];
    expect(hypothesis.statement).toBe('新解释');
    expect(hypothesis.revisions).toHaveLength(1);
    expect(hypothesis.revisions[0].from).toBe('旧解释');
    expect(hypothesis.revisions[0].reason).toContain('质量');
    expect(useGameStore.getState().log[0].kind).toBe('revision');
  });

  it('删除墙上对象会同时删除相关关系线', () => {
    const store = useGameStore.getState();
    const [a, b] = [content.evidence[0].id, content.evidence[1].id];
    store.pinEvidence(a);
    store.pinEvidence(b);
    store.addEdge(a, b, 'compares');
    expect(Object.keys(useGameStore.getState().edges)).toHaveLength(1);
    store.removeItem(a);
    expect(Object.keys(useGameStore.getState().edges)).toHaveLength(0);
    expect(Object.keys(useGameStore.getState().items)).toHaveLength(1);
  });

  it('状态会写入 localStorage 存档', () => {
    useGameStore.getState().markArchiveRead(content.archives[0].id);
    const raw = localStorage.getItem(SAVE_KEY);
    expect(raw).toBeTruthy();
    expect(raw).toContain(content.archives[0].id);
  });
});

describe('ARG 式调查：摘录与线索板', () => {
  const archive = content.archives[0];
  const anchor = { block: 0, start: 4, end: 12 };
  const quote = archive.translation.text.slice(4, 12);

  it('摘录会保存原文、来源、段落位置与上下文', () => {
    const id = useGameStore.getState().addExcerpt({
      archiveId: archive.id,
      quote,
      anchor,
      context: archive.translation.text.slice(0, 60),
    });
    const excerpt = useGameStore.getState().excerpts[id];
    expect(excerpt).toBeDefined();
    expect(excerpt.archiveId).toBe(archive.id);
    expect(excerpt.quote).toBe(quote.trim());
    expect(excerpt.anchor).toEqual(anchor);
    expect(excerpt.status).toBe('unverified');
    expect(excerpt.pinned).toBe(false);
    expect(excerpt.note).toBe('');
  });

  it('摘录的备注与证据状态可以修改', () => {
    const id = useGameStore.getState().addExcerpt({ archiveId: archive.id, quote, anchor });
    useGameStore.getState().updateExcerpt(id, { note: '这句话和另一份记录矛盾', status: 'contradicted' });
    const excerpt = useGameStore.getState().excerpts[id];
    expect(excerpt.note).toBe('这句话和另一份记录矛盾');
    expect(excerpt.status).toBe('contradicted');
  });

  it('摘录可以钉到调查墙并可与其它卡片建立关系', () => {
    const id = useGameStore.getState().addExcerpt({ archiveId: archive.id, quote, anchor });
    useGameStore.getState().pinExcerpt(id);
    const item = useGameStore.getState().items[id];
    expect(item?.kind).toBe('excerpt');
    expect(useGameStore.getState().excerpts[id].pinned).toBe(true);

    useGameStore.getState().pinEvidence(content.evidence[0].id);
    useGameStore.getState().addEdge(id, content.evidence[0].id, 'supports');
    expect(Object.values(useGameStore.getState().edges)).toHaveLength(1);
  });

  it('从墙上移除摘录卡片时，线索板里的摘录仍保留', () => {
    const id = useGameStore.getState().addExcerpt({ archiveId: archive.id, quote, anchor });
    useGameStore.getState().pinExcerpt(id);
    useGameStore.getState().removeItem(id);
    const state = useGameStore.getState();
    expect(state.excerpts[id]).toBeDefined();
    expect(state.excerpts[id].pinned).toBe(false);
    expect(state.items[id]).toBeUndefined();
  });

  it('删除摘录会同时清理墙上卡片与关系线', () => {
    const store = useGameStore.getState();
    const id = store.addExcerpt({ archiveId: archive.id, quote, anchor });
    store.pinExcerpt(id);
    store.pinEvidence(content.evidence[0].id);
    store.addEdge(id, content.evidence[0].id, 'compares');
    store.deleteExcerpt(id);
    const state = useGameStore.getState();
    expect(state.excerpts[id]).toBeUndefined();
    expect(state.items[id]).toBeUndefined();
    expect(Object.keys(state.edges)).toHaveLength(0);
  });

  it('来源追溯请求带递增 nonce，可清除', () => {
    const store = useGameStore.getState();
    store.requestTrace(archive.id, quote, 0);
    const first = useGameStore.getState().traceTarget;
    expect(first?.archiveId).toBe(archive.id);
    expect(first?.nonce).toBe(1);
    store.requestTrace(archive.id, quote, 1);
    expect(useGameStore.getState().traceTarget?.nonce).toBe(2);
    store.clearTrace();
    expect(useGameStore.getState().traceTarget).toBeNull();
  });

  it('摘录会写入存档，但 traceTarget 不持久化', () => {
    const id = useGameStore.getState().addExcerpt({ archiveId: archive.id, quote, anchor });
    useGameStore.getState().requestTrace(archive.id, quote);
    const raw = localStorage.getItem(SAVE_KEY);
    expect(raw).toContain(id);
    expect(raw).not.toContain('"traceTarget":{');
  });
});
