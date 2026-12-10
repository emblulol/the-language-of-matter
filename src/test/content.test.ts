import { describe, expect, it } from 'vitest';
import { content, validateContent } from '../data';
import { EVIDENCE_KIND_ORDER } from '../lib/labels';

describe('内容数据', () => {
  it('通过内部一致性校验', () => {
    expect(validateContent()).toEqual([]);
  });

  it('覆盖第一章要求的五位调查问题簇', () => {
    expect(content.chapter.questionClusters).toHaveLength(5);
    const ids = content.chapter.questionClusters.map((c) => c.id);
    expect(ids).toEqual(['q1-discovery', 'q2-properties', 'q3-combustion', 'q4-mass', 'q5-revolution']);
  });

  it('包含三位主要研究者的档案', () => {
    for (const personId of ['scheele', 'priestley', 'lavoisier']) {
      const archives = content.archives.filter((a) => a.authorId === personId);
      expect(archives.length, `${personId} 应有档案`).toBeGreaterThan(0);
    }
  });

  it('证据覆盖六种认识活动', () => {
    const kinds = new Set(content.evidence.map((e) => e.kind));
    for (const kind of EVIDENCE_KIND_ORDER) {
      expect(kinds.has(kind), `缺少 ${kind} 类证据`).toBe(true);
    }
  });

  it('每份档案至少有可提取证据，且证据类型标注完整', () => {
    for (const archive of content.archives) {
      expect(archive.evidenceIds.length, `${archive.id} 没有可提取证据`).toBeGreaterThan(0);
      expect(archive.source.citation.length).toBeGreaterThan(0);
      expect(archive.translation.text.length).toBeGreaterThan(20);
      if (archive.source.authenticity === 'editorial') {
        expect(archive.authorId).toBe('editor');
      }
    }
  });

  it('章节提到的每个档案入口都存在', () => {
    for (const cluster of content.chapter.questionClusters) {
      expect(cluster.archiveIds.length).toBeGreaterThan(0);
      expect(cluster.entryEvidenceIds.length).toBeGreaterThan(0);
    }
  });
});
