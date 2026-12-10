/**
 * 档案阅读器：ARG 式调查 P0（设计文档 §4.2 / §4.3 / §11）。
 *
 * 覆盖：
 * - 译文 / 原文按空行分段渲染（data-block-index / data-original-block-index）
 * - Range 选区 → 「摘录所选」→ store.excerpts（quote / anchor / archiveId / context）
 * - Ctrl+Shift+E 键盘摘录
 * - traceTarget 变化 → archive-highlight 出现并包含引文；找不到时的降级提示
 * - 右键菜单只在阅读区被 preventDefault
 * - 跨段选区截断到起始段；少于 2 字不做任何事
 * - 预置证据卡的「回到原文」
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ArchiveDoc } from '../../types';
import { ArchiveReader, type ArchiveReaderProps } from './ArchiveReader';
import { ArchiveRoom } from './ArchiveRoom';
import { useGameStore } from '../../store/gameStore';
import { content, evidenceOfArchive } from '../../data';
import { splitParagraphs } from '../../lib/textSelection';

const baseArchive = content.archives[0];

/** 用固定文本渲染，避免内容数据调整后偏移断言失效 */
const readerDoc: ArchiveDoc = {
  ...baseArchive,
  id: 'test-reader-archive',
  translation: {
    lang: 'zh',
    label: '测试译文',
    text: '甲乙丙丁戊己庚辛\n\n壬癸子丑寅卯\n第二行\n\n辰巳午未申酉',
  },
  original: { lang: 'en', label: '测试原文', text: 'Alpha beta gamma\n\nDelta epsilon' },
};

const readerProps = {
  position: 0,
  total: 1,
  hasPrev: false,
  hasNext: false,
  onPrev: () => {},
  onNext: () => {},
  onOpenPerson: () => {},
  onOpenExperiment: () => {},
  onOpenTheory: () => {},
};

function resetGame() {
  localStorage.clear();
  useGameStore.getState().resetGame();
  window.getSelection()?.removeAllRanges();
}

beforeEach(resetGame);

function renderReader(overrides: Partial<ArchiveReaderProps> = {}) {
  const onOpenClueBoard = vi.fn();
  const view = render(
    <ArchiveReader
      doc={readerDoc}
      {...readerProps}
      onOpenClueBoard={onOpenClueBoard}
      {...overrides}
    />,
  );
  return { ...view, onOpenClueBoard };
}

/** 段落块里的第一个文本节点（React 直接渲染纯文本时即整个段落） */
function blockTextNode(testId: string): Text {
  const block = screen.getByTestId(testId);
  const node = block.firstChild;
  if (!node || node.nodeType !== Node.TEXT_NODE) {
    throw new Error(`${testId} 没有可选择的文本节点`);
  }
  return node as Text;
}

/** 在 jsdom 里构造一次真实 Range 选区，并触发 selectionchange */
function selectRange(
  startNode: Node,
  startOffset: number,
  endNode: Node,
  endOffset: number,
): void {
  const range = document.createRange();
  range.setStart(startNode, startOffset);
  range.setEnd(endNode, endOffset);
  const selection = window.getSelection();
  if (!selection) throw new Error('jsdom 没有 Selection');
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent(document, new Event('selectionchange'));
}

describe('阅读器段落渲染', () => {
  it('译文与原文按空行拆成带索引的段落，段内换行保留', () => {
    renderReader();

    const translationBlocks = screen.getAllByTestId(/^translation-block-/);
    expect(translationBlocks).toHaveLength(3);
    translationBlocks.forEach((block, index) => {
      expect(block.tagName).toBe('P');
      expect(block).toHaveClass('archive-block__paragraph');
      expect(block).toHaveAttribute('data-block-index', String(index));
    });
    expect(translationBlocks[0]).toHaveTextContent('甲乙丙丁戊己庚辛');
    // 段内单个换行保留（white-space: pre-wrap 才能真正显示）
    expect(translationBlocks[1].textContent).toBe('壬癸子丑寅卯\n第二行');
    expect(translationBlocks[2]).toHaveTextContent('辰巳午未申酉');

    const originalBlocks = screen.getAllByTestId(/^original-block-/);
    expect(originalBlocks).toHaveLength(2);
    originalBlocks.forEach((block, index) => {
      expect(block).toHaveAttribute('data-original-block-index', String(index));
    });
    expect(originalBlocks[0].textContent).toBe('Alpha beta gamma');
  });
});

