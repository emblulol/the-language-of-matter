/**
 * 共享类型契约 —— 全项目唯一的数据结构定义。
 * 其他模块只读取本文件，不修改（修改须由 Lead 统一进行）。
 */

/* ------------------------------------------------------------------ */
/* 史料与内容                                                          */
/* ------------------------------------------------------------------ */

export type Locale = 'en' | 'fr' | 'la' | 'de' | 'zh';

/**
 * 史料的可信度标记，对应设计文档 §11.3 的「三个层次」：
 * - verbatim   第一层：原文照录（仅限公有领域短引文，逐字可信）
 * - paraphrase 第二层：编者据史料意译/改写（明确不是逐字原文）
 * - editorial  第三层：游戏原创的编者说明（不冒充历史人物言论）
 */
export type Authenticity = 'verbatim' | 'paraphrase' | 'editorial';

export interface SourceRef {
  /** 人类可读的出处，如：Priestley, Experiments and Observations on Different Kinds of Air, Vol. II (1775) */
  citation: string;
  /** 可选的外部参考链接（仅作展示，游戏运行时不联网） */
  url?: string;
  /** 许可信息 */
  license: string;
  authenticity: Authenticity;
}

export interface TextBlock {
  lang: Locale;
  label?: string;
  text: string;
}

/** 档案类型，对应设计文档 §5.1 */
export type ArchiveKind =
  | 'treatise' // 原始论文 / 公开出版物
  | 'letter' // 私人书信
  | 'lab_note' // 实验记录
  | 'instrument' // 仪器资料
  | 'substance' // 物质记录
  | 'debate' // 历史争论
  | 'modern' // 后世研究
  | 'editorial'; // 编者材料

/** 一份历史档案 */
export interface ArchiveDoc {
  id: string;
  title: string;
  /** 原文标题（如有） */
  titleOriginal?: string;
  /** 撰写/发表年份；null 表示年份不详 */
  year: number | null;
  /** 展示用年份文本，如 "1774年8月" */
  yearLabel: string;
  /** 作者 person id；编者材料固定为 "editor" */
  authorId: string;
  kind: ArchiveKind;
  source: SourceRef;
  /** 第一层：原文（可能没有） */
  original?: TextBlock;
  /** 译文 */
  translation: TextBlock;
  /** 第二层：历史背景（编者撰写） */
  context: string;
  /** 一句话摘要，用于列表与搜索 */
  summary: string;
  place?: string;
  /** 可提取出的证据 id，按阅读顺序排列 */
  evidenceIds: string[];
  personIds: string[];
  experimentIds: string[];
  theoryIds: string[];
  tags: string[];
}

/**
 * 认识活动的种类，对应设计文档 §7.1。
 * 游戏必须区分：观察 / 制备 / 识别 / 理论 / 共同体认知。
 * 另外单列 quantity（定量测量），因为 §8.3 问题四强调定量测量改变了化学。
 */
export type EvidenceKind =
  | 'observation'
  | 'preparation'
  | 'identification'
  | 'theory'
  | 'community'
  | 'quantity';

/** 从档案中提取出的一条证据 */
export interface Evidence {
  id: string;
  /** 卡片标题（短） */
  label: string;
  /** 陈述：这条证据到底说了什么 */
  statement: string;
  kind: EvidenceKind;
  /** 来源档案 */
  archiveId: string;
  /** 档案中的对应片段（可为摘句） */
  quote: string;
  personIds: string[];
  experimentIds: string[];
  theoryIds: string[];
  /** 相关但独立的其它证据 */
  crossLinks?: string[];
}

export interface Person {
  id: string;
  /** 中文名 */
  name: string;
  /** 原名 */
  nameOriginal: string;
  lifespan: string;
  /** 在故事中的身份定位 */
  role: string;
  bio: string;
  /** 头像用的短标识（如 "KS" / "普"） */
  monogram: string;
  /** 主题色，#rrggbb */
  color: string;
}

export interface Experiment {
  id: string;
  title: string;
  year: number | null;
  yearLabel: string;
  personIds: string[];
  /** 仪器与材料 */
  apparatus: string;
  /** 步骤 */
  procedure: string[];
  /** 观察到的现象（只写观察，不写解释） */
  observations: string[];
  evidenceIds: string[];
  archiveIds: string[];
}

export interface Theory {
  id: string;
  name: string;
  yearLabel: string;
  proponents: string[];
  /** 核心主张 */
  claims: string[];
  /** 能解释的现象 */
  explains: string[];
  /** 面对的困难 / 反常 */
  difficulties: string[];
  evidenceIds: string[];
  personIds: string[];
  /** 历史理论 或 后世/现代解释 */
  status: 'historical' | 'modern';
}

/** 第一章的调查问题簇，对应设计文档 §8.3 */
export interface QuestionCluster {
  id: string;
  title: string;
  question: string;
  summary: string;
  /** 与该问题相关的档案入口 */
  archiveIds: string[];
  /** 建议入口证据（不强制） */
  entryEvidenceIds: string[];
}

export interface Chapter {
  id: string;
  title: string;
  subtitle: string;
  premise: string;
  /** 开场引导 */
  intro: string;
  questionClusters: QuestionCluster[];
  /** 完成条件的人类可读说明 */
  closingNote: string;
}

