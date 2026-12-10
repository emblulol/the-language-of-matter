/**
 * 档案室的本地类型与纯函数。
 *
 * 这里只做「只读内容数据 + 玩家状态 → 界面需要的形状」的推导，
 * 不修改任何状态，也不重复定义 §5 / §7.1 / §11 的全局契约。
 */
import type {
  ArchiveDoc,
  ArchiveKind,
  Experiment,
  Locale,
  Person,
  SearchHit,
  Theory,
} from '../../types';
import { content } from '../../data';

/** 右侧栏当前展示的关联材料详情（点击人物/实验/理论 chip 后进入） */
export type ArchiveDetail =
  | { kind: 'person'; person: Person }
  | { kind: 'experiment'; experiment: Experiment }
  | { kind: 'theory'; theory: Theory };

/** 左侧栏的筛选状态；query 单独用来切换「检索结果 / 档案列表」两种模式 */
export interface ArchiveFilters {
  query: string;
  /** 档案类型多选；空数组代表全部 */
  kinds: ArchiveKind[];
  /** 人物筛选（作者或档案相关人物）；空字符串代表全部 */
  personId: string;
  /** 只看未读 */
  unreadOnly: boolean;
  /** 问题簇筛选；null 代表不按问题簇过滤 */
  clusterId: string | null;
}

export const INITIAL_FILTERS: ArchiveFilters = {
  query: '',
  kinds: [],
  personId: '',
  unreadOnly: false,
  clusterId: null,
};

/** 设计文档 §5.1 的档案类型顺序（labels.ts 未提供顺序，仅在此用于筛选按钮排序） */
export const ARCHIVE_KIND_ORDER: ArchiveKind[] = [
  'treatise',
  'letter',
  'lab_note',
  'instrument',
  'substance',
  'debate',
  'modern',
  'editorial',
];

/** 原文语种的中文展示名 */
export const LOCALE_LABELS: Record<Locale, string> = {
  en: '英文原文',
  fr: '法文原文',
  la: '拉丁文原文',
  de: '德文原文',
  zh: '中文',
};

export const SEARCH_GROUP_ORDER: SearchHit['kind'][] = [
  'archive',
  'evidence',
  'person',
  'theory',
  'experiment',
];

export const SEARCH_GROUP_LABELS: Record<SearchHit['kind'], string> = {
  archive: '档案',
  evidence: '证据',
  person: '人物',
  theory: '理论',
  experiment: '实验',
};

export function hasActiveFilters(filters: ArchiveFilters): boolean {
  return (
    filters.query.trim().length > 0 ||
    filters.kinds.length > 0 ||
    filters.personId !== '' ||
    filters.unreadOnly ||
    filters.clusterId !== null
  );
}

/** 除检索词之外是否还有筛选条件（检索框自己可以单独清除） */
export function hasFilterConditions(filters: ArchiveFilters): boolean {
  return filters.kinds.length > 0 || filters.personId !== '' || filters.unreadOnly || filters.clusterId !== null;
}

/** 按类型 / 人物 / 未读 / 问题簇过滤档案，保持内容数据里的原始顺序 */
export function filterArchives(
  archives: ArchiveDoc[],
  filters: ArchiveFilters,
  readIds: ReadonlySet<string>,
): ArchiveDoc[] {
  const cluster = filters.clusterId
    ? content.chapter.questionClusters.find((item) => item.id === filters.clusterId)
    : undefined;
  const clusterIds = cluster ? new Set(cluster.archiveIds) : null;

  return archives.filter((doc) => {
    if (clusterIds && !clusterIds.has(doc.id)) return false;
    if (filters.kinds.length > 0 && !filters.kinds.includes(doc.kind)) return false;
    if (
      filters.personId !== '' &&
      doc.authorId !== filters.personId &&
      !doc.personIds.includes(filters.personId)
    ) {
      return false;
    }
    if (filters.unreadOnly && readIds.has(doc.id)) return false;
    return true;
  });
}

/** 当前数据里实际出现过的档案类型（避免为不存在的数据渲染筛选按钮） */
export function kindsPresent(archives: ArchiveDoc[]): ArchiveKind[] {
  const present = new Set(archives.map((doc) => doc.kind));
  return ARCHIVE_KIND_ORDER.filter((kind) => present.has(kind));
}

/** 可以作为人物筛选入口的人：作者或档案的相关人物 */
export function peopleOfArchives(archives: ArchiveDoc[]): Person[] {
  const ids = new Set<string>();
  for (const doc of archives) {
    if (doc.authorId !== 'editor') ids.add(doc.authorId);
    for (const personId of doc.personIds) ids.add(personId);
  }
  return content.people.filter((person) => ids.has(person.id));
}

/** 第一份未读档案；全部读完时退回第一份 */
export function defaultArchiveId(archives: ArchiveDoc[], readIds: ReadonlySet<string>): string | null {
  const firstUnread = archives.find((doc) => !readIds.has(doc.id));
  return (firstUnread ?? archives[0])?.id ?? null;
}

/** 问题簇入口在数据里的档案（保持簇内顺序） */
export function archivesOfCluster(clusterId: string): ArchiveDoc[] {
  const cluster = content.chapter.questionClusters.find((item) => item.id === clusterId);
  if (!cluster) return [];
  return cluster.archiveIds
    .map((id) => content.archives.find((doc) => doc.id === id))
    .filter((doc): doc is ArchiveDoc => doc !== undefined);
}

/** 把 searchAll 的扁平结果按类型分组，只保留非空分组 */
export function groupHits(hits: SearchHit[]): { kind: SearchHit['kind']; label: string; hits: SearchHit[] }[] {
  return SEARCH_GROUP_ORDER.map((kind) => ({
    kind,
    label: SEARCH_GROUP_LABELS[kind],
    hits: hits.filter((hit) => hit.kind === kind),
  })).filter((group) => group.hits.length > 0);
}

/** 某个理论/实验/人物关联的档案，供右侧详情卡片跳转 */
export function archivesOfPerson(personId: string): ArchiveDoc[] {
  return content.archives.filter(
    (doc) => doc.authorId === personId || doc.personIds.includes(personId),
  );
}

export function archivesOfTheory(theoryId: string): ArchiveDoc[] {
  return content.archives.filter((doc) => doc.theoryIds.includes(theoryId));
}

export function archivesOfExperiment(experimentId: string): ArchiveDoc[] {
  return content.archives.filter((doc) => doc.experimentIds.includes(experimentId));
}
