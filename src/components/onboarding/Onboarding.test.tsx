import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import Onboarding from './Onboarding';
import { content } from '../../data';
import { useGameStore } from '../../store/gameStore';

beforeEach(() => {
  localStorage.clear();
  useGameStore.getState().resetGame();
});

describe('开场引导', () => {
  it('展示章节前提、三层文本声明与三个工作区说明', () => {
    render(<Onboarding onDone={vi.fn()} />);

    expect(screen.getByTestId('onboarding')).toBeInTheDocument();
    expect(screen.getByText(content.chapter.title)).toBeInTheDocument();
    expect(screen.getByText(content.chapter.premise)).toBeInTheDocument();

    // 三层文本：原文照录 / 编者意译 / 游戏原创
    expect(screen.getByText('原文照录')).toBeInTheDocument();
    expect(screen.getByText('编者据史料意译')).toBeInTheDocument();
    expect(screen.getByText('游戏原创说明')).toBeInTheDocument();
    expect(screen.getByText(/逐字可查/)).toBeInTheDocument();
    expect(screen.getByText(/不冒充任何历史人物的话/)).toBeInTheDocument();

    // 三个工作区各一句
    expect(screen.getByText('档案室')).toBeInTheDocument();
    expect(screen.getByText('调查墙')).toBeInTheDocument();
    expect(screen.getByText('思想日志')).toBeInTheDocument();
  });

  it('点击「开始调查」调用 onDone', () => {
    const onDone = vi.fn();
    render(<Onboarding onDone={onDone} />);

    fireEvent.click(screen.getByTestId('onboarding-start'));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('第一印象写入存档（可留空），并且不跳过存档逻辑', () => {
    const onDone = vi.fn();
    render(<Onboarding onDone={onDone} />);

    fireEvent.change(screen.getByTestId('initial-impression'), {
      target: { value: '燃烧时好像有什么东西离开了物体。' },
    });
    fireEvent.click(screen.getByTestId('onboarding-start'));

    expect(useGameStore.getState().initialImpression).toBe('燃烧时好像有什么东西离开了物体。');
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('留空第一印象也能开始，存档里记录为空字符串', () => {
    const onDone = vi.fn();
    render(<Onboarding onDone={onDone} />);

    fireEvent.click(screen.getByTestId('onboarding-start'));
    expect(useGameStore.getState().initialImpression).toBe('');
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
