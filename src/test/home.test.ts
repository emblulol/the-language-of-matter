import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  CHAPTER_PREVIEW,
  HOME_IMAGES,
  HOME_IMAGE_CREDITS,
  HOME_SECTIONS,
  SPECIMENS,
  TIMELINE_STAGES,
  type HomeImage,
} from '../data/home';
import { archiveById, evidenceById } from '../data';

const ROOT = process.cwd();
const manifestPath = path.join(ROOT, 'public', 'assets', 'archive', 'image-manifest.json');

interface ManifestAsset {
  id: string;
  filename: string;
  title: string;
  creator: string;
  source: string;
  license: string;
  licenseUrl?: string;
}

const manifest: { assets: ManifestAsset[] } = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const images = Object.values(HOME_IMAGES) as HomeImage[];

/** './assets/hero/x.webp' 或 '/assets/hero/x.webp' → public/assets/hero/x.webp（Vite base 可能是相对路径） */
function assetPath(src: string): string {
  return path.join(ROOT, 'public', src.replace(/^\.?\//, ''));
}

/** 把 Commons 文件页 URL 归一化后比较（清单里是百分号编码，数据里是可读标题） */
function normalizeSource(source: string): string {
  return decodeURIComponent(source).replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
}

describe('首页数据与素材', () => {
  it('每张引用的图片在 public/assets 中存在，且都在版权清单里', () => {
    expect(images.length).toBeGreaterThanOrEqual(12);
    for (const image of images) {
      expect(fs.existsSync(assetPath(image.src)), `缺少图片文件：${image.src}`).toBe(true);
      const entry = manifest.assets.find((asset) => asset.id === image.id);
      expect(entry, `清单缺少 ${image.id}`).toBeTruthy();
      expect(entry?.license).toBe(image.license);
      expect(normalizeSource(entry!.source)).toContain(normalizeSource(image.source));
      // 需要署名的许可必须带许可链接与作者
      if (image.license.startsWith('CC BY')) {
        expect(image.licenseUrl).toBeTruthy();
        expect(image.creator.length).toBeGreaterThan(0);
      }
    }
  });

  it('版权清单自身完整：13 张素材、字段齐全', () => {
    expect(manifest.assets).toHaveLength(13);
    for (const asset of manifest.assets) {
      expect(asset.filename).toMatch(/^[a-z-]+\/.+\.webp$/);
      expect(asset.title.length).toBeGreaterThan(0);
      expect(asset.creator.length).toBeGreaterThan(0);
      expect(asset.source).toContain('commons.wikimedia.org');
      expect(asset.license).toMatch(/Public domain|CC BY/);
      expect(fs.existsSync(path.join(ROOT, 'public', 'assets', asset.filename))).toBe(true);
    }
  });

  it('四个未知物质样本引用真实档案与证据，且不提前泄露现代结论', () => {
    expect(SPECIMENS).toHaveLength(4);
    for (const specimen of SPECIMENS) {
      expect(specimen.archiveIds.length).toBeGreaterThan(0);
      for (const archiveId of specimen.archiveIds) {
        expect(archiveById(archiveId), `档案不存在：${archiveId}`).toBeTruthy();
      }
      expect(specimen.evidenceIds.length).toBeGreaterThanOrEqual(2);
      for (const evidenceId of specimen.evidenceIds) {
        const evidence = evidenceById(evidenceId);
        expect(evidence, `证据不存在：${evidenceId}`).toBeTruthy();
        expect(specimen.archiveIds).toContain(evidence!.archiveId);
      }
      // 首页只呈现当时可观察的事实；现代答案留给游戏内部
      const text = `${specimen.observation}${specimen.notes.join('')}`;
      expect(text).not.toMatch(/氧气|二氧化碳|CO2|质量守恒/);
    }
  });

  it('历史旅程六个阶段完整，只有 18 世纪关联已开放章节', () => {
    expect(TIMELINE_STAGES).toHaveLength(6);
    const ids = TIMELINE_STAGES.map((stage) => stage.id);
    expect(ids).toEqual([
      'ancient',
      'medieval',
      'seventeenth',
      'eighteenth',
      'nineteenth',
      'twentieth',
    ]);
    const withChapter = TIMELINE_STAGES.filter((stage) => stage.chapterId);
    expect(withChapter).toHaveLength(1);
    expect(withChapter[0].id).toBe('eighteenth');
    for (const stage of TIMELINE_STAGES) {
      expect(stage.people.length).toBeGreaterThan(0);
      expect(fs.existsSync(assetPath(stage.image.src))).toBe(true);
    }
  });

  it('页面区域与锚点、章节入口文案完整', () => {
    expect(HOME_SECTIONS.map((section) => section.id)).toEqual([
      'hero',
      'unknown',
      'timeline',
      'investigation',
      'about',
    ]);
    expect(CHAPTER_PREVIEW.lines.length).toBe(4);
    expect(CHAPTER_PREVIEW.englishTitle).toBe('THE MISSING AIR');
    expect(HOME_IMAGE_CREDITS.length).toBe(images.length);
  });
});
