/**
 * 内容加载与校验。
 *
 * 内容文件位于 src/data/content/*.json，全部是只读的历史资料。
 * 玩家状态不在这里，见 src/store/gameStore.ts。
 */
import type {
  ArchiveDoc,
  Chapter,
  Evidence,
  Experiment,
  GameContent,
  Person,
  Theory,
} from '../types';
import chapterJson from './content/chapter.json';
import peopleJson from './content/people.json';
import archivesJson from './content/archives.json';
import evidenceJson from './content/evidence.json';
import experimentsJson from './content/experiments.json';
import theoriesJson from './content/theories.json';

export const content: GameContent = {
  chapter: chapterJson as unknown as Chapter,
  people: peopleJson as unknown as Person[],
  archives: archivesJson as unknown as ArchiveDoc[],
  evidence: evidenceJson as unknown as Evidence[],
  experiments: experimentsJson as unknown as Experiment[],
  theories: theoriesJson as unknown as Theory[],
};

function indexBy<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}

const peopleIndex = indexBy(content.people);
const archiveIndex = indexBy(content.archives);
const evidenceIndex = indexBy(content.evidence);
const experimentIndex = indexBy(content.experiments);
const theoryIndex = indexBy(content.theories);

export const personById = (id: string): Person | undefined => peopleIndex.get(id);
export const archiveById = (id: string): ArchiveDoc | undefined => archiveIndex.get(id);
export const evidenceById = (id: string): Evidence | undefined => evidenceIndex.get(id);
export const experimentById = (id: string): Experiment | undefined => experimentIndex.get(id);
export const theoryById = (id: string): Theory | undefined => theoryIndex.get(id);

export const allEvidence = content.evidence;
export const allArchives = content.archives;

/** 某档案可提取的证据（按档案内顺序） */
export function evidenceOfArchive(archiveId: string): Evidence[] {
  const archive = archiveById(archiveId);
  if (!archive) return [];
  return archive.evidenceIds
    .map((id) => evidenceById(id))
    .filter((e): e is Evidence => e !== undefined);
}

/** 某档案的作者显示名 */
export function authorNameOf(archive: ArchiveDoc): string {
  if (archive.authorId === 'editor') return '编者';
  return personById(archive.authorId)?.name ?? '佚名';
}

export function personName(personId: string): string {
  return personById(personId)?.name ?? '佚名';
}

/** 证据来源档案的标题 */
export function sourceTitleOf(evidence: Evidence): string {
  return archiveById(evidence.archiveId)?.title ?? '未知档案';
}

/**
 * 内容一致性校验。开发模式与测试会用它在启动时发现数据错误。
 * 返回人类可读的错误列表，空数组代表通过。
 */
export function validateContent(game: GameContent = content): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();

  const checkIds = (label: string, items: { id: string }[]) => {
    for (const item of items) {
      if (!item.id) errors.push(`${label}: 存在缺少 id 的条目`);
      else if (seen.has(`${label}:${item.id}`)) errors.push(`${label}: id 重复 ${item.id}`);
      else seen.add(`${label}:${item.id}`);
    }
  };
  checkIds('person', game.people);
  checkIds('archive', game.archives);
  checkIds('evidence', game.evidence);
  checkIds('experiment', game.experiments);
  checkIds('theory', game.theories);

  const personIds = new Set(game.people.map((p) => p.id));
  const archiveIds = new Set(game.archives.map((a) => a.id));
  const evidenceIds = new Set(game.evidence.map((e) => e.id));
  const experimentIds = new Set(game.experiments.map((e) => e.id));
  const theoryIds = new Set(game.theories.map((t) => t.id));

  const requireRef = (ok: boolean, where: string, what: string) => {
    if (!ok) errors.push(`${where}: 引用了不存在的${what}`);
  };

  for (const person of game.people) {
    if (!person.name || !person.nameOriginal) errors.push(`person ${person.id}: 缺少姓名`);
  }

  for (const archive of game.archives) {
    if (archive.authorId !== 'editor') {
      requireRef(personIds.has(archive.authorId), `archive ${archive.id}`, `作者 ${archive.authorId}`);
    }
    for (const id of archive.evidenceIds) {
      requireRef(evidenceIds.has(id), `archive ${archive.id}`, `证据 ${id}`);
      const ev = game.evidence.find((e) => e.id === id);
      if (ev && ev.archiveId !== archive.id) {
        errors.push(`archive ${archive.id}: 证据 ${id} 的 archiveId 指向 ${ev.archiveId}`);
      }
    }
    for (const id of archive.personIds) {
      requireRef(personIds.has(id), `archive ${archive.id}`, `人物 ${id}`);
    }
    for (const id of archive.experimentIds) {
      requireRef(experimentIds.has(id), `archive ${archive.id}`, `实验 ${id}`);
    }
    for (const id of archive.theoryIds) {
      requireRef(theoryIds.has(id), `archive ${archive.id}`, `理论 ${id}`);
    }
  }

  for (const ev of game.evidence) {
    requireRef(archiveIds.has(ev.archiveId), `evidence ${ev.id}`, `档案 ${ev.archiveId}`);
    for (const id of ev.personIds) requireRef(personIds.has(id), `evidence ${ev.id}`, `人物 ${id}`);
    for (const id of ev.experimentIds) {
      requireRef(experimentIds.has(id), `evidence ${ev.id}`, `实验 ${id}`);
    }
    for (const id of ev.theoryIds) requireRef(theoryIds.has(id), `evidence ${ev.id}`, `理论 ${id}`);
    for (const id of ev.crossLinks ?? []) {
      requireRef(evidenceIds.has(id), `evidence ${ev.id}`, `交叉引用证据 ${id}`);
    }
    const archive = game.archives.find((a) => a.id === ev.archiveId);
    if (archive && !archive.evidenceIds.includes(ev.id)) {
      errors.push(`evidence ${ev.id}: 未被档案 ${ev.archiveId} 的 evidenceIds 收录`);
    }
  }

  for (const experiment of game.experiments) {
    for (const id of experiment.personIds) {
      requireRef(personIds.has(id), `experiment ${experiment.id}`, `人物 ${id}`);
    }
    for (const id of experiment.evidenceIds) {
      requireRef(evidenceIds.has(id), `experiment ${experiment.id}`, `证据 ${id}`);
    }
    for (const id of experiment.archiveIds) {
      requireRef(archiveIds.has(id), `experiment ${experiment.id}`, `档案 ${id}`);
    }
  }

  for (const theory of game.theories) {
    for (const id of theory.evidenceIds) {
      requireRef(evidenceIds.has(id), `theory ${theory.id}`, `证据 ${id}`);
    }
    for (const id of theory.personIds) {
      requireRef(personIds.has(id), `theory ${theory.id}`, `人物 ${id}`);
    }
  }

  for (const cluster of game.chapter.questionClusters) {
    for (const id of cluster.archiveIds) {
      requireRef(archiveIds.has(id), `cluster ${cluster.id}`, `档案 ${id}`);
    }
    for (const id of cluster.entryEvidenceIds) {
      requireRef(evidenceIds.has(id), `cluster ${cluster.id}`, `证据 ${id}`);
    }
  }

  return errors;
}

/** 开发模式启动自检；数据有错时在控制台醒目报错。 */
export function assertContentValid(): void {
  const errors = validateContent();
  if (errors.length > 0) {
    console.error(
      `[content] 内容数据校验失败（${errors.length} 处）：\n` + errors.map((e) => ` · ${e}`).join('\n'),
    );
  }
}
