/**
 * 完成条件判定（设计文档 §8.4）。
 *
 * 原则：不检查玩家的措辞，只检查玩家是否真的建立了结构性的认识关系：
 * 把哪些证据、什么样的关系、连到了哪个假设上。
 */
import type { BoardEdge, CompletionCriterion, CompletionReport, Evidence, Hypothesis } from '../types';
import { evidenceById } from '../data';
import type { GameData } from '../store/gameStore';

type CompletionState = Pick<
  GameData,
  'items' | 'edges' | 'hypotheses' | 'extractedEvidenceIds'
>;

const MAIN_RESEARCHERS = [
  { id: 'scheele', name: '舍勒' },
  { id: 'priestley', name: '普利斯特里' },
  { id: 'lavoisier', name: '拉瓦锡' },
];

function boardEvidence(state: CompletionState): Evidence[] {
  return Object.values(state.items)
    .filter((i) => i.kind === 'evidence')
    .map((i) => evidenceById(i.refId ?? i.id))
    .filter((e): e is Evidence => e !== undefined);
}

function edges(state: CompletionState): BoardEdge[] {
  return Object.values(state.edges);
}

function isPhlogistonEvidence(evidence: Evidence): boolean {
  return evidence.theoryIds.includes('phlogiston');
}

function hypothesisTouched(
  state: CompletionState,
  itemId: string,
): Hypothesis | undefined {
  return state.hypotheses[itemId];
}

/** 存在一条连接「制备证据」与「识别证据」的直接连接（方向不限） */
function hasPrepIdentLink(state: CompletionState): boolean {
  const prep = new Set(
    boardEvidence(state)
      .filter((e) => e.kind === 'preparation')
      .map((e) => e.id),
  );
  const ident = new Set(
    boardEvidence(state)
      .filter((e) => e.kind === 'identification')
      .map((e) => e.id),
  );
  return edges(state).some(
    (e) => (prep.has(e.source) && ident.has(e.target)) || (ident.has(e.source) && prep.has(e.target)),
  );
}

function hypothesisWithRelations(
  state: CompletionState,
  predicate: (evidence: Evidence, edge: BoardEdge) => boolean,
): string | undefined {
  for (const hypothesis of Object.values(state.hypotheses)) {
    if (hypothesis.status === 'abandoned') continue;
    const hit = edges(state).some((edge) => {
      if (edge.source !== hypothesis.id && edge.target !== hypothesis.id) return false;
      const otherId = edge.source === hypothesis.id ? edge.target : edge.source;
      const evidence = evidenceById(otherId);
      return evidence ? predicate(evidence, edge) : false;
    });
    if (hit) return hypothesis.id;
  }
  return undefined;
}

