/**
 * 首页「未知的物质」样本区与详情面板测试。
 *
 * 覆盖任务契约：
 * - 渲染 4 张样本卡（编号 / 名称 / 观察 / 问题 / 懒加载图片）
 * - 点击卡片打开面板，证据条目来自 content 数据（evidenceById）
 * - 「在调查中打开这份记录」以样本 archiveIds[0] 调用 onOpenArchive
 * - ESC / ✕ / 遮罩三种关闭方式
 * - markSpecimenSeen 写入 store（不影响调查进度），卡片出现「已查阅」
 * - 面板不出现现代化学结论
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SpecimensSection } from './SpecimensSection';
import { useGameStore } from '../../store/gameStore';
import { SPECIMENS } from '../../data/home';
import { evidenceById } from '../../data';

const first = SPECIMENS[0];
const second = SPECIMENS[1];

function resetState() {
  localStorage.clear();
  useGameStore.getState().resetGame();
}

/** 面板通过 portal 挂在 body 上，遮罩是面板的父元素 */
function overlayOf(panel: HTMLElement): HTMLElement {
  const overlay = panel.parentElement;
  if (!overlay) throw new Error('面板缺少遮罩容器');
  return overlay;
}

beforeEach(resetState);

describe('首页未知物质样本区 SpecimensSection', () => {
  it('渲染 4 张样本卡：区域标题、编号、名称、观察与问题', () => {
    render(<SpecimensSection onOpenArchive={vi.fn()} />);

    expect(screen.getByTestId('specimens-section')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '未知的物质' })).toBeInTheDocument();

    const cards = screen.getAllByRole('button', { name: /观察面板/ });
    expect(cards).toHaveLength(SPECIMENS.length);

    for (const specimen of SPECIMENS) {
      const card = screen.getByTestId(`specimen-card-${specimen.id}`);
      expect(card).toHaveTextContent(specimen.code);
      expect(card).toHaveTextContent(specimen.name);
      expect(card).toHaveTextContent(specimen.englishName);
      expect(card).toHaveTextContent(specimen.observation);
      expect(card).toHaveTextContent(specimen.question);
      // 图片只用 data 里的 src/alt，并懒加载
      const image = card.querySelector('img');
      expect(image).not.toBeNull();
      expect(image).toHaveAttribute('src', specimen.image.src);
      expect(image).toHaveAttribute('alt', specimen.image.alt);
      expect(image).toHaveAttribute('loading', 'lazy');
    }

    // 面板默认关闭
    expect(screen.queryByTestId('specimen-panel')).not.toBeInTheDocument();
  });

  it('点击卡片打开面板，并展示来自 content 数据的证据条目', async () => {
    const user = userEvent.setup();
    render(<SpecimensSection onOpenArchive={vi.fn()} />);

    await user.click(screen.getByTestId(`specimen-card-${first.id}`));

    const panel = screen.getByTestId('specimen-panel');
    expect(panel).toHaveAttribute('role', 'dialog');
    expect(panel).toHaveAttribute('aria-modal', 'true');
    expect(panel).toHaveTextContent(first.name);
    expect(panel).toHaveTextContent(first.observation);
    expect(panel).toHaveTextContent(first.question);

    for (const evidenceId of first.evidenceIds) {
      const evidence = evidenceById(evidenceId);
      expect(evidence, `证据 ${evidenceId} 应存在于 content 数据`).toBeDefined();
      const item = within(panel).getByTestId(`specimen-evidence-${evidenceId}`);
      expect(item).toHaveTextContent(evidence!.label);
      expect(item).toHaveTextContent(evidence!.statement);
      expect(item).toHaveTextContent(evidence!.quote);
      expect(item).toHaveTextContent('来源档案');
    }
    expect(within(panel).getAllByTestId(/^specimen-evidence-ev-/)).toHaveLength(
      first.evidenceIds.length,
    );
  });

  it('「在调查中打开这份记录」以样本 archiveIds[0] 调用 onOpenArchive', async () => {
    const user = userEvent.setup();
    const onOpenArchive = vi.fn();
    render(<SpecimensSection onOpenArchive={onOpenArchive} />);

    await user.click(screen.getByTestId(`specimen-card-${second.id}`));
    await user.click(screen.getByTestId('specimen-open-archive'));

    expect(onOpenArchive).toHaveBeenCalledTimes(1);
    expect(onOpenArchive).toHaveBeenCalledWith(second.archiveIds[0]);
  });

  it('按 ESC 关闭面板，并把焦点还给触发它的卡片', async () => {
    const user = userEvent.setup();
    render(<SpecimensSection onOpenArchive={vi.fn()} />);

    const card = screen.getByTestId(`specimen-card-${first.id}`);
    await user.click(card);
    expect(screen.getByTestId('specimen-panel')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(screen.queryByTestId('specimen-panel')).not.toBeInTheDocument();
    expect(card).toHaveFocus();
  });

  it('✕ 与遮罩点击都能关闭面板', async () => {
    const user = userEvent.setup();
    render(<SpecimensSection onOpenArchive={vi.fn()} />);

    await user.click(screen.getByTestId(`specimen-card-${first.id}`));
    await user.click(screen.getByTestId('specimen-panel-close'));
    expect(screen.queryByTestId('specimen-panel')).not.toBeInTheDocument();

    await user.click(screen.getByTestId(`specimen-card-${second.id}`));
    const panel = screen.getByTestId('specimen-panel');
    await user.click(overlayOf(panel));
    expect(screen.queryByTestId('specimen-panel')).not.toBeInTheDocument();
  });

  it('点击卡片写入 seenSpecimens、显示「已查阅」，且不影响调查进度', async () => {
    const user = userEvent.setup();
    render(<SpecimensSection onOpenArchive={vi.fn()} />);

    const card = screen.getByTestId(`specimen-card-${first.id}`);
    expect(card).not.toHaveTextContent('已查阅');

    await user.click(card);
    await user.click(screen.getByTestId('specimen-panel-close'));

    const state = useGameStore.getState();
    expect(state.seenSpecimens).toContain(first.id);
    expect(screen.getByTestId(`specimen-card-${first.id}`)).toHaveTextContent('已查阅');
    // 首页浏览状态不写调查进度
    expect(state.readArchiveIds).toEqual([]);
    expect(state.extractedEvidenceIds).toEqual([]);
    expect(state.items).toEqual({});
  });

  it('卡片支持键盘 Enter 打开面板', async () => {
    const user = userEvent.setup();
    render(<SpecimensSection onOpenArchive={vi.fn()} />);

    const card = screen.getByTestId(`specimen-card-${first.id}`);
    card.focus();
    await user.keyboard('{Enter}');

    expect(screen.getByTestId('specimen-panel')).toBeInTheDocument();
  });

  it('面板只呈现当年可观察的事实，不出现现代化学结论', async () => {
    const user = userEvent.setup();
    render(<SpecimensSection onOpenArchive={vi.fn()} />);

    const forbidden = /氧气|二氧化碳|质量守恒/;

    for (const specimen of SPECIMENS) {
      await user.click(screen.getByTestId(`specimen-card-${specimen.id}`));
      const panel = screen.getByTestId('specimen-panel');
      expect(panel.textContent ?? '').not.toMatch(forbidden);
      await user.keyboard('{Escape}');
    }
  });
});
