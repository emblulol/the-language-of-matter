/**
 * 阅读器选区工具（ARG 式调查 P0）。
 *
 * 职责：
 * - 把译文 / 原文按空行拆成段落（与 ArchiveReader 的渲染规则保持一致）；
 * - 把浏览器 Selection / Range 换算成「第几段 + 段内字符偏移 + 引文」；
 * - 跨段选择时截断到起始段（摘录永远只属于一个段落）；
 * - 为「回到原文」把引文定位回段落与偏移；
 * - 生成摘录卡需要的上下文和选区浮层坐标。
 *
 * 这里只有纯函数与少量 DOM 读取，不修改 store，也不依赖组件。
 */
import type { ExcerptAnchor } from '../types';

/** 译文段落块的属性名（与 ArchiveReader 渲染一致） */
export const TRANSLATION_BLOCK_ATTR = 'data-block-index';
/** 原文段落块的属性名 */
export const ORIGINAL_BLOCK_ATTR = 'data-original-block-index';

export type ExcerptArea = 'translation' | 'original';

/** 一次有效的选区：落在单个段落块内 */
export interface ReaderSelection {
  area: ExcerptArea;
  /** 段落在所属区域内的序号（译文从 0 开始；原文同样从 0 开始） */
  block: number;
  /** 段内起始字符偏移 */
  start: number;
  /** 段内结束字符偏移 */
  end: number;
  quote: string;
}

/** 引文在段落中的位置 */
export interface QuoteLocation {
  block: number;
  start: number;
  end: number;
}

/** document.caretRangeFromPoint / caretPositionFromPoint 的返回点 */
export interface CaretPoint {
  node: Node;
  offset: number;
}

/** 选区浮层需要的视口坐标 */
export interface SelectionRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const BLOCK_SELECTOR = `[${TRANSLATION_BLOCK_ATTR}], [${ORIGINAL_BLOCK_ATTR}]`;

/**
 * 按「2 个及以上连续换行」拆段，保留段内单个换行（段落用 pre-wrap 渲染）。
 * 空段落被丢弃，保证渲染出的块序号与这里返回的数组下标一致。
 */
export function splitParagraphs(text: string): string[] {
  if (!text) return [];
  // 内容数据通常是 LF，但手工粘贴的文本可能是 CRLF / CR
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/^\n+|\n+$/g, ''))
    .filter((paragraph) => paragraph.length > 0);
}

/**
 * 找到 node 所属的段落块（必须在 root 内）。
 * node 可以是文本节点，也可以是元素节点。
 */
export function blockElementOf(node: Node | null, root: HTMLElement): HTMLElement | null {
  if (!node) return null;
  const element =
    node.nodeType === Node.ELEMENT_NODE ? (node as Element) : (node.parentElement ?? null);
  if (!element || !root.contains(element)) return null;
  const block = element.closest<HTMLElement>(BLOCK_SELECTOR);
  if (!block || !root.contains(block)) return null;
  return block;
}

export function areaOfBlock(block: HTMLElement): ExcerptArea {
  return block.hasAttribute(ORIGINAL_BLOCK_ATTR) ? 'original' : 'translation';
}

export function indexOfBlock(block: HTMLElement): number {
  const raw = block.getAttribute(
    block.hasAttribute(ORIGINAL_BLOCK_ATTR) ? ORIGINAL_BLOCK_ATTR : TRANSLATION_BLOCK_ATTR,
  );
  const index = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(index) ? index : 0;
}

/** 段落块的纯文本（含段内单个换行） */
export function textOfBlock(block: HTMLElement): string {
  return block.textContent ?? '';
}

/**
 * 把「段落 + 段内偏移」换算成段落文本里的字符下标。
 *
 * 文本节点通过 TreeWalker 累加长度；若边界落在元素节点上（例如浏览器把
 * 行边界报成 <p> 的第 n 个子节点），退回 Range 探针。
 */
