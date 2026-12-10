/**
 * 线索板测试。
 *
 * 覆盖任务要求的契约：
 * - 摘录卡片渲染引文、来源、段落位置与收录时间；
 * - 类型筛选与 quote/label/档案标题搜索；
 * - 修改状态、失焦/保存备注写回 store；
 * - 钉到调查墙后的按钮状态；
 * - 预置证据「回到原文」的 onTrace 参数；
 * - 删除的二次确认；
 * - 拖拽 payload、空状态、页脚、焦点/ESC 与滚动锁定。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ClueBoard, type ClueBoardProps } from './ClueBoard';
import { CLUE_BOARD_LABELS, EXCERPT_STATUS_HINTS } from '../../lib/labels';
import { useGameStore } from '../../store/gameStore';
import { archiveById, content } from '../../data';

/** 取一份有多个译文章节的档案；内容顺序调整时不影响测试。 */
const excerptArchive =
  content.archives.find((archive) => (archive.translation.text.match(/\n\n/g) ?? []).length > 0) ??
  content.archives[0];

/** 选一条来源档案与摘录档案不同的证据，便于验证「按档案标题搜索」。 */
const evidence =
  content.evidence.find((item) => item.archiveId !== excerptArchive.id) ?? content.evidence[0];
const evidenceArchive = archiveById(evidence.archiveId) ?? excerptArchive;

function resetGame() {
  localStorage.clear();
  useGameStore.getState().resetGame();
}

function addExcerpt(options: { quote?: string; block?: number } = {}): string {
  const quote = options.quote ?? '蜡烛在封闭容器中熄灭，说明空气发生了变化。';
  return useGameStore.getState().addExcerpt({
    archiveId: excerptArchive.id,
    quote,
    anchor: { block: options.block ?? 1, start: 0, end: quote.length },
    context: '选中位置前后的上下文',
  });
}

function renderBoard(overrides: Partial<ClueBoardProps> = {}) {
  const props: ClueBoardProps = {
    open: true,
    onClose: vi.fn(),
    onTrace: vi.fn(),
    onGoToBoard: vi.fn(),
    ...overrides,
  };
  render(<ClueBoard {...props} />);
  return props;
}

beforeEach(resetGame);

