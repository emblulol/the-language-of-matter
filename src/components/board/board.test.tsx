/**
 * 调查墙的渲染与交互测试（jsdom）。
 * 画布由 store 派生，所以可以直接用 store 的 action 布置场景，再断言 DOM。
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExcerptStatus } from '../../types';
import InvestigationBoard from './InvestigationBoard';
import { RelationPicker } from './RelationPicker';
import { CLUE_DRAG_MIME } from './boardModel';
import { nodeTypes } from './nodes';
import { RELATIONS } from '../../lib/labels';
import { useGameStore } from '../../store/gameStore';

beforeEach(() => {
  useGameStore.getState().resetGame();
});

function renderBoard() {
  return render(<InvestigationBoard />);
}

const ARCHIVE_ID = 'priestley-1775';
const EXCERPT_QUOTE = '蜡烛在脱燃素空气中燃烧得异常明亮。';

/** 在 store 里造一条玩家摘录（模拟文献阅读端的摘录结果）。 */
function seedExcerpt(
  quote = EXCERPT_QUOTE,
  overrides: { note?: string; status?: ExcerptStatus } = {},
): string {
  const id = useGameStore.getState().addExcerpt({
    archiveId: ARCHIVE_ID,
    quote,
    anchor: { block: 0, start: 40, end: 58 },
    context: '同一段里还提到木炭在脱燃素空气中迸出火星。',
  });
  if (overrides.note !== undefined || overrides.status !== undefined) {
    useGameStore.getState().updateExcerpt(id, {
      ...(overrides.note !== undefined ? { note: overrides.note } : {}),
      ...(overrides.status !== undefined ? { status: overrides.status } : {}),
    });
  }
  return id;
}

/** jsdom 没有可构造的 DataTransfer：用最小对象模拟线索板的拖拽载荷。 */
function makeClueDataTransfer(payload: { type: string; id: string } | string) {
  const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const values: Record<string, string> = { [CLUE_DRAG_MIME]: raw };
  return {
    types: [CLUE_DRAG_MIME],
    dropEffect: 'none',
    getData: (type: string) => values[type] ?? '',
    setData: (type: string, value: string) => {
      values[type] = value;
    },
  };
}

describe('InvestigationBoard 渲染', () => {
  it('空墙时显示工具栏、空状态、检视面板与假设面板', () => {
    renderBoard();

    expect(screen.getByTestId('board-root')).toBeInTheDocument();
    expect(screen.getByTestId('board-toolbar')).toBeInTheDocument();
    expect(screen.getByTestId('board-empty')).toBeInTheDocument();
    expect(screen.getByTestId('inspector')).toBeInTheDocument();
    expect(screen.getByTestId('hypothesis-panel')).toBeInTheDocument();
    expect(screen.getByTestId('add-hypothesis-button')).toBeInTheDocument();
    expect(screen.getByTestId('board-empty')).toHaveTextContent('档案室');
    // 空墙时不渲染 MiniMap，避免出现一个空白方块
    expect(screen.queryByTestId('rf__minimap')).not.toBeInTheDocument();
  });

  it('新建假设：填写标题与内容后出现在假设面板和画布节点上', () => {
    renderBoard();

    fireEvent.click(screen.getByTestId('add-hypothesis-button'));

    fireEvent.change(screen.getByLabelText('假设标题'), {
      target: { value: '煅烧是金属与空气成分结合' },
    });
    fireEvent.change(screen.getByLabelText('假设内容'), {
      target: { value: '金属煅烧后增重，说明它吸收了空气中的某种成分。' },
    });
    fireEvent.click(screen.getByRole('button', { name: '建立假设' }));

    const hypotheses = useGameStore.getState().hypotheses;
    const ids = Object.keys(hypotheses);
    expect(ids).toHaveLength(1);
    const [hypothesisId] = ids;
    expect(hypotheses[hypothesisId].title).toBe('煅烧是金属与空气成分结合');

    const panel = screen.getByTestId('hypothesis-panel');
    expect(within(panel).getByTestId(`hypothesis-item-${hypothesisId}`)).toHaveTextContent(
      '煅烧是金属与空气成分结合',
    );
    expect(screen.getByTestId(`hypothesis-node-${hypothesisId}`)).toBeInTheDocument();
  });

  it('点击证据卡片会打开检视详情，Delete 键删除选中节点', () => {
    useGameStore.getState().pinEvidence('ev-lavoisier-closed-mass');
    renderBoard();

    // 有节点时才出现 MiniMap
    expect(screen.getByTestId('rf__minimap')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('evidence-node-ev-lavoisier-closed-mass'));

    const inspector = screen.getByTestId('inspector');
    expect(inspector).toHaveTextContent('密闭容器总质量不变');

    fireEvent.keyDown(window, { key: 'Delete' });

    expect(useGameStore.getState().items['ev-lavoisier-closed-mass']).toBeUndefined();
  });

  it('在输入框里按 Delete 不会误删画布上的选中节点', () => {
    useGameStore.getState().pinEvidence('ev-priestley-candle-bright');
    renderBoard();

    fireEvent.click(screen.getByTestId('evidence-node-ev-priestley-candle-bright'));

    fireEvent.click(screen.getByTestId('add-note-button'));
    const textarea = screen.getByLabelText('笔记内容');
    fireEvent.change(textarea, { target: { value: '如果空气参与了反应……' } });
    fireEvent.keyDown(textarea, { key: 'Delete' });

    expect(useGameStore.getState().items['ev-priestley-candle-bright']).toBeDefined();
  });
});

