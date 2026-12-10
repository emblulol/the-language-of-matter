import { beforeEach, describe, expect, it } from 'vitest';
import { computeCompletion } from '../lib/completion';
import { content } from '../data';
import type { BoardEdge, BoardItem, Evidence, Hypothesis } from '../types';

const evidenceOfKind = (kind: Evidence['kind'], exclude?: string[]): Evidence => {
  const found = content.evidence.find((e) => e.kind === kind && !(exclude ?? []).includes(e.id));
  if (!found) throw new Error(`内容缺少 ${kind} 类证据`);
  return found;
};

const prep = evidenceOfKind('preparation');
const ident = evidenceOfKind('identification');
const obs = evidenceOfKind('observation');
const theory = evidenceOfKind('theory');
const quantities = content.evidence.filter((e) => e.kind === 'quantity');
const phlogistonEvidence = content.evidence.filter((e) => e.theoryIds.includes('phlogiston'));

function item(id: string): BoardItem {
  return { id, kind: 'evidence', refId: id, position: { x: 0, y: 0 } };
}

function hypothesis(id: string): Hypothesis {
  return {
    id,
    title: `假设 ${id}`,
    statement: '测试假设',
    createdAt: 1,
    updatedAt: 1,
    status: 'active',
    revisions: [],
  };
}

interface Scenario {
  items: Record<string, BoardItem>;
  edges: Record<string, BoardEdge>;
  hypotheses: Record<string, Hypothesis>;
  extractedEvidenceIds: string[];
}

function emptyScenario(): Scenario {
  return { items: {}, edges: {}, hypotheses: {}, extractedEvidenceIds: [] };
}

function edge(source: string, target: string, relation: BoardEdge['relation']): BoardEdge {
  return { id: `${source}->${target}:${relation}`, source, target, relation };
}

describe('完成条件判定', () => {
  let scenario: Scenario;
  beforeEach(() => {
    scenario = emptyScenario();
  });

  it('空状态：六个条件全部未达成', () => {
    const report = computeCompletion(scenario);
    expect(report.metCount).toBe(0);
    expect(report.completed).toBe(false);
    expect(report.criteria.map((c) => c.id)).toEqual([
      'contributions',
      'oxygen-process',
      'phlogiston',
      'difficulties',
      'lavoisier-evidence',
      'fact-vs-interpretation',
    ]);
  });

  it('条件一：需要三位主要研究者的证据都已被提取', () => {
    const scheeleEvidence = content.evidence.find((e) => e.personIds.includes('scheele'))!;
    const priestleyEvidence = content.evidence.find((e) => e.personIds.includes('priestley'))!;
    const lavoisierEvidence = content.evidence.find((e) => e.personIds.includes('lavoisier'))!;

    scenario.extractedEvidenceIds = [scheeleEvidence.id, priestleyEvidence.id];
    expect(computeCompletion(scenario).criteria[0].met).toBe(false);

    scenario.extractedEvidenceIds.push(lavoisierEvidence.id);
    expect(computeCompletion(scenario).criteria[0].met).toBe(true);
  });

  it('条件二：制备证据与识别证据需要在墙上直接相连', () => {
    scenario.items = {
      [prep.id]: item(prep.id),
      [ident.id]: item(ident.id),
    };
    expect(computeCompletion(scenario).criteria[1].met).toBe(false);

    scenario.edges = { [prep.id]: edge(prep.id, ident.id, 'compares') };
    expect(computeCompletion(scenario).criteria[1].met).toBe(true);
  });

  it('条件三与四：假设需连到燃素说证据，并出现反驳关系', () => {
    const h1 = hypothesis('h1');
    scenario.items[phlogistonEvidence[0].id] = item(phlogistonEvidence[0].id);
    scenario.hypotheses = { h1 };
    scenario.items[h1.id] = { id: h1.id, kind: 'hypothesis', refId: h1.id, position: { x: 0, y: 0 } };
    expect(computeCompletion(scenario).criteria[2].met).toBe(false);

    scenario.edges = {
      e1: edge(h1.id, phlogistonEvidence[0].id, 'supports'),
    };
    expect(computeCompletion(scenario).criteria[2].met).toBe(true);
    expect(computeCompletion(scenario).criteria[3].met).toBe(false);

    scenario.edges.e2 = edge(h1.id, phlogistonEvidence[0].id, 'refutes');
    expect(computeCompletion(scenario).criteria[3].met).toBe(true);
  });

  it('条件五：同一假设需要至少两条定量证据', () => {
    expect(quantities.length).toBeGreaterThanOrEqual(2);
    const h2 = hypothesis('h2');
    scenario.hypotheses = { h2 };
    scenario.items[h2.id] = { id: h2.id, kind: 'hypothesis', refId: h2.id, position: { x: 0, y: 0 } };
    scenario.items[quantities[0].id] = item(quantities[0].id);
    scenario.edges = { e1: edge(h2.id, quantities[0].id, 'supports') };
    expect(computeCompletion(scenario).criteria[4].met).toBe(false);

    scenario.items[quantities[1].id] = item(quantities[1].id);
    scenario.edges.e2 = edge(h2.id, quantities[1].id, 'supports');
    expect(computeCompletion(scenario).criteria[4].met).toBe(true);
  });

  it('条件六：同一假设上同时连接观察与理论', () => {
    const h3 = hypothesis('h3');
    scenario.hypotheses = { h3 };
    scenario.items[h3.id] = { id: h3.id, kind: 'hypothesis', refId: h3.id, position: { x: 0, y: 0 } };
    scenario.items[obs.id] = item(obs.id);
    scenario.items[theory.id] = item(theory.id);
    scenario.edges = { e1: edge(h3.id, obs.id, 'supports') };
    expect(computeCompletion(scenario).criteria[5].met).toBe(false);

    scenario.edges.e2 = edge(h3.id, theory.id, 'reports');
    expect(computeCompletion(scenario).criteria[5].met).toBe(true);
  });

  it('六个条件全部满足时整体完成', () => {
    const h4 = hypothesis('h4');
    const scheeleEvidence = content.evidence.find((e) => e.personIds.includes('scheele'))!;
    const priestleyEvidence = content.evidence.find((e) => e.personIds.includes('priestley'))!;
    const lavoisierEvidence = content.evidence.find((e) => e.personIds.includes('lavoisier'))!;

    scenario.hypotheses = { h4 };
    scenario.items = {
      [h4.id]: { id: h4.id, kind: 'hypothesis', refId: h4.id, position: { x: 0, y: 0 } },
      [prep.id]: item(prep.id),
      [ident.id]: item(ident.id),
      [phlogistonEvidence[0].id]: item(phlogistonEvidence[0].id),
      [quantities[0].id]: item(quantities[0].id),
      [quantities[1].id]: item(quantities[1].id),
      [obs.id]: item(obs.id),
      [theory.id]: item(theory.id),
    };
    scenario.edges = {
      a: edge(prep.id, ident.id, 'compares'),
      b: edge(h4.id, phlogistonEvidence[0].id, 'records'),
      c: edge(h4.id, phlogistonEvidence[0].id, 'refutes'),
      d: edge(h4.id, quantities[0].id, 'supports'),
      e: edge(h4.id, quantities[1].id, 'supports'),
      f: edge(h4.id, obs.id, 'supports'),
      g: edge(h4.id, theory.id, 'reports'),
    };
    scenario.extractedEvidenceIds = [scheeleEvidence.id, priestleyEvidence.id, lavoisierEvidence.id];

    const report = computeCompletion(scenario);
    expect(report.metCount).toBe(6);
    expect(report.completed).toBe(true);
  });
});