describe('线索板 ClueBoard', () => {
  it('渲染摘录卡片：引文、来源、段落位置、收录时间与编号', async () => {
    const user = userEvent.setup();
    const quote = '测试引文：蜡烛在封闭容器中熄灭。';
    const id = addExcerpt({ quote, block: 1 });

    renderBoard();

    const card = screen.getByTestId(`excerpt-card-${id}`);
    expect(card).toHaveTextContent(`「${quote}」`);
    expect(card).toHaveTextContent(excerptArchive.title);
    expect(card).toHaveTextContent(excerptArchive.yearLabel);
    expect(card).toHaveTextContent('译文第 2 段');
    expect(card).toHaveTextContent('收录于');
    expect(card).toHaveTextContent('EXCERPT-01');
    expect(screen.getByTestId('clue-board-count')).toHaveTextContent('共 1 条线索');

    // 引文默认折叠（最多 6 行），点击后展开完整内容
    const quoteButton = within(card).getByRole('button', { name: /展开引文/ });
    expect(quoteButton).toHaveAttribute('aria-expanded', 'false');
    await user.click(quoteButton);
    expect(quoteButton).toHaveAttribute('aria-expanded', 'true');
    expect(quoteButton).toHaveAccessibleName(/收起引文/);
  });

  it('按类型筛选，并按 quote / label / 档案标题搜索', async () => {
    const user = userEvent.setup();
    const excerptId = addExcerpt({ quote: 'ALPHA-山猫的观察记录' });
    useGameStore.getState().extractEvidence(evidence.id);

    renderBoard();

    const evidenceCard = screen.getByTestId(`evidence-card-${evidence.id}`);
    expect(evidenceCard).toHaveTextContent(evidence.label);
    expect(evidenceCard).toHaveTextContent(evidence.statement);
    expect(evidenceCard).toHaveTextContent(`「${evidence.quote}」`);
    expect(evidenceCard).toHaveTextContent(evidenceArchive.title);

    expect(screen.getByTestId('clue-filter-all')).toHaveTextContent('2');
    expect(screen.getByTestId('clue-filter-excerpt')).toHaveTextContent('1');
    expect(screen.getByTestId('clue-filter-evidence')).toHaveTextContent('1');

    // 我的摘录：只剩玩家摘录
    await user.click(screen.getByTestId('clue-filter-excerpt'));
    expect(screen.getByTestId(`excerpt-card-${excerptId}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`evidence-card-${evidence.id}`)).toBeNull();

    // 预置证据：只剩档案预置条目
    await user.click(screen.getByTestId('clue-filter-evidence'));
    expect(screen.queryByTestId(`excerpt-card-${excerptId}`)).toBeNull();
    expect(screen.getByTestId(`evidence-card-${evidence.id}`)).toBeInTheDocument();

    await user.click(screen.getByTestId('clue-filter-all'));
    const search = screen.getByTestId('clue-board-search');

    // 按摘录引文搜索
    await user.type(search, 'ALPHA');
    expect(screen.getByTestId(`excerpt-card-${excerptId}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`evidence-card-${evidence.id}`)).toBeNull();

    // 按预置证据 label 搜索
    await user.clear(search);
    await user.type(search, evidence.label.slice(0, 6));
    expect(screen.getByTestId(`evidence-card-${evidence.id}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`excerpt-card-${excerptId}`)).toBeNull();

    // 按来源档案标题搜索
    await user.clear(search);
    await user.type(search, evidenceArchive.title.slice(0, 8));
    expect(screen.getByTestId(`evidence-card-${evidence.id}`)).toBeInTheDocument();
  });

  it('修改状态并失焦 / 点击保存时把备注写回 store', async () => {
    const user = userEvent.setup();
    const id = addExcerpt();

    renderBoard();

    const statusSelect = screen.getByTestId(`excerpt-status-${id}`);
    expect(statusSelect).toHaveValue('unverified');
    await user.selectOptions(statusSelect, 'verified');

    expect(useGameStore.getState().excerpts[id].status).toBe('verified');
    expect(screen.getByTestId('clue-board-live')).toHaveTextContent('已确认原文');
    expect(screen.getByTestId(`excerpt-card-${id}`)).toHaveTextContent(
      EXCERPT_STATUS_HINTS.verified,
    );

    // 失焦保存
    const noteBox = screen.getByTestId(`excerpt-note-${id}`);
    await user.click(noteBox);
    await user.type(noteBox, '需要核对后半句是否被改动');
    fireEvent.blur(noteBox);
    expect(useGameStore.getState().excerpts[id].note).toBe('需要核对后半句是否被改动');

    // 显式「保存备注」按钮
    fireEvent.change(noteBox, { target: { value: '第二版备注：与拉瓦锡的记录矛盾' } });
    fireEvent.click(screen.getByTestId(`save-note-${id}`));
    expect(useGameStore.getState().excerpts[id].note).toBe('第二版备注：与拉瓦锡的记录矛盾');
    expect(screen.getByTestId('clue-board-live')).toHaveTextContent('备注已保存');
  });

  it('钉到调查墙后写入 items，按钮变为「已在墙上」并禁用', async () => {
    const user = userEvent.setup();
    const excerptId = addExcerpt();
    useGameStore.getState().extractEvidence(evidence.id);

    renderBoard();

    await user.click(screen.getByTestId(`pin-excerpt-${excerptId}`));
    expect(useGameStore.getState().items[excerptId]).toBeDefined();
    const excerptPin = screen.getByTestId(`pin-excerpt-${excerptId}`);
    expect(excerptPin).toBeDisabled();
    expect(excerptPin).toHaveTextContent('已在墙上');

    await user.click(screen.getByTestId(`pin-evidence-${evidence.id}`));
    expect(useGameStore.getState().items[evidence.id]).toBeDefined();
    const evidencePin = screen.getByTestId(`pin-evidence-${evidence.id}`);
    expect(evidencePin).toBeDisabled();
    expect(evidencePin).toHaveTextContent('已在墙上');
  });

  it('「回到原文」把档案 id、引文与段落传给 onTrace', async () => {
    const user = userEvent.setup();
    const block = 2;
    const quote = '被摘录的一句话';
    const excerptId = addExcerpt({ quote, block });
    useGameStore.getState().extractEvidence(evidence.id);

    const props = renderBoard();

    await user.click(screen.getByTestId(`trace-excerpt-${excerptId}`));
    expect(props.onTrace).toHaveBeenCalledWith(excerptArchive.id, quote, block);

    await user.click(screen.getByTestId(`trace-evidence-${evidence.id}`));
    expect(props.onTrace).toHaveBeenCalledWith(evidence.archiveId, evidence.quote);
  });

  it('删除摘录需要二次确认，取消时不删除', async () => {
    const user = userEvent.setup();
    const id = addExcerpt();

    renderBoard();

    await user.click(screen.getByTestId(`delete-excerpt-${id}`));
    expect(useGameStore.getState().excerpts[id]).toBeDefined();
    expect(screen.getByTestId(`confirm-delete-${id}`)).toBeInTheDocument();

    await user.click(screen.getByTestId(`cancel-delete-${id}`));
    expect(useGameStore.getState().excerpts[id]).toBeDefined();
    expect(screen.queryByTestId(`confirm-delete-${id}`)).toBeNull();

    await user.click(screen.getByTestId(`delete-excerpt-${id}`));
    await user.click(screen.getByTestId(`confirm-delete-${id}`));

    expect(useGameStore.getState().excerpts[id]).toBeUndefined();
    expect(screen.queryByTestId(`excerpt-card-${id}`)).toBeNull();
    expect(screen.getByTestId('clue-board-live')).toHaveTextContent('摘录已删除');
  });

  it('拖拽时写入 application/x-clue 与 text/plain', () => {
    const excerptId = addExcerpt({ quote: '可拖动的引文' });
    useGameStore.getState().extractEvidence(evidence.id);

    renderBoard();

    const excerptSetData = vi.fn();
    fireEvent.dragStart(screen.getByTestId(`excerpt-card-${excerptId}`), {
      dataTransfer: { setData: excerptSetData },
    });
    const excerptCalls = excerptSetData.mock.calls as [string, string][];
    const excerptPayload = excerptCalls.find(([type]) => type === 'application/x-clue');
    expect(excerptPayload).toBeDefined();
    expect(JSON.parse(excerptPayload![1])).toEqual({ type: 'excerpt', id: excerptId });
    expect(excerptSetData).toHaveBeenCalledWith('text/plain', '可拖动的引文');

    const evidenceSetData = vi.fn();
    fireEvent.dragStart(screen.getByTestId(`evidence-card-${evidence.id}`), {
      dataTransfer: { setData: evidenceSetData },
    });
    const evidenceCalls = evidenceSetData.mock.calls as [string, string][];
    const evidencePayload = evidenceCalls.find(([type]) => type === 'application/x-clue');
    expect(evidencePayload).toBeDefined();
    expect(JSON.parse(evidencePayload![1])).toEqual({ type: 'evidence', id: evidence.id });
    expect(evidenceSetData).toHaveBeenCalledWith('text/plain', evidence.quote);
  });

  it('空状态使用统一文案，页脚按钮前往调查墙，ESC 关闭并锁定滚动', async () => {
    const user = userEvent.setup();
    const { onClose, onGoToBoard } = renderBoard();

    const empty = screen.getByTestId('clue-board-empty');
    expect(empty).toHaveTextContent(CLUE_BOARD_LABELS.empty);
    expect(empty).toHaveTextContent('右键拖动');
    expect(empty).toHaveTextContent('「摘录所选」');

    expect(document.body.style.overflow).toBe('hidden');
    const closeButton = screen.getByTestId('clue-board-close');
    await waitFor(() => expect(closeButton).toHaveFocus());

    await user.click(screen.getByTestId('clue-board-go-board'));
    expect(onGoToBoard).toHaveBeenCalledTimes(1);

    // 半透明遮罩点击也能关闭
    await user.click(screen.getByTestId('clue-board-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('Tab 在抽屉内循环，卸载后恢复 body 滚动', async () => {
    const user = userEvent.setup();
    const props: ClueBoardProps = {
      open: true,
      onClose: vi.fn(),
      onTrace: vi.fn(),
      onGoToBoard: vi.fn(),
    };
    const { unmount } = render(<ClueBoard {...props} />);

    const closeButton = screen.getByTestId('clue-board-close');
    const goBoard = screen.getByTestId('clue-board-go-board');

    await waitFor(() => expect(closeButton).toHaveFocus());

    // 第一个可聚焦元素 Shift+Tab → 最后一个
    await user.tab({ shift: true });
    expect(goBoard).toHaveFocus();

    // 最后一个 Tab → 第一个
    await user.tab();
    expect(closeButton).toHaveFocus();

    expect(props.onClose).not.toHaveBeenCalled();

    // 卸载时恢复 body 滚动锁定
    unmount();
    expect(document.body.style.overflow).not.toBe('hidden');
  });
});