/** 全部内容集合 */
export interface GameContent {
  chapter: Chapter;
  people: Person[];
  archives: ArchiveDoc[];
  evidence: Evidence[];
  experiments: Experiment[];
  theories: Theory[];
}

/* ------------------------------------------------------------------ */
/* 玩家状态                                                            */
/* ------------------------------------------------------------------ */

/** 证据之间、证据与假设之间的关系，对应设计文档 §6.2 */
export type RelationKind =
  | 'supports' // 支持
  | 'refutes' // 反驳
  | 'records' // 记载
  | 'reports' // 报告
  | 'infers' // 推论
  | 'compares' // 比较
  | 'derives' // 来源
  | 'uncertain'; // 不确定

export interface RelationMeta {
  kind: RelationKind;
  label: string;
  description: string;
  /** 连接线颜色（主题 token 或 #hex） */
  color: string;
}

export type BoardItemKind = 'evidence' | 'hypothesis' | 'note' | 'archive' | 'excerpt';

/* ------------------------------------------------------------------ */
/* ARG 式调查：玩家摘录与线索板                                         */
/* ------------------------------------------------------------------ */

/** 摘录在原文中的位置（第几个段落 + 段内字符偏移） */
export interface ExcerptAnchor {
  /** 译文的第几个段落块（从 0 开始） */
  block: number;
  /** 段内起始字符偏移 */
  start: number;
  /** 段内结束字符偏移 */
  end: number;
}

/** 证据状态：帮助玩家整理，不是任务进度或评分 */
export type ExcerptStatus = 'unverified' | 'verified' | 'contradicted' | 'used' | 'refuted';

/** 玩家从文献中亲手摘录的一段文字（区别于内容预置的可提取证据） */
export interface Excerpt {
  id: string;
  archiveId: string;
  /** 玩家选中的原文片段 */
  quote: string;
  anchor: ExcerptAnchor;
  /** 选中位置前后的上下文，便于日后追溯 */
  context?: string;
  createdAt: number;
  /** 玩家备注 */
  note: string;
  status: ExcerptStatus;
  /** 是否已经放到调查墙上 */
  pinned: boolean;
}

/** 从线索板跳回文献原文的请求 */
export interface TraceTarget {
  archiveId: string;
  quote: string;
  /** 期望定位到的段落；不传则由阅读器自行查找 */
  block?: number;
  /** 每次请求递增，用于触发重复定位 */
  nonce: number;
}


/** 调查墙上的一个对象 */
export interface BoardItem {
  /** 对象 id；evidence 使用 evidence.id，hypothesis 使用 hypothesis.id，note 使用 note.id */
  id: string;
  kind: BoardItemKind;
  /** 引用对象 id（evidence/archive/note/hypothesis 的 id） */
  refId?: string;
  position: { x: number; y: number };
  /** 是否被玩家固定（不收拢） */
  pinned?: boolean;
  /** 可选的高亮色 */
  color?: string;
}

/** 调查墙上的一条连接 */
export interface BoardEdge {
  id: string;
  source: string;
  target: string;
  relation: RelationKind;
  /** 玩家添加的说明 */
  note?: string;
}

export interface HypothesisRevision {
  at: number;
  from: string;
  to: string;
  reason: string;
}

export interface Hypothesis {
  id: string;
  title: string;
  /** 玩家自己写的假设内容 */
  statement: string;
  createdAt: number;
  updatedAt: number;
  /** 假设的状态：活跃 / 已被修正 / 已放弃 */
  status: 'active' | 'revised' | 'abandoned';
  /** 修正历史 */
  revisions: HypothesisRevision[];
}

export type NoteKind = 'question' | 'note';

export interface PlayerNote {
  id: string;
  kind: NoteKind;
  text: string;
  createdAt: number;
  /** 可选：从哪份档案里想到的 */
  archiveId?: string;
  /** 是否已解决 */
  resolved?: boolean;
}

export type ThoughtLogKind =
  | 'question' // 问题记录
  | 'hypothesis' // 假设建立
  | 'revision' // 理论修正
  | 'discovery' // 重要发现
  | 'unresolved'; // 未解决问题

export interface ThoughtLogEntry {
  id: string;
  kind: ThoughtLogKind;
  text: string;
  createdAt: number;
  /** 关联对象 id（证据 / 假设 / 档案） */
  refs?: string[];
}

/* ------------------------------------------------------------------ */
/* 完成条件（对应设计文档 §8.4）                                        */
/* ------------------------------------------------------------------ */

export type CompletionCriterionId =
  | 'contributions'
  | 'oxygen-process'
  | 'phlogiston'
  | 'difficulties'
  | 'lavoisier-evidence'
  | 'fact-vs-interpretation';

export interface CompletionCriterion {
  id: CompletionCriterionId;
  title: string;
  detail: string;
  met: boolean;
  /** 达成情况的可读描述 */
  progress: string;
}

export interface CompletionReport {
  criteria: CompletionCriterion[];
  metCount: number;
  total: number;
  completed: boolean;
}

/* ------------------------------------------------------------------ */
/* 检索 / 索引辅助类型                                                  */
/* ------------------------------------------------------------------ */

export interface SearchHit {
  kind: 'archive' | 'evidence' | 'person' | 'experiment' | 'theory';
  id: string;
  title: string;
  snippet: string;
}
