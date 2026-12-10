/**
 * 档案室组件测试。
 *
 * 覆盖任务要求的核心交互与 data-testid 契约：
 * - 打开档案写入 readArchiveIds
 * - 提取证据写入 extractedEvidenceIds
 * - 钉到调查墙写入 items，并切换按钮状态
 * - 问题簇与检索跳转（列表/阅读区数据驱动，不硬编码任何档案 id）
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ArchiveRoom } from './ArchiveRoom';
import { useGameStore } from '../../store/gameStore';
import { content, evidenceOfArchive } from '../../data';

type User = ReturnType<typeof userEvent.setup>;

const firstArchive = content.archives[0];
/** 取第一份带有证据的档案，避免内容数据调整顺序后测试失效 */
const evidenceArchive =
  content.archives.find((archive) => evidenceOfArchive(archive.id).length > 0) ?? firstArchive;

function resetGame() {
  localStorage.clear();
  useGameStore.getState().resetGame();
}

async function openArchive(user: User, archiveId: string) {
  const item = screen.getByTestId(`archive-item-${archiveId}`);
  if (item.getAttribute('aria-selected') !== 'true') {
    await user.click(item);
  }
}

beforeEach(resetGame);

describe('档案室 ArchiveRoom', () => {
  it('渲染三栏，默认选中第一份未读档案并标记为已读', () => {
    render(<ArchiveRoom />);

    expect(screen.getByTestId('archive-room')).toBeInTheDocument();
    expect(screen.getByTestId('archive-list')).toBeInTheDocument();
    expect(screen.getByTestId('archive-reader')).toBeInTheDocument();
    expect(screen.getByTestId('archive-search')).toBeInTheDocument();
    expect(screen.getByTestId('extracted-count')).toBeInTheDocument();

    // 默认选中第一份未读档案，并立即写入已读
    expect(screen.getByTestId('archive-title')).toHaveTextContent(firstArchive.title);
    expect(useGameStore.getState().readArchiveIds).toContain(firstArchive.id);
    expect(screen.getByTestId(`archive-item-${firstArchive.id}`)).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('选中另一份档案会标记已读并切换阅读内容', async () => {
    const user = userEvent.setup();
    render(<ArchiveRoom />);

    const target = content.archives[1];
    await openArchive(user, target.id);

    const state = useGameStore.getState();
    expect(state.readArchiveIds).toContain(target.id);
    expect(screen.getByTestId('archive-title')).toHaveTextContent(target.title);
    expect(screen.getByTestId(`archive-item-${target.id}`)).toHaveAttribute('aria-selected', 'true');
  });

  it('提取证据会写入 extractedEvidenceIds，按钮随后变为「钉到调查墙」', async () => {
    const user = userEvent.setup();
    render(<ArchiveRoom />);
    await openArchive(user, evidenceArchive.id);

    const evidence = evidenceOfArchive(evidenceArchive.id)[0];
    const total = evidenceOfArchive(evidenceArchive.id).length;

    await user.click(screen.getByTestId(`extract-${evidence.id}`));

    expect(useGameStore.getState().extractedEvidenceIds).toContain(evidence.id);
    expect(screen.getByTestId('extracted-count')).toHaveTextContent(`已提取 1 / ${total}`);
    expect(screen.getByTestId(`pin-${evidence.id}`)).toHaveTextContent('钉到调查墙');
  });

  it('钉到调查墙会新增 items，并显示「已在调查墙上」', async () => {
    const user = userEvent.setup();
    render(<ArchiveRoom />);
    await openArchive(user, evidenceArchive.id);

    const evidence = evidenceOfArchive(evidenceArchive.id)[0];
    await user.click(screen.getByTestId(`extract-${evidence.id}`));
    await user.click(screen.getByTestId(`pin-${evidence.id}`));

    const state = useGameStore.getState();
    expect(state.items[evidence.id]).toBeDefined();
    expect(state.items[evidence.id].kind).toBe('evidence');
    // 已上墙：按钮保留 pin-{id} 契约并被禁用
    const pinned = screen.getByTestId(`pin-${evidence.id}`);
    expect(pinned).toBeDisabled();
    expect(pinned).toHaveTextContent('已在调查墙上');
  });

  it('点击问题簇会把列表过滤到该簇相关档案', async () => {
    const user = userEvent.setup();
    render(<ArchiveRoom />);

    const cluster = content.chapter.questionClusters[0];
    await user.click(screen.getByTestId(`cluster-${cluster.id}`));

    const list = screen.getByTestId('archive-list');
    expect(within(list).getAllByRole('option')).toHaveLength(cluster.archiveIds.length);
    for (const archiveId of cluster.archiveIds) {
      expect(screen.getByTestId(`archive-item-${archiveId}`)).toBeInTheDocument();
    }
  });

  it('检索结果点击档案可跳转阅读区', async () => {
    const user = userEvent.setup();
    render(<ArchiveRoom />);

    const target = content.archives[content.archives.length - 1];
    const query = target.title.slice(0, 6);
    await user.type(screen.getByTestId('archive-search'), query);

    await user.click(screen.getByTestId(`search-hit-archive-${target.id}`));
    expect(screen.getByTestId('archive-title')).toHaveTextContent(target.title);
  });

  it('窄屏抽屉关闭时右栏 inert，展开后恢复可交互', async () => {
    const user = userEvent.setup();
    const originalMatchMedia = window.matchMedia;
    const narrowMedia = {
      matches: true,
      media: '(max-width: 1180px)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    };
    window.matchMedia = (() => narrowMedia) as unknown as typeof window.matchMedia;

    try {
      render(<ArchiveRoom />);
      const rail = document.querySelector('.archive-rail');
      expect(rail).not.toBeNull();

      // 抽屉未展开：面板仍在 DOM，但必须被 inert / aria-hidden 移出焦点顺序
      await waitFor(() => expect(rail).toHaveAttribute('inert'));
      expect(rail).toHaveAttribute('aria-hidden', 'true');

      // 展开后恢复可交互
      await user.click(screen.getByRole('button', { name: '证据面板' }));
      await waitFor(() => expect(rail).not.toHaveAttribute('inert'));
      expect(rail).not.toHaveAttribute('aria-hidden');
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