export function offsetInBlock(
  block: HTMLElement,
  node: Node,
  offset: number,
): number | null {
  if (node.nodeType === Node.TEXT_NODE) {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let total = 0;
    let current = walker.nextNode();
    while (current) {
      if (current === node) {
        const length = (current as Text).data.length;
        return total + Math.min(Math.max(offset, 0), length);
      }
      total += (current as Text).data.length;
      current = walker.nextNode();
    }
    return null;
  }

  // 元素边界：用 Range 量出块首到该边界的文本长度。
  if (node !== block && !block.contains(node)) return null;
  try {
    const probe = document.createRange();
    probe.selectNodeContents(block);
    probe.setEnd(node, offset);
    return probe.toString().length;
  } catch {
    return null;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** 去掉选区两端的空白，避免摘录首尾带空格 */
function trimBounds(text: string, start: number, end: number): { start: number; end: number } {
  let nextStart = start;
  let nextEnd = end;
  while (nextStart < nextEnd && /\s/.test(text[nextStart] ?? '')) nextStart += 1;
  while (nextEnd > nextStart && /\s/.test(text[nextEnd - 1] ?? '')) nextEnd -= 1;
  return { start: nextStart, end: nextEnd };
}

/**
 * 把一个 Range 换算成段落内的选区。
 *
 * 规则：
 * - 选区必须落在同一个段落块内；跨段时截断到**起始块**（end = 起始块长度）；
 * - 选区不足 2 个字符、或不在段落块内时返回 null；
 * - 两端空白被裁掉。
 */
export function selectionFromRange(root: HTMLElement, range: Range): ReaderSelection | null {
  const startBlock = blockElementOf(range.startContainer, root);
  if (!startBlock) return null;

  const endBlock = blockElementOf(range.endContainer, root);
  const blockText = textOfBlock(startBlock);
  const startOffset = offsetInBlock(startBlock, range.startContainer, range.startOffset);
  if (startOffset === null) return null;

  const endOffset =
    endBlock === startBlock
      ? (offsetInBlock(startBlock, range.endContainer, range.endOffset) ?? blockText.length)
      : blockText.length;

  let start = clamp(startOffset, 0, blockText.length);
  let end = clamp(endOffset, 0, blockText.length);
  if (start > end) {
    const swap = start;
    start = end;
    end = swap;
  }

  const trimmed = trimBounds(blockText, start, end);
  if (trimmed.end - trimmed.start < 2) return null;

  return {
    area: areaOfBlock(startBlock),
    block: indexOfBlock(startBlock),
    start: trimmed.start,
    end: trimmed.end,
    quote: blockText.slice(trimmed.start, trimmed.end),
  };
}

/** 读取当前文档选区；只有落在 root（阅读区）内才算数 */
export function readDocumentSelection(root: HTMLElement | null): ReaderSelection | null {
  if (!root || typeof window === 'undefined') return null;
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (range.commonAncestorContainer !== root && !root.contains(range.commonAncestorContainer)) {
    return null;
  }
  return selectionFromRange(root, range);
}

/** 当前选区的视口矩形（jsdom / 老浏览器可能没有实现，返回 null） */
export function selectionViewportRect(): SelectionRect | null {
  if (typeof window === 'undefined') return null;
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (typeof range.getBoundingClientRect !== 'function') return null;
  const rect = range.getBoundingClientRect();
  if (!rect || (rect.width === 0 && rect.height === 0)) return null;
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

interface LegacyCaretApi {
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
  caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
}

/**
 * 把视口坐标换成文档插入点。
 * Chrome/Edge/Safari 用 caretRangeFromPoint，Firefox 用 caretPositionFromPoint。
 */
export function caretPointAt(clientX: number, clientY: number): CaretPoint | null {
  if (typeof document === 'undefined') return null;
  const legacy = document as unknown as LegacyCaretApi;
  if (typeof legacy.caretRangeFromPoint === 'function') {
    const range = legacy.caretRangeFromPoint(clientX, clientY);
    if (range) return { node: range.startContainer, offset: range.startOffset };
  }
  if (typeof legacy.caretPositionFromPoint === 'function') {
    const position = legacy.caretPositionFromPoint(clientX, clientY);
    if (position) return { node: position.offsetNode, offset: position.offset };
  }
  return null;
}

/**
 * 摘录卡上下文：选区前后各 radius 个字符（可跨到相邻段落），
 * 中间保留引文本身，便于日后回看时判断位置。
 */
export function buildExcerptContext(
  paragraphs: string[],
  block: number,
  start: number,
  end: number,
  radius = 40,
): string {
  const full = paragraphs.join('\n\n');
  let blockStart = 0;
  for (let i = 0; i < block && i < paragraphs.length; i += 1) {
    blockStart += paragraphs[i].length + 2;
  }
  const absoluteStart = blockStart + start;
  const absoluteEnd = blockStart + end;
  const before = full.slice(Math.max(0, absoluteStart - radius), absoluteStart);
  const after = full.slice(absoluteEnd, absoluteEnd + radius);
  return `${before}${full.slice(absoluteStart, absoluteEnd)}${after}`;
}

/**
 * 在段落数组里定位一段引文。
 * 优先检查调用方建议的段落（traceTarget.block），否则按段落顺序查找。
 */
export function locateQuote(
  paragraphs: string[],
  quote: string,
  preferredBlock?: number,
): QuoteLocation | null {
  const needle = quote.trim();
  if (!needle) return null;

  const matchIn = (index: number): QuoteLocation | null => {
    const paragraph = paragraphs[index];
    if (typeof paragraph !== 'string') return null;
    const start = paragraph.indexOf(needle);
    if (start < 0) return null;
    return { block: index, start, end: start + needle.length };
  };

  if (typeof preferredBlock === 'number') {
    const preferred = matchIn(preferredBlock);
    if (preferred) return preferred;
  }
  for (let index = 0; index < paragraphs.length; index += 1) {
    const found = matchIn(index);
    if (found) return found;
  }
  return null;
}

/** 选区位置 → store 需要的 anchor（只保留契约里的三个字段） */
export function anchorOfSelection(selection: ReaderSelection): ExcerptAnchor {
  return { block: selection.block, start: selection.start, end: selection.end };
}

/** 快捷键 / 拖动时不要在输入控件里抢事件 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const element = target as Partial<HTMLElement>;
  if (typeof element.tagName !== 'string') return false;
  const tag = element.tagName.toUpperCase();
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    element.isContentEditable === true
  );
}
