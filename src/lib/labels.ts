/**
 * 界面文案与关系/分类的中文标签 —— 全项目共享，避免各组件自造说法。
 */
import type {
  ArchiveKind,
  Authenticity,
  EvidenceKind,
  NoteKind,
  RelationKind,
  RelationMeta,
  ThoughtLogKind,
} from '../types';

/** 证据之间的八种关系（设计文档 §6.2） */
export const RELATIONS: RelationMeta[] = [
  {
    kind: 'supports',
    label: '支持',
    description: '这条材料支持某个观点',
    color: '#3f6b4f',
  },
  {
    kind: 'refutes',
    label: '反驳',
    description: '这条材料与某个观点矛盾',
    color: '#8c2f24',
  },
  {
    kind: 'records',
    label: '记载',
    description: '某份档案记载了某个事实',
    color: '#6b5a3e',
  },
  {
    kind: 'reports',
    label: '报告',
    description: '某人报告了某种观察',
    color: '#4a6472',
  },
  {
    kind: 'infers',
    label: '推论',
    description: '从现有证据推导出的结论',
    color: '#7a5b8f',
  },
  {
    kind: 'compares',
    label: '比较',
    description: '两份实验或观察存在可比较关系',
    color: '#8a6a2f',
  },
  {
    kind: 'derives',
    label: '来源',
    description: '这条证据来自某份档案',
    color: '#5c5750',
  },
  {
    kind: 'uncertain',
    label: '不确定',
    description: '当前材料不足以判断',
    color: '#9b9488',
  },
];

export const RELATION_MAP: Record<RelationKind, RelationMeta> = RELATIONS.reduce(
  (acc, r) => {
    acc[r.kind] = r;
    return acc;
  },
  {} as Record<RelationKind, RelationMeta>,
);

export function relationOf(kind: RelationKind): RelationMeta {
  return RELATION_MAP[kind];
}

/** 设计文档 §7.1 的五种认识活动 + 定量 */
export const EVIDENCE_KIND_LABELS: Record<EvidenceKind, string> = {
  observation: '观察',
  preparation: '制备',
  identification: '识别',
  theory: '理论',
  community: '共同体认知',
  quantity: '定量测量',
};

export const EVIDENCE_KIND_DESCRIPTIONS: Record<EvidenceKind, string> = {
  observation: '实际看到了什么',
  preparation: '如何获得某种物质',
  identification: '如何判断它是什么',
  theory: '如何解释观察到的现象',
  community: '其他人如何接受、质疑或改变认识',
  quantity: '测量到了多少，以及数字如何改变解释',
};

export const EVIDENCE_KIND_ORDER: EvidenceKind[] = [
  'observation',
  'preparation',
  'identification',
  'theory',
  'quantity',
  'community',
];

export const ARCHIVE_KIND_LABELS: Record<ArchiveKind, string> = {
  treatise: '公开出版物',
  letter: '私人书信',
  lab_note: '实验记录',
  instrument: '仪器资料',
  substance: '物质记录',
  debate: '争论记录',
  modern: '后世研究',
  editorial: '编者材料',
};

export const AUTHENTICITY_LABELS: Record<Authenticity, string> = {
  verbatim: '原文照录',
  paraphrase: '编者据史料意译',
  editorial: '游戏原创说明',
};

export const AUTHENTICITY_HINTS: Record<Authenticity, string> = {
  verbatim: '这段文字来自公有领域的原始史料，逐字可查。',
  paraphrase: '这段文字是编者依据史料作出的意译或改写，不是历史人物的逐字原文。',
  editorial: '这是游戏原创的说明文字，用来交代背景，不冒充任何历史人物的话。',
};

export const NOTE_KIND_LABELS: Record<NoteKind, string> = {
  question: '问题',
  note: '笔记',
};

export const THOUGHT_LOG_LABELS: Record<ThoughtLogKind, string> = {
  question: '问题记录',
  hypothesis: '假设建立',
  revision: '理论修正',
  discovery: '重要发现',
  unresolved: '未解决问题',
};

export const HYPOTHESIS_STATUS_LABELS = {
  active: '仍在考察',
  revised: '已修正',
  abandoned: '已放弃',
} as const;

/* ------------------------------------------------------------------ */
/* ARG 式调查：摘录与线索板                                             */
/* ------------------------------------------------------------------ */

/** 摘录卡片：玩家自己判断它的证据状态，不是任务进度 */
export const EXCERPT_STATUS_LABELS = {
  unverified: '未验证',
  verified: '已确认原文',
  contradicted: '与其他证据矛盾',
  used: '已用于推理',
  refuted: '已被推翻',
} as const;

export const EXCERPT_STATUS_HINTS = {
  unverified: '还没有核对它能否成立',
  verified: '已确认这段文字确实出自原文',
  contradicted: '它与其他材料给出的说法不一致',
  used: '已经放进调查墙参与推理',
  refuted: '新证据使这个说法不再成立',
} as const;

export const EXCERPT_STATUS_ORDER = [
  'unverified',
  'verified',
  'contradicted',
  'used',
  'refuted',
] as const;

/** 线索板入口与面板文案 */
export const CLUE_BOARD_LABELS = {
  title: '线索板',
  subtitle: '你亲手摘录与提取的材料，可以随时回到原文，也可以拖到调查墙上。',
  empty: '还没有线索。在文献中按住右键拖动选中一段文字，或使用「摘录所选」，就能把它放进这里。',
  filterAll: '全部',
  filterExcerpts: '我的摘录',
  filterEvidence: '预置证据',
  dragHint: '拖动卡片可放到调查墙；点击来源可回到原文位置。',
} as const;

