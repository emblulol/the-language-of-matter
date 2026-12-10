import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import FeaturedInvestigation, { type HomeProgress } from './FeaturedInvestigation';
import { CHAPTER_PREVIEW } from '../../data/home';
import { content } from '../../data';

const noProgress: HomeProgress = {
  hasProgress: false,
  readCount: 0,
  extractedCount: 0,
  hypothesisCount: 0,
  boardCount: 0,
};

const withProgress: HomeProgress = {
  hasProgress: true,
  readCount: 3,
  extractedCount: 5,
  hypothesisCount: 2,
  boardCount: 4,
};

function renderSection(progress: HomeProgress = noProgress) {
  const onBegin = vi.fn();
  const view = render(<FeaturedInvestigation onBegin={onBegin} progress={progress} />);
  return { onBegin, ...view };
}

describe('第一章入口（Featured Investigation）', () => {
  it('渲染 #investigation 区域、章节标题与四行引言', () => {
    renderSection();

    const section = screen.getByTestId('investigation-section');
    expect(section).toHaveAttribute('id', 'investigation');
    expect(section).toHaveClass('home-section');

    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toHaveTextContent(CHAPTER_PREVIEW.englishTitle);
    expect(heading).toHaveTextContent(CHAPTER_PREVIEW.title);

    // 引言逐行来自 CHAPTER_PREVIEW.lines，而不是写死在组件里
    expect(CHAPTER_PREVIEW.lines).toHaveLength(4);
    for (const line of CHAPTER_PREVIEW.lines) {
      expect(screen.getByText(line)).toBeInTheDocument();
    }
  });

  it('无存档时按钮为 BEGIN INVESTIGATION，并展示本章规模（数字来自内容数据）', () => {
    renderSection(noProgress);

    const button = screen.getByTestId('begin-investigation');
    expect(button).toHaveTextContent('BEGIN INVESTIGATION');
    expect(button).not.toBeDisabled();

    const progress = screen.getByTestId('chapter-progress');
    // 没有存档时不应该出现「已有调查记录」
    expect(progress).not.toHaveTextContent('已有调查记录');
    expect(progress).toHaveTextContent(
      `本章共 ${content.archives.length} 份档案 · ${content.evidence.length} 条证据`,
    );
  });

  it('有存档时按钮为 CONTINUE INVESTIGATION，并显示已有的调查记录', () => {
    renderSection(withProgress);

    const button = screen.getByTestId('begin-investigation');
    expect(button).toHaveTextContent('CONTINUE INVESTIGATION');

    const progress = screen.getByTestId('chapter-progress');
    expect(progress).toHaveTextContent('已有调查记录');
    expect(progress).toHaveTextContent('已读 3 份档案');
    expect(progress).toHaveTextContent('已提取 5 条证据');
    expect(progress).toHaveTextContent('2 个假设');
    // 只读展示存档，真实的规模数字仍来自内容数据
    expect(progress).toHaveTextContent(
      `本章共 ${content.archives.length} 份档案 · ${content.evidence.length} 条证据`,
    );
  });

  it('列出全部核心问题，只显示问句、不提前给出结论', () => {
    renderSection();

    const questions = screen.getByTestId('chapter-questions');
    const items = within(questions).getAllByRole('listitem');
    expect(items).toHaveLength(5);
    expect(items).toHaveLength(content.chapter.questionClusters.length);

    for (const cluster of content.chapter.questionClusters) {
      expect(within(questions).getByText(cluster.title)).toBeInTheDocument();
      // summary 是游戏内部的解释，不应出现在首页
      expect(within(questions).queryByText(cluster.summary)).not.toBeInTheDocument();
      expect(screen.queryByText(cluster.summary)).not.toBeInTheDocument();
    }
  });

  it('点击入口按钮调用 onBegin，并立即进入 OPENING DOSSIER… 的禁用状态', () => {
    const { onBegin } = renderSection(noProgress);

    const button = screen.getByTestId('begin-investigation');
    fireEvent.click(button);

    expect(onBegin).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent('OPENING DOSSIER…');
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('主视觉只引用 CHAPTER_PREVIEW.image，并带题注与懒加载属性', () => {
    renderSection();

    const image = screen.getByRole('img');
    expect(image).toHaveAttribute('src', CHAPTER_PREVIEW.image.src);
    expect(image).toHaveAttribute('alt', CHAPTER_PREVIEW.image.alt);
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveAttribute('decoding', 'async');

    const caption = document.querySelector('.chapter__caption');
    expect(caption).not.toBeNull();
    expect(caption).toHaveTextContent(CHAPTER_PREVIEW.image.title);
    expect(caption).toHaveTextContent(CHAPTER_PREVIEW.image.creator);
    expect(caption).toHaveTextContent(CHAPTER_PREVIEW.image.license);
  });
});
