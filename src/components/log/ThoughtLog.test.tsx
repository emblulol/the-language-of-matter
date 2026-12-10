import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ThoughtLog from './ThoughtLog';
import { useGameStore } from '../../store/gameStore';

beforeEach(() => {
  localStorage.clear();
  useGameStore.getState().resetGame();
});

describe('思想日志', () => {
  it('新增记事会出现在日志时间线中，并清空输入框', () => {
    render(<ThoughtLog />);

    fireEvent.change(screen.getByTestId('log-input'), {
      target: { value: '为什么煅灰会变重？' },
    });
    fireEvent.click(screen.getByTestId('log-submit'));

    expect(screen.getByText('为什么煅灰会变重？')).toBeInTheDocument();
    expect((screen.getByTestId('log-input') as HTMLTextAreaElement).value).toBe('');

    const state = useGameStore.getState();
    expect(state.log).toHaveLength(1);
    expect(state.log[0].text).toBe('为什么煅灰会变重？');
    expect(Object.values(state.notes)).toHaveLength(1);
  });

  it('问题会进入未解决问题汇总，并可标记为已解决', () => {
    render(<ThoughtLog />);

    fireEvent.click(screen.getByTestId('log-kind-question'));
    fireEvent.change(screen.getByTestId('log-input'), {
      target: { value: '燃素真的有质量吗？' },
    });
    fireEvent.click(screen.getByTestId('log-submit'));

    // 日志时间线与未解决问题汇总里各出现一次
    expect(screen.getAllByText('燃素真的有质量吗？').length).toBeGreaterThan(1);

    fireEvent.click(screen.getByRole('checkbox'));

    const note = Object.values(useGameStore.getState().notes)[0];
    expect(note.resolved).toBe(true);
    expect(screen.getAllByText('燃素真的有质量吗？')).toHaveLength(1);
    expect(screen.getByText(/没有被标记为「未解决」的问题/)).toBeInTheDocument();
  });

  it('假设历史展示当前表述，展开后显示修订前后的文字与理由', () => {
    const store = useGameStore.getState();
    const id = store.addHypothesis('燃素说假设', '燃烧是燃素逸出。');
    store.reviseHypothesis(id, '燃烧是物质与空气中的成分结合。', '煅灰增重无法用燃素解释。');

    render(<ThoughtLog />);
    expect(screen.getByTestId(`log-hypothesis-${id}`)).toBeInTheDocument();
    expect(screen.getByText('燃烧是物质与空气中的成分结合。')).toBeInTheDocument();

    // 修订前的文字只在展开后的修订历史里出现
    expect(screen.queryByText('燃烧是燃素逸出。')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId(`log-hypothesis-${id}`));
    expect(screen.getByText('燃烧是燃素逸出。')).toBeInTheDocument();
    expect(screen.getAllByText(/煅灰增重无法用燃素解释/).length).toBeGreaterThan(0);
  });

  it('可以按类型筛选日志条目', () => {
    const store = useGameStore.getState();
    store.addLog('discovery', '重要发现：密闭容器质量不变。');
    store.addLog('question', '问题：燃素是什么？');

    render(<ThoughtLog />);
    expect(screen.getByText('重要发现：密闭容器质量不变。')).toBeInTheDocument();
    expect(screen.getByText('问题：燃素是什么？')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /重要发现 1/ }));

    expect(screen.getByText('重要发现：密闭容器质量不变。')).toBeInTheDocument();
    expect(screen.queryByText('问题：燃素是什么？')).not.toBeInTheDocument();
  });

  it('可以删除一条日志记录', () => {
    useGameStore.getState().addNote('note', '这条记录稍后会被删掉');
    render(<ThoughtLog />);

    expect(screen.getByText('这条记录稍后会被删掉')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '删除这条记录' }));

    expect(useGameStore.getState().log).toHaveLength(0);
    expect(screen.queryByText('这条记录稍后会被删掉')).not.toBeInTheDocument();
    expect(screen.getByText(/还没有写下任何东西/)).toBeInTheDocument();
  });
});
