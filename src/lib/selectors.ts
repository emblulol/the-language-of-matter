/**
 * 只读派生数据：把「玩家状态」与「内容数据」组合成界面需要的形状。
 * 不修改任何状态。
 */
import type { BoardEdge, BoardItem, Evidence, Hypothesis, Person } from '../types';
import { archiveById, evidenceById, personById, sourceTitleOf } from '../data';
import type { GameData } from '../store/gameStore';

export function itemsArray(items: Record<string, BoardItem>): BoardItem[] {
  return Object.values(items);
}

export function edgesArray(edges: Record<string, BoardEdge>): BoardEdge[] {
  return Object.values(edges);
}

export function evidenceItems(state: Pick<GameData, 'items'>): BoardItem[] {
  return itemsArray(state.items).filter((i) => i.kind === 'evidence');
}

export function boardEvidence(state: Pick<GameData, 'items'>): Evidence[] {
  return evidenceItems(state)
    .map((item) => evidenceById(item.refId ?? item.id))
    .filter((e): e is Evidence => e !== undefined);
}

export function extractedEvidence(state: Pick<GameData, 'extractedEvidenceIds'>): Evidence[] {
  return state.extractedEvidenceIds
    .map((id) => evidenceById(id))
    .filter((e): e is Evidence => e !== undefined);
}

export function edgesOfItem(state: Pick<GameData, 'edges'>, itemId: string): BoardEdge[] {
  return edgesArray(state.edges).filter((e) => e.source === itemId || e.target === itemId);
}

export function hypothesisEvidence(
  state: Pick<GameData, 'items' | 'edges' | 'hypotheses'>,
  hypothesisId: string,
): { evidence: Evidence; relation: BoardEdge['relation']; direction: 'in' | 'out' }[] {
  const result: { evidence: Evidence; relation: BoardEdge['relation']; direction: 'in' | 'out' }[] =
    [];
  for (const edge of edgesOfItem(state, hypothesisId)) {
    if (edge.source !== hypothesisId && edge.target !== hypothesisId) continue;
    const otherId = edge.source === hypothesisId ? edge.target : edge.source;
    const evidence = evidenceById(otherId);
    if (!evidence) continue;
    result.push({
      evidence,
      relation: edge.relation,
      direction: edge.source === hypothesisId ? 'out' : 'in',
    });
  }
  return result;
}

export function hypothesisTally(
  state: Pick<GameData, 'edges'>,
  hypothesisId: string,
): { supports: number; refutes: number; total: number } {
  const edges = edgesOfItem(state, hypothesisId);
  return {
    supports: edges.filter((e) => e.relation === 'supports').length,
    refutes: edges.filter((e) => e.relation === 'refutes').length,
    total: edges.length,
  };
}

export function personOfEvidence(evidence: Evidence): Person | undefined {
  return evidence.personIds.map((id) => personById(id)).find(Boolean);
}

export function evidenceSourceLabel(evidence: Evidence): string {
  return sourceTitleOf(evidence);
}

export function archiveTitle(archiveId: string): string {
  return archiveById(archiveId)?.title ?? '未知档案';
}

export function hypothesisList(hypotheses: Record<string, Hypothesis>): Hypothesis[] {
  return Object.values(hypotheses).sort((a, b) => b.updatedAt - a.updatedAt);
}

export function countByKind(evidence: Evidence[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const ev of evidence) counts[ev.kind] = (counts[ev.kind] ?? 0) + 1;
  return counts;
}

/** 板上证据按来源档案分组 */
export function evidenceByArchive(state: Pick<GameData, 'items'>): Map<string, Evidence[]> {
  const map = new Map<string, Evidence[]>();
  for (const ev of boardEvidence(state)) {
    const list = map.get(ev.archiveId) ?? [];
    list.push(ev);
    map.set(ev.archiveId, list);
  }
  return map;
}
