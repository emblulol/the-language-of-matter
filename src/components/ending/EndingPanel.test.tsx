import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import EndingPanel from './EndingPanel';
import { content, evidenceById } from '../../data';
import { computeCompletion } from '../../lib/completion';
import { useGameStore } from '../../store/gameStore';
import type { CompletionReport } from '../../types';

const reset = () => {
  useGameStore.getState().resetGame();
};

beforeEach(() => {
  localStorage.clear();
  reset();
});

function reportOfCurrentState(): CompletionReport {
  return computeCompletion(useGameStore.getState());
}

describe('结案面板', () => {
  it('渲染六个完成条件，并对未达成条件给出可操作指引', () => {
    const report = reportOfCurrentState();
    expect(report.metCount).toBe(0);

    render(<EndingPanel report={report} onClose={vi.fn()} />);

    expect(screen.getByTestId('ending-panel')).toBeInTheDocument();
    for (const criterion of report.criteria) {
      expect(screen.getByTestId(`criterion-${criterion.id}`)).toBeInTheDocument();
    }
    expect(screen.getAllByText('未达成')).toHaveLength(6);
    expect(screen.queryAllByText('已达成')).toHaveLength(0);

    // 未达成时有「接下来可以做什么」，而不是只有一句不合格
    expect(screen.getByText(/去档案室/)).toBeInTheDocument();
    expect(screen.getByText(/添加一条「反驳」关系/)).toBeInTheDocument();
    expect(screen.queryByTestId('ending-complete')).not.toBeInTheDocument();
  });

  it('全部达成时显示结案感言与「认识网络已建立」', () => {
    const base = reportOfCurrentState();
    const completed: CompletionReport = {
      criteria: base.criteria.map((criterion) => ({ ...criterion, met: true })),
      metCount: base.total,
      total: base.total,
      completed: true,
    };

    render(<EndingPanel report={completed} onClose={vi.fn()} />);

    expect(screen.getByTestId('ending-complete')).toBeInTheDocument();
    expect(screen.getByText('认识网络已建立')).toBeInTheDocument();
    expect(screen.getByText(content.chapter.closingNote)).toBeInTheDocument();
    expect(screen.queryAllByText('未达成')).toHaveLength(0);
    expect(screen.getAllByText('已达成')).toHaveLength(6);
  });

  it('展示玩家自己的第一印象、假设、反驳关系与未解决问题', () => {
    const store = useGameStore.getState();
    const evidence = evidenceById('ev-lavoisier-calx-heavier') ?? content.evidence[0];
    store.setInitialImpression('燃烧时有什么东西离开了物体。');
    const hypothesisId = store.addHypothesis('燃素假设', '燃烧是燃素逸出。');
    store.addEdge(evidence.id, hypothesisId, 'refutes');
    store.addNote('question', '燃素真的有质量吗？');

    render(<EndingPanel report={reportOfCurrentState()} onClose={vi.fn()} />);

    expect(screen.getByText('燃烧时有什么东西离开了物体。')).toBeInTheDocument();
    expect(screen.getByText('燃素假设')).toBeInTheDocument();
    expect(screen.getByText('支持 0')).toBeInTheDocument();
    expect(screen.getByText('反驳 1')).toBeInTheDocument();

    // 发现的反驳关系：证据 → 假设
    expect(screen.getByText(evidence.label)).toBeInTheDocument();
    expect(screen.getByText('这条材料与某个观点矛盾')).toBeInTheDocument();
    expect(screen.getByText('燃素真的有质量吗？')).toBeInTheDocument();
  });

  it('清空存档需要二次确认，确认后重置状态并关闭面板', () => {
    const onClose = vi.fn();
    useGameStore.getState().addNote('note', '一些会被清掉的记录');

    render(<EndingPanel report={reportOfCurrentState()} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: '清空存档' }));
    expect(screen.getByText(/确定清空全部阅读、证据、假设与日志吗/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '确定清空' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    const state = useGameStore.getState();
    expect(state.notes).toEqual({});
    expect(state.log).toHaveLength(0);
    expect(state.initialImpression).toBe('');
  });

  it('取消清空时不会重置存档', () => {
    const onClose = vi.fn();
    useGameStore.getState().addNote('note', '要保留的记录');

    render(<EndingPanel report={reportOfCurrentState()} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: '清空存档' }));
    fireEvent.click(screen.getByRole('button', { name: '取消' }));

    expect(onClose).not.toHaveBeenCalled();
    expect(Object.keys(useGameStore.getState().notes)).toHaveLength(1);
    expect(screen.getByRole('button', { name: '返回调查' })).toBeInTheDocument();
  });
});
