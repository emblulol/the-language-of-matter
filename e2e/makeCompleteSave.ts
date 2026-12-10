import fs from 'node:fs';
import path from 'node:path';

/**
 * 生成一份「已经完成六项条件」的存档，供完成状态 e2e 与视觉截图使用。
 * 直接读取内容 JSON（不经过 Vite），构造与 zustand persist 相同的结构。
 *
 * Playwright 的 globalSetup 约定导出默认函数；这里把生成逻辑包在函数里。
 */

const ROOT = process.cwd();
const CONTENT = path.join(ROOT, 'src', 'data', 'content');
const OUT_DIR = path.join(ROOT, 'test-results');
const OUT_FILE = path.join(OUT_DIR, 'complete-save.json');

const read = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(CONTENT, file), 'utf8')) as T;

interface Evidence {
  id: string;
  kind: string;
  personIds: string[];
  theoryIds: string[];
}
interface Archive {
  id: string;
  authorId: string;
}

interface BoardItem {
  id: string;
  kind: string;
  refId?: string;
  position: { x: number; y: number };
}

interface BoardEdge {
  id: string;
  source: string;
  target: string;
  relation: string;
}

function buildSave(): void {
  const evidence = read<Evidence[]>('evidence.json');
  const archives = read<Archive[]>('archives.json');

const pick = (predicate: (e: Evidence) => boolean, label: string): Evidence => {
  const found = evidence.find(predicate);
  if (!found) throw new Error(`内容里找不到 ${label} 证据`);
  return found;
};

const prep = pick((e) => e.kind === 'preparation', 'preparation');
const ident = pick((e) => e.kind === 'identification', 'identification');
const observation = pick((e) => e.kind === 'observation', 'observation');
const theoryEvidence = pick((e) => e.kind === 'theory', 'theory');
const quantities = evidence.filter((e) => e.kind === 'quantity');
const phlogiston = evidence.filter((e) => e.theoryIds.includes('phlogiston'));
const scheeleEv = evidence.find((e) => e.personIds.includes('scheele'));
const priestleyEv = evidence.find((e) => e.personIds.includes('priestley'));
const lavoisierEv = evidence.find((e) => e.personIds.includes('lavoisier'));

if (quantities.length < 2) throw new Error('定量证据少于 2 条');
if (phlogiston.length < 2) throw new Error('燃素说证据少于 2 条');
if (!scheeleEv || !priestleyEv || !lavoisierEv) throw new Error('缺少三位主要研究者的证据');

const HYPOTHESIS_ID = 'hyp-demo-complete';
const NOTE_ID = 'note-demo-complete';
const now = new Date('2026-12-10T21:30:00+08:00').getTime();

const items: Record<string, BoardItem> = {};
let evidenceIndex = 0;
const placeEvidence = (id: string) => {
  items[id] = {
    id,
    kind: 'evidence',
    refId: id,
    position: { x: 40 + (evidenceIndex % 3) * 300, y: 40 + Math.floor(evidenceIndex / 3) * 270 },
  };
  evidenceIndex += 1;
};

for (const e of [prep, ident, quantities[0], quantities[1], phlogiston[0], phlogiston[1], theoryEvidence, observation]) {
  placeEvidence(e.id);
}

const evidenceBottom = 40 + (Math.ceil(evidenceIndex / 3) - 1) * 270 + 280;

items[HYPOTHESIS_ID] = {
  id: HYPOTHESIS_ID,
  kind: 'hypothesis',
  refId: HYPOTHESIS_ID,
  position: { x: 40, y: evidenceBottom },
};
items[NOTE_ID] = {
  id: NOTE_ID,
  kind: 'note',
  refId: NOTE_ID,
  position: { x: 40, y: evidenceBottom + 300 },
};

const edges: Record<string, BoardEdge> = {};
let edgeSeq = 0;
const addEdge = (source: string, target: string, relation: string) => {
  edgeSeq += 1;
  const id = `edge-seed-${edgeSeq}`;
  edges[id] = { id, source, target, relation };
};

addEdge(prep.id, ident.id, 'compares');
addEdge(HYPOTHESIS_ID, phlogiston[0].id, 'records');
addEdge(HYPOTHESIS_ID, phlogiston[1].id, 'refutes');
addEdge(HYPOTHESIS_ID, quantities[0].id, 'supports');
addEdge(HYPOTHESIS_ID, quantities[1].id, 'supports');
addEdge(HYPOTHESIS_ID, theoryEvidence.id, 'reports');
addEdge(HYPOTHESIS_ID, observation.id, 'supports');
addEdge(HYPOTHESIS_ID, prep.id, 'derives');

const extracted = [scheeleEv.id, priestleyEv.id, lavoisierEv.id, prep.id, ident.id, observation.id, theoryEvidence.id, quantities[0].id, quantities[1].id];

const state = {
  readArchiveIds: archives.map((a) => a.id),
  extractedEvidenceIds: Array.from(new Set(extracted)),
  items,
  edges,
  hypotheses: {
    [HYPOTHESIS_ID]: {
      id: HYPOTHESIS_ID,
      title: '燃烧是物质与空气中某种成分的结合',
      statement:
        '煅烧不是金属失去燃素，而是金属与空气中的某种成分结合。密闭容器总质量不变、煅灰比原金属更重、减少的空气质量约等于增重的部分——这三件事指向同一个解释。',
      createdAt: now - 3600_000,
      updatedAt: now - 600_000,
      status: 'active',
      revisions: [
        {
          at: now - 1800_000,
          from: '燃烧是物质放出燃素。',
          to: '燃烧是物质与空气中的某种成分结合；煅烧同理。',
          reason: '密闭容器称量：增重必须来自被吸收的空气，燃素逸出无法解释。',
        },
      ],
    },
  },
  notes: {
    [NOTE_ID]: {
      id: NOTE_ID,
      kind: 'note',
      text: '如果空气是混合物，那么「脱燃素空气」其实只是其中一种成分——但当时怎么会想到把空气拆开？',
      createdAt: now - 1200_000,
      resolved: false,
    },
  },
  log: [
    {
      id: 'log-1',
      kind: 'hypothesis',
      text: '提出假设「燃烧是物质与空气中某种成分的结合」',
      createdAt: now - 3600_000,
      refs: [HYPOTHESIS_ID],
    },
    {
      id: 'log-2',
      kind: 'revision',
      text: '修正假设「燃烧是物质与空气中某种成分的结合」：密闭容器称量：增重必须来自被吸收的空气，燃素逸出无法解释。',
      createdAt: now - 1800_000,
      refs: [HYPOTHESIS_ID],
    },
    {
      id: 'log-3',
      kind: 'discovery',
      text: '发现燃素说真正的困难不在「能不能解释燃烧」，而在「如何解释增重」。',
      createdAt: now - 900_000,
      refs: [quantities[0].id],
    },
  ],
  introSeen: true,
  initialImpression: '燃烧的时候，好像有什么东西从物体里跑出去了。',
  startedAt: now - 7200_000,
  updatedAt: now - 300_000,
};

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify({ state, version: 1 }, null, 2), 'utf8');
  console.log(
    `[e2e] 已生成完成状态存档：${path.relative(ROOT, OUT_FILE)}（${Object.keys(items).length} 个墙对象 / ${Object.keys(edges).length} 条关系）`,
  );
}

export default async function globalSetup(): Promise<void> {
  buildSave();
}
