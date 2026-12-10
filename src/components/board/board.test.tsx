/**
 * 调查墙的渲染与交互测试（jsdom）。
 * 画布由 store 派生，所以可以直接用 store 的 action 布置场景，再断言 DOM。
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import InvestigationBoard from './InvestigationBoard';
import { RelationPicker } from './RelationPicker';
import { RELATIONS } from '../../lib/labels';
import { useGameStore } from '../../store/gameStore';

beforeEach(() => {
  useGameStore.getState().resetGame();
});

function renderBoard() {
  return render(<InvestigationBoard />);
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
