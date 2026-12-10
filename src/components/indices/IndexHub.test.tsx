import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import IndexHub from './IndexHub';
import { content, evidenceOfArchive } from '../../data';
import { EVIDENCE_KIND_LABELS } from '../../lib/labels';
import { useGameStore } from '../../store/gameStore';

const reset = () => {
  useGameStore.getState().resetGame();
};

beforeEach(() => {
  localStorage.clear();
  reset();
});

describe('索引面板', () => {
  it('时间线按世纪 / 年代分组，年份不详排在最后，并标出未读状态', () => {
    render(<IndexHub />);

    // 期望分组由内容数据推导，内容扩充后测试不应过时
    const datedYears = content.archives
      .filter((archive) => archive.year !== null)
      .map((archive) => archive.year as number)
      .sort((a, b) => a - b);
    const expectedDecades = [
      ...new Set(datedYears.map((year) => `${Math.floor(year / 10) * 10}年代`)),
    ];
    const undated = content.archives.filter((archive) => archive.year === null);
    const expectedLabels =
      undated.length > 0 ? [...expectedDecades, '无年代'] : expectedDecades;

    const decadeLabels = Array.from(document.querySelectorAll('.timeline__decade-label')).map(
      (element) => element.textContent,
    );
    expect(decadeLabels).toEqual(expectedLabels);

    // 每个出现的世纪都有分组标题
    for (const century of new Set(datedYears.map((year) => Math.floor(year / 100) + 1))) {
      expect(screen.getByText(new RegExp(`${century}世纪`))).toBeInTheDocument();
    }
    if (undated.length > 0) {
      expect(screen.getByText(/年份不详/)).toBeInTheDocument();
    }

    expect(screen.getAllByText('未读')).toHaveLength(content.archives.length);

    act(() => {
      useGameStore.getState().markArchiveRead('priestley-1775');
    });
    expect(screen.getAllByText('已读')).toHaveLength(1);
    expect(screen.getAllByText('未读')).toHaveLength(content.archives.length - 1);
  });

  it('点击档案条目展开内联详情，不切换页签', () => {
    const archive = content.archives.find((item) => item.id === 'lavoisier-tin-1774');
    expect(archive).toBeDefined();

    render(<IndexHub />);
    fireEvent.click(screen.getByTestId('index-archive-lavoisier-tin-1774'));

    expect(screen.getByTestId('index-archive-detail-lavoisier-tin-1774')).toBeInTheDocument();
    expect(screen.getByText(archive!.context)).toBeInTheDocument();
    expect(screen.getByText(/证据类型分布/)).toBeInTheDocument();
    expect(screen.getByText(/在档案室中阅读/)).toBeInTheDocument();

    // 关键证据列表里出现该档案收录过的证据类型
    for (const kind of new Set(evidenceOfArchive(archive!.id).map((item) => item.kind))) {
      expect(screen.getAllByText(EVIDENCE_KIND_LABELS[kind]).length).toBeGreaterThan(0);
    }
  });

  it('人物页签展示人物卡，展开后给出相关档案与证据', () => {
    const person = content.people.find((item) => item.id === 'lavoisier');
    expect(person).toBeDefined();

    render(<IndexHub />);
    fireEvent.click(screen.getByTestId('index-tab-people'));

    expect(screen.getByTestId('index-person-lavoisier')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('index-person-lavoisier'));

    expect(screen.getByText(person!.bio)).toBeInTheDocument();
    expect(screen.getByText('相关档案')).toBeInTheDocument();
  });

  it('实验页签把观察记录与结论明确区分开', () => {
    const experiment = content.experiments.find(
      (item) => item.id === 'exp-priestley-mercury-oxide',
    );
    expect(experiment).toBeDefined();

    render(<IndexHub />);
    fireEvent.click(screen.getByTestId('index-tab-experiments'));
    fireEvent.click(screen.getByTestId('index-experiment-exp-priestley-mercury-oxide'));

    expect(screen.getByText('观察记录，不是结论')).toBeInTheDocument();
    expect(screen.getByText(experiment!.apparatus)).toBeInTheDocument();
    expect(screen.getByText(experiment!.observations[0])).toBeInTheDocument();
  });

  it('理论页签分历史 / 后世两组，并显示三段结构与「理论不等于事实」的强调', () => {
    const historical = content.theories.filter((theory) => theory.status === 'historical');
    const modern = content.theories.filter((theory) => theory.status === 'modern');
    expect(historical.length).toBeGreaterThan(0);
    expect(modern.length).toBeGreaterThan(0);

    render(<IndexHub />);
    fireEvent.click(screen.getByTestId('index-tab-theories'));

    expect(screen.getByText(/理论 ≠ 事实/)).toBeInTheDocument();
    expect(screen.getByText(/历史理论/)).toBeInTheDocument();
    expect(screen.getByText(/后世 \/ 现代解释/)).toBeInTheDocument();
    expect(screen.getByTestId(`index-theory-${historical[0].id}`)).toBeInTheDocument();
    expect(screen.getByTestId(`index-theory-${modern[0].id}`)).toBeInTheDocument();
    expect(screen.getAllByText('核心主张').length).toBeGreaterThan(0);
    expect(screen.getAllByText('能解释的现象').length).toBeGreaterThan(0);
    expect(screen.getAllByText('面对的困难').length).toBeGreaterThan(0);
    expect(screen.getAllByText(historical[0].claims[0]).length).toBeGreaterThan(0);
  });

  it('检索命中后可以在索引内定位到对应条目', () => {
    const target = content.experiments.find(
      (item) => item.id === 'exp-lavoisier-laplace-ice-calorimeter',
    );
    const experiment = target ?? content.experiments[0];
    const query = experiment.title.slice(0, 4);

    render(<IndexHub />);
    fireEvent.change(screen.getByTestId('index-search'), { target: { value: query } });

    expect(screen.getByText(/检索结果/)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId(`index-hit-experiment-${experiment.id}`));

    expect(screen.getByText(experiment.apparatus)).toBeInTheDocument();
  });

  it('检索不到时给出空状态而不是空白', () => {
    render(<IndexHub />);
    fireEvent.change(screen.getByTestId('index-search'), {
      target: { value: '没有这个词-xyz' },
    });
    expect(screen.getByText(/没有检索到/)).toBeInTheDocument();
  });
});