describe('RelationPicker', () => {
  it('列出八种关系，点击回调对应关系类型，ESC 取消', () => {
    const onPick = vi.fn();
    const onCancel = vi.fn();
    const onSwap = vi.fn();

    render(
      <RelationPicker
        sourceLabel="证据 A"
        targetLabel="假设 B"
        onPick={onPick}
        onCancel={onCancel}
        onSwap={onSwap}
      />,
    );

    expect(screen.getByTestId('relation-picker')).toBeInTheDocument();
    for (const relation of RELATIONS) {
      expect(screen.getByTestId(`relation-option-${relation.kind}`)).toBeInTheDocument();
    }

    fireEvent.click(screen.getByTestId('relation-option-refutes'));
    expect(onPick).toHaveBeenCalledWith('refutes');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalled();
  });
});

describe('摘录卡片（调查墙）', () => {
  it('渲染摘录节点：引文、来源档案、段落位置、状态与玩家备注', () => {
    const id = seedExcerpt(EXCERPT_QUOTE, {
      note: '要与普利斯特里写给拉瓦锡的信对读',
      status: 'contradicted',
    });
    useGameStore.getState().pinExcerpt(id, { x: 40, y: 40 });
    renderBoard();

    const node = screen.getByTestId(`excerpt-node-${id}`);
    expect(node).toHaveTextContent('摘录');
    expect(node).toHaveTextContent(EXCERPT_QUOTE);
    // 来源档案标题
    expect(node).toHaveTextContent('对各类空气的实验与观察');
    // 段落位置
    expect(node).toHaveTextContent('第 1 段');
    // 状态徽章
    expect(node).toHaveTextContent('与其他证据矛盾');
    // 玩家备注
    expect(node).toHaveTextContent('要与普利斯特里写给拉瓦锡的信对读');
    // 左右两个连接点：摘录也能参与八种关系
    expect(node.querySelectorAll('.board-node__handle')).toHaveLength(2);
  });

  it('没有备注时显示「还没有备注」，展开按钮切换全文', () => {
    const id = seedExcerpt();
    useGameStore.getState().pinExcerpt(id, { x: 0, y: 0 });
    renderBoard();

    const node = screen.getByTestId(`excerpt-node-${id}`);
    expect(node).toHaveTextContent('还没有备注');
    expect(node).toHaveAttribute('data-expanded', 'false');

    // React Flow 会给画布节点加 aria-hidden，按可见文字查询比按 role 稳定。
    fireEvent.click(within(node).getByText('全文'));
    expect(node).toHaveAttribute('data-expanded', 'true');
    expect(within(node).getByText('收起')).toBeInTheDocument();
  });

  it('drop 事件按 dataTransfer 载荷把摘录放到画布落点', () => {
    const id = seedExcerpt();
    const { container } = renderBoard();
    const canvas = container.querySelector('.board-canvas') as HTMLElement;
    expect(canvas).not.toBeNull();

    const dataTransfer = makeClueDataTransfer({ type: 'excerpt', id });
    fireEvent.dragOver(canvas, { dataTransfer });
    expect(screen.getByTestId('board-root')).toHaveClass('board--drop-target');

    const dropEvent = new MouseEvent('drop', {
      bubbles: true,
      cancelable: true,
      clientX: 300,
      clientY: 200,
    });
    Object.defineProperty(dropEvent, 'dataTransfer', { value: dataTransfer });
    fireEvent(canvas, dropEvent);

    const item = useGameStore.getState().items[id];
    expect(item?.kind).toBe('excerpt');
    expect(typeof item?.position.x).toBe('number');
    expect(typeof item?.position.y).toBe('number');
    expect(useGameStore.getState().excerpts[id].pinned).toBe(true);
    expect(screen.getByTestId('board-root')).not.toHaveClass('board--drop-target');
    expect(screen.getByTestId('board-notice')).toHaveTextContent('摘录已放到调查墙');
    expect(screen.getByTestId(`excerpt-node-${id}`)).toBeInTheDocument();
  });

  it('点击「回到原文」写入 traceTarget（archiveId / 引文 / 段落）', () => {
    const id = seedExcerpt();
    useGameStore.getState().pinExcerpt(id, { x: 0, y: 0 });
    renderBoard();

    expect(useGameStore.getState().traceTarget).toBeNull();
    fireEvent.click(within(screen.getByTestId(`excerpt-node-${id}`)).getByText('回到原文'));

    const trace = useGameStore.getState().traceTarget;
    expect(trace).not.toBeNull();
    expect(trace?.archiveId).toBe(ARCHIVE_ID);
    expect(trace?.quote).toBe(EXCERPT_QUOTE);
    expect(trace?.block).toBe(0);
    expect(trace?.nonce).toBe(1);
  });

  it('Delete 键移除摘录卡片，但摘录本身仍在线索板里（pinned=false）', () => {
    const id = seedExcerpt();
    useGameStore.getState().pinExcerpt(id, { x: 0, y: 0 });
    renderBoard();

    fireEvent.click(screen.getByTestId(`excerpt-node-${id}`));
    fireEvent.keyDown(window, { key: 'Delete' });

    expect(useGameStore.getState().items[id]).toBeUndefined();
    expect(useGameStore.getState().excerpts[id]).toBeDefined();
    expect(useGameStore.getState().excerpts[id].pinned).toBe(false);
  });

  it('检视面板展示摘录全文与来源，备注可编辑（updateExcerpt）', () => {
    const id = seedExcerpt('一段需要反复回看的引文。');
    useGameStore.getState().pinExcerpt(id, { x: 0, y: 0 });
    renderBoard();

    fireEvent.click(screen.getByTestId(`excerpt-node-${id}`));

    const inspector = screen.getByTestId('inspector');
    expect(within(inspector).getByTestId('excerpt-inspector')).toBeInTheDocument();
    expect(inspector).toHaveTextContent('一段需要反复回看的引文');
    expect(inspector).toHaveTextContent('来源档案');
    expect(inspector).toHaveTextContent('对各类空气的实验与观察');
    expect(inspector).toHaveTextContent('第 1 段');

    const note = within(inspector).getByLabelText('摘录备注');
    fireEvent.change(note, { target: { value: '这与另一份记录矛盾' } });
    fireEvent.blur(note);

    expect(useGameStore.getState().excerpts[id].note).toBe('这与另一份记录矛盾');
  });
});

describe('节点类型映射', () => {
  it('nodeTypes 覆盖包括 excerpt 在内的五种墙上对象', () => {
    expect(nodeTypes.excerpt).toBeDefined();
    expect(Object.keys(nodeTypes)).toEqual(
      expect.arrayContaining(['evidence', 'hypothesis', 'note', 'archive', 'excerpt']),
    );
  });
});