export function computeCompletion(state: CompletionState): CompletionReport {
  const onBoard = boardEvidence(state);
  const allEdges = edges(state);
  const extracted = state.extractedEvidenceIds
    .map((id) => evidenceById(id))
    .filter((e): e is Evidence => e !== undefined);

  /* 1. 区分不同研究者的实验贡献 */
  const coveredResearchers = MAIN_RESEARCHERS.filter((researcher) =>
    extracted.some((ev) => ev.personIds.includes(researcher.id)),
  );
  const criterion1: CompletionCriterion = {
    id: 'contributions',
    title: '区分不同研究者的实验贡献',
    detail: '从「舍勒」「普利斯特里」「拉瓦锡」三位主要研究者的档案中，各自至少提取一条证据。',
    met: coveredResearchers.length === MAIN_RESEARCHERS.length,
    progress: `${coveredResearchers.map((r) => r.name).join('、') || '尚未提取'} —— ${coveredResearchers.length}/${MAIN_RESEARCHERS.length} 位`,
  };

  /* 2. 识别氧气的制备与识别过程 */
  const prepCount = onBoard.filter((e) => e.kind === 'preparation').length;
  const identCount = onBoard.filter((e) => e.kind === 'identification').length;
  const linked = hasPrepIdentLink(state);
  const criterion2: CompletionCriterion = {
    id: 'oxygen-process',
    title: '识别这种气体的制备与识别过程',
    detail: '把一条「制备」证据和一条「识别」证据同时钉到调查墙上，并用关系线连接它们。',
    met: linked,
    progress: `制备证据 ${prepCount} 条 · 识别证据 ${identCount} 条${linked ? ' · 已建立连接' : ' · 尚未连接'}`,
  };

  /* 3. 解释燃素说的基本观点 */
  const phlogistonHypothesis = hypothesisWithRelations(state, (ev) => isPhlogistonEvidence(ev));
  const criterion3: CompletionCriterion = {
    id: 'phlogiston',
    title: '解释燃素说的基本观点',
    detail: '建立一个关于燃素说的假设，并用关系线把它与燃素说相关证据相连。',
    met: phlogistonHypothesis !== undefined,
    progress: phlogistonHypothesis ? '已有一个假设与燃素说证据相连' : '尚未把假设与燃素说证据相连',
  };

  /* 4. 找出燃素说面对的关键实验困难 */
  const refuteEdges = allEdges.filter((e) => e.relation === 'refutes');
  const meaningfulRefute = refuteEdges.some((edge) => {
    const sourceEv = evidenceById(edge.source);
    const targetEv = evidenceById(edge.target);
    const touchesPhlogiston =
      (sourceEv && isPhlogistonEvidence(sourceEv)) || (targetEv && isPhlogistonEvidence(targetEv));
    const touchesHypothesis =
      hypothesisTouched(state, edge.source) !== undefined ||
      hypothesisTouched(state, edge.target) !== undefined;
    return Boolean(touchesPhlogiston || touchesHypothesis);
  });
  const criterion4: CompletionCriterion = {
    id: 'difficulties',
    title: '找出燃素说面对的关键实验困难',
    detail: '在墙上建立一条「反驳」关系：指向燃素说相关证据，或指向你自己的假设。',
    met: meaningfulRefute,
    progress:
      refuteEdges.length === 0
        ? '还没有任何「反驳」关系'
        : meaningfulRefute
          ? `已建立 ${refuteEdges.length} 条反驳关系`
          : '有反驳关系，但未指向燃素说或你的假设',
  };

  /* 5. 理解拉瓦锡理论的主要证据：至少两条定量证据连到同一个假设 */
  const quantityLinksByHypothesis = Object.values(state.hypotheses)
    .filter((h) => h.status !== 'abandoned')
    .map((h) => ({
      id: h.id,
      count: edges(state).filter((edge) => {
        if (edge.source !== h.id && edge.target !== h.id) return false;
        const otherId = edge.source === h.id ? edge.target : edge.source;
        return evidenceById(otherId)?.kind === 'quantity';
      }).length,
    }))
    .filter((entry) => entry.count >= 2);
  const quantityEvidence = onBoard.filter((e) => e.kind === 'quantity');
  const criterion5: CompletionCriterion = {
    id: 'lavoisier-evidence',
    title: '理解拉瓦锡理论的主要证据',
    detail: '让你的一个假设至少连接两条「定量测量」证据（例如密闭容器质量不变、煅灰增重）。',
    met: quantityLinksByHypothesis.length > 0,
    progress: `定量证据 ${quantityEvidence.length} 条` +
      (quantityLinksByHypothesis.length > 0
        ? ' · 已有假设获得两条以上定量证据支持'
        : ' · 尚未让同一假设连接两条定量证据'),
  };

  /* 6. 区分实验事实与理论解释 */
  const hasTheoryOnBoard = onBoard.some((e) => e.kind === 'theory');
  const hasObservationOnBoard = onBoard.some((e) => e.kind === 'observation');
  const linkedTheoryAndObservation =
    hypothesisWithRelations(state, (ev) => ev.kind === 'theory') !== undefined &&
    hypothesisWithRelations(state, (ev) => ev.kind === 'observation') !== undefined;
  const criterion6: CompletionCriterion = {
    id: 'fact-vs-interpretation',
    title: '区分实验事实与理论解释',
    detail: '同一个假设上，既连接一条「理论」证据（某人的解释），也连接一条「观察」证据（实际看到的现象）。',
    met: linkedTheoryAndObservation,
    progress:
      (hasTheoryOnBoard ? '理论证据已在墙上' : '缺少理论证据') +
      ' · ' +
      (hasObservationOnBoard ? '观察证据已在墙上' : '缺少观察证据') +
      (linkedTheoryAndObservation ? ' · 已连到同一假设' : ' · 尚未连到同一假设'),
  };

  const criteria = [criterion1, criterion2, criterion3, criterion4, criterion5, criterion6];
  const metCount = criteria.filter((c) => c.met).length;
  return {
    criteria,
    metCount,
    total: criteria.length,
    completed: metCount === criteria.length,
  };
}

export function isCompleted(state: CompletionState): boolean {
  return computeCompletion(state).completed;
}