describe('摘录到线索板', () => {
  it('普通选择后点「摘录所选」写入 quote / anchor / archiveId / context，并出现轻提示', async () => {
    const user = userEvent.setup();
    const { onOpenClueBoard } = renderReader();

    const text = blockTextNode('translation-block-0');
    selectRange(text, 2, text, 5);

    expect(screen.getByTestId('excerpt-popover')).toBeInTheDocument();
    await user.click(screen.getByTestId('excerpt-selected'));

    const excerpts = Object.values(useGameStore.getState().excerpts);
    expect(excerpts).toHaveLength(1);
    const [excerpt] = excerpts;
    expect(excerpt.archiveId).toBe('test-reader-archive');
    expect(excerpt.quote).toBe('丙丁戊');
    expect(excerpt.anchor).toEqual({ block: 0, start: 2, end: 5 });
    expect(excerpt.context).toContain('甲乙');
    expect(excerpt.context).toContain('己庚辛');
    expect(excerpt.status).toBe('unverified');

    const toast = screen.getByTestId('excerpt-toast');
    expect(toast).toHaveTextContent('已放入线索板');
    await user.click(screen.getByTestId('excerpt-toast-open'));
    expect(onOpenClueBoard).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('excerpt-popover')).toBeNull();
  });

  it('Ctrl+Shift+E 摘录当前选区', () => {
    renderReader();

    const text = blockTextNode('translation-block-2');
    selectRange(text, 1, text, 4);
    fireEvent.keyDown(document, {
      key: 'e',
      code: 'KeyE',
      ctrlKey: true,
      shiftKey: true,
    });

    const excerpts = Object.values(useGameStore.getState().excerpts);
    expect(excerpts).toHaveLength(1);
    expect(excerpts[0].quote).toBe('巳午未');
    expect(excerpts[0].anchor).toEqual({ block: 2, start: 1, end: 4 });
  });

  it('跨段选区截断到起始段', async () => {
    const user = userEvent.setup();
    renderReader();

    selectRange(
      blockTextNode('translation-block-0'),
      4,
      blockTextNode('translation-block-1'),
      3,
    );
    await user.click(screen.getByTestId('excerpt-selected'));

    const [excerpt] = Object.values(useGameStore.getState().excerpts);
    expect(excerpt.anchor).toEqual({ block: 0, start: 4, end: 8 });
    expect(excerpt.quote).toBe('戊己庚辛');
  });

  it('少于 2 个字的选区不浮现按钮，也不会写入 store', () => {
    renderReader();

    const text = blockTextNode('translation-block-0');
    selectRange(text, 2, text, 3);
    expect(screen.queryByTestId('excerpt-popover')).toBeNull();

    fireEvent.keyDown(document, { key: 'e', ctrlKey: true, shiftKey: true });
    expect(Object.keys(useGameStore.getState().excerpts)).toHaveLength(0);
  });

  it('轻提示 3 秒后自动消失', () => {
    vi.useFakeTimers();
    try {
      renderReader();

      const text = blockTextNode('translation-block-0');
      selectRange(text, 0, text, 3);
      fireEvent.keyDown(document, { key: 'e', ctrlKey: true, shiftKey: true });
      expect(screen.getByTestId('excerpt-toast')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(2999);
      });
      expect(screen.getByTestId('excerpt-toast')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByTestId('excerpt-toast')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('阅读区的右键接管', () => {
  it('文字区域 contextmenu 被 preventDefault，页头不接管', () => {
    renderReader();

    // dispatchEvent 返回 false 表示默认行为已被阻止
    expect(fireEvent.contextMenu(screen.getByTestId('translation-block-0'))).toBe(false);
    expect(fireEvent.contextMenu(screen.getByTestId('original-block-0'))).toBe(false);
    expect(fireEvent.contextMenu(screen.getByTestId('archive-title'))).toBe(true);
  });

  it('右键按下并拖动、松开后浮现「摘录所选」，可以写入 store', async () => {
    const user = userEvent.setup();
    renderReader();

    const block = screen.getByTestId('translation-block-0');
    const text = blockTextNode('translation-block-0');
    const caretPoints: Range[] = [];
    const makeCaret = (offset: number) => {
      const range = document.createRange();
      range.setStart(text, offset);
      range.setEnd(text, offset);
      return range;
    };

    const legacyDoc = document as unknown as {
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    };
    const originalCaret = legacyDoc.caretRangeFromPoint;
    legacyDoc.caretRangeFromPoint = () => caretPoints.shift() ?? null;

    try {
      caretPoints.push(makeCaret(2), makeCaret(6));
      // jsdom 没有 PointerEvent，用 MouseEvent 模拟指针事件（React 只看 type 与坐标）
      fireEvent(block, new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 2, clientX: 12, clientY: 12 }));
      fireEvent(document, new MouseEvent('pointermove', { bubbles: true, clientX: 120, clientY: 12 }));
      fireEvent(document, new MouseEvent('pointerup', { bubbles: true, button: 2 }));

      expect(screen.getByTestId('excerpt-popover')).toBeInTheDocument();
      await user.click(screen.getByTestId('excerpt-selected'));

      const [excerpt] = Object.values(useGameStore.getState().excerpts);
      expect(excerpt.quote).toBe('丙丁戊己');
      expect(excerpt.anchor).toEqual({ block: 0, start: 2, end: 6 });
    } finally {
      if (originalCaret) legacyDoc.caretRangeFromPoint = originalCaret;
      else delete legacyDoc.caretRangeFromPoint;
    }
  });
});

describe('来源追溯', () => {
  it('traceTarget 变化后 archive-highlight 出现并包含引文，同时滚动到命中处', async () => {
    const scrollSpy = vi.fn();
    const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: scrollSpy,
    });

    try {
      render(<ArchiveRoom />);
      const archive = content.archives[0];
      const paragraphs = splitParagraphs(archive.translation.text);
      const quote = paragraphs[1].slice(2, 10);

      act(() => {
        useGameStore.getState().requestTrace(archive.id, quote, 1);
      });

      const mark = await screen.findByTestId('archive-highlight');
      expect(mark).toHaveTextContent(quote);
      expect(scrollSpy).toHaveBeenCalledWith({ block: 'center' });
      expect(screen.queryByTestId('archive-trace-missing')).toBeNull();
    } finally {
      if (descriptor) {
        Object.defineProperty(Element.prototype, 'scrollIntoView', descriptor);
      } else {
        Object.defineProperty(Element.prototype, 'scrollIntoView', {
          configurable: true,
          writable: true,
          value: undefined,
        });
      }
    }
  });

  it('目标档案不同时先切换选中档案再高亮', async () => {
    render(<ArchiveRoom />);

    const target = content.archives[1];
    const paragraphs = splitParagraphs(target.translation.text);
    const quote = paragraphs[0].slice(0, 6);

    act(() => {
      useGameStore.getState().requestTrace(target.id, quote);
    });

    await waitFor(() => {
      expect(screen.getByTestId('archive-title')).toHaveTextContent(target.title);
    });
    const mark = await screen.findByTestId('archive-highlight');
    expect(mark).toHaveTextContent(quote);
  });

  it('找不到引文时显示「找不到原文位置」，不崩溃', async () => {
    render(<ArchiveRoom />);
    const archive = content.archives[0];

    act(() => {
      useGameStore.getState().requestTrace(archive.id, '这段文字并不在任何档案段落里', 0);
    });

    expect(await screen.findByTestId('archive-trace-missing')).toHaveTextContent(
      '找不到原文位置',
    );
    expect(screen.queryByTestId('archive-highlight')).toBeNull();
  });

  it('预置证据卡的「回到原文」请求定位该引文', async () => {
    const user = userEvent.setup();
    render(<ArchiveRoom />);

    const archive = content.archives[0];
    const evidence = evidenceOfArchive(archive.id)[0];
    await user.click(screen.getByTestId(`trace-${evidence.id}`));

    const traceTarget = useGameStore.getState().traceTarget;
    expect(traceTarget?.archiveId).toBe(archive.id);
    expect(traceTarget?.quote).toBe(evidence.quote);

    const mark = await screen.findByTestId('archive-highlight');
    expect(mark).toHaveTextContent(evidence.quote);
  });
});
