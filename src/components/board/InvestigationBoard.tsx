/**
 * 调查墙 —— 本作最重要的交互界面（设计文档 §6、§10.1）。
 *
 * 结构：
 *   board-root
 *   ├─ board-toolbar（新建假设 / 新建笔记 / 适应视图 / 图例 / 删除选中 / 统计）
 *   ├─ board-main
 *   │   ├─ board-canvas（React Flow 自由画布 + 浮层：图例、提示、空状态、边检查器）
 *   │   └─ board-side（检视面板 + 假设面板）
 *   └─ 弹层：关系选择器、新建假设、新建笔记、对象全文
 *
 * 状态原则：nodes / edges 全部由 store 派生（useMemo），不另存一份持久状态；
 * 拖拽过程中的位置只放在临时 dragPositions 里，松手时 moveItem 写回 store。
 */
import '@xyflow/react/dist/style.css';
import './board.css';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent as ReactDragEvent, MouseEvent as ReactMouseEvent } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type EdgeChange,
  type NodeChange,
  type NodeMouseHandler,
  type OnConnectEnd,
  type OnConnectStart,
  type OnNodeDrag,
} from '@xyflow/react';
import type { BoardItem, RelationKind } from '../../types';
import { RELATIONS, RELATION_MAP } from '../../lib/labels';
import { evidenceById } from '../../data';
import { useGameStore } from '../../store/gameStore';
import { Modal } from '../ui/atoms';
import {
  boardIsEmpty,
  boardStats,
  buildBoardEdges,
  buildBoardNodes,
  checkConnection,
  CLUE_DRAG_MIME,
  clueDropPosition,
  connectionProblemMessage,
  cx,
  findTopmostNodeAtPoint,
  hasClueDragPayload,
  itemDisplayName,
  MINIMAP_KIND_COLORS,
  parseClueDragPayload,
  shouldShowConnectHint,
  truncate,
  type BoardFlowNode,
  type BoardState,
  type NodeRect,
  type RelationFlowEdge,
} from './boardModel';
import { nodeTypes } from './nodes';
import { edgeTypes } from './RelationEdge';
import { RelationPicker } from './RelationPicker';
import { EdgeInspector } from './EdgeInspector';
import { HypothesisPanel } from './HypothesisPanel';
import { Inspector, ItemDetailModal } from './Inspector';

type NoticeKind = 'info' | 'warn';

interface Notice {
  /** 自增 id：让每一条新提示都重新触发淡入淡出动画 */
  id: number;
  kind: NoticeKind;
  text: string;
}

interface PendingConnection {
  source: string;
  target: string;
}

export function InvestigationBoard() {
  return (
    <ReactFlowProvider>
      <BoardWorkspace />
    </ReactFlowProvider>
  );
}

/* ------------------------------------------------------------------ */
/* 工作区                                                               */
/* ------------------------------------------------------------------ */

function BoardWorkspace() {
  const items = useGameStore((s) => s.items);
  const edges = useGameStore((s) => s.edges);
  const hypotheses = useGameStore((s) => s.hypotheses);
  const notes = useGameStore((s) => s.notes);
  const excerpts = useGameStore((s) => s.excerpts);
  const moveItem = useGameStore((s) => s.moveItem);
  const removeItem = useGameStore((s) => s.removeItem);
  const deleteNote = useGameStore((s) => s.deleteNote);
  const pinEvidence = useGameStore((s) => s.pinEvidence);
  const pinExcerpt = useGameStore((s) => s.pinExcerpt);
  const addEdge = useGameStore((s) => s.addEdge);
  const updateEdgeRelation = useGameStore((s) => s.updateEdgeRelation);
  const updateEdgeNote = useGameStore((s) => s.updateEdgeNote);
  const removeEdge = useGameStore((s) => s.removeEdge);
  const toggleItemPinned = useGameStore((s) => s.toggleItemPinned);

  const state = useMemo<BoardState>(
    () => ({ items, edges, hypotheses, notes, excerpts }),
    [items, edges, hypotheses, notes, excerpts],
  );
  const stats = useMemo(() => boardStats(state), [state]);

  const { fitView, screenToFlowPosition, getInternalNode } = useReactFlow();

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [dragPositions, setDragPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [measurements, setMeasurements] = useState<
    Record<string, { width?: number; height?: number }>
  >({});
  const [pendingConnection, setPendingConnection] = useState<PendingConnection | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);
  const [legendOpen, setLegendOpen] = useState(false);
  const [newHypothesisOpen, setNewHypothesisOpen] = useState(false);
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dropActive, setDropActive] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const noticeTimer = useRef<number | null>(null);
  const revealTimer = useRef<number | null>(null);
  const noticeId = useRef(0);
  const didAutoFit = useRef(false);

  const showNotice = useCallback((kind: NoticeKind, text: string) => {
    noticeId.current += 1;
    setNotice({ id: noticeId.current, kind, text });
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    // 3.6 秒后移除；CSS 动画在最后 600ms 淡出。
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3600);
  }, []);

  useEffect(
    () => () => {
      if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
      if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
    },
    [],
  );

  /* ---------------- 派生节点 / 边 ---------------- */

  const nodes = useMemo(
    () =>
      buildBoardNodes(state, {
        selectedId: selectedNodeId,
        dragPositions,
        measurements,
      }),
    [state, selectedNodeId, dragPositions, measurements],
  );
  const flowEdges = useMemo(() => buildBoardEdges(state, selectedEdgeId), [state, selectedEdgeId]);

  const selectedItem: BoardItem | undefined = selectedNodeId
    ? state.items[selectedNodeId]
    : undefined;
  const selectedHypothesisId =
    selectedItem?.kind === 'hypothesis' ? selectedItem.id : null;
  const selectedEdge = selectedEdgeId ? state.edges[selectedEdgeId] : undefined;

  /* ---------------- 选中对象被删除时清理 ---------------- */

  useEffect(() => {
    if (selectedNodeId && !state.items[selectedNodeId]) setSelectedNodeId(null);
  }, [state.items, selectedNodeId]);

  useEffect(() => {
    if (selectedEdgeId && !state.edges[selectedEdgeId]) setSelectedEdgeId(null);
  }, [state.edges, selectedEdgeId]);

  /* ---------------- 首次可见时自动适应视图 ---------------- */

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 60 || rect.height < 60 || didAutoFit.current) return;
      didAutoFit.current = true;
      void fitView({ padding: 0.22, duration: 260, minZoom: 0.8, maxZoom: 1.05 });
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [fitView]);

  /* ---------------- 拖拽 / 选择 ---------------- */

  const onNodesChange = useCallback(
    (changes: NodeChange<BoardFlowNode>[]) => {
      const positions: Record<string, { x: number; y: number }> = {};
      const committed: Record<string, { x: number; y: number }> = {};
      const measured: Record<string, { width: number; height: number }> = {};
      let hasPositions = false;
      let hasCommitted = false;
      let hasMeasurements = false;
      const selectedIds: string[] = [];
      const unselectedIds: string[] = [];

      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          if (change.dragging) {
            positions[change.id] = change.position;
            hasPositions = true;
          } else {
            // 键盘方向键移动不会触发 onNodeDragStop，直接写回 store。
            committed[change.id] = change.position;
            hasCommitted = true;
          }
        } else if (change.type === 'dimensions' && change.dimensions) {
          measured[change.id] = change.dimensions;
          hasMeasurements = true;
        } else if (change.type === 'select') {
          if (change.selected) selectedIds.push(change.id);
          else unselectedIds.push(change.id);
        }
      }

      if (hasPositions) setDragPositions((previous) => ({ ...previous, ...positions }));

      if (hasCommitted) {
        for (const [id, position] of Object.entries(committed)) {
          moveItem(id, { x: Math.round(position.x), y: Math.round(position.y) });
        }
      }

      // 受控模式不会自动把尺寸写回节点；MiniMap 需要它才能画出缩略图。
      if (hasMeasurements) {
        setMeasurements((previous) => {
          let changed = false;
          const next = { ...previous };
          for (const [id, size] of Object.entries(measured)) {
            const current = previous[id];
            if (!current || current.width !== size.width || current.height !== size.height) {
              next[id] = size;
              changed = true;
            }
          }
          return changed ? next : previous;
        });
      }

      if (selectedIds.length > 0) {
        setSelectedNodeId(selectedIds[selectedIds.length - 1]);
        setSelectedEdgeId(null);
      } else if (unselectedIds.length > 0) {
        setSelectedNodeId((previous) =>
          previous && unselectedIds.includes(previous) ? null : previous,
        );
      }
    },
    [moveItem],
  );

  const onEdgesChange = useCallback((changes: EdgeChange<RelationFlowEdge>[]) => {
    const selectedIds: string[] = [];
    const unselectedIds: string[] = [];
    for (const change of changes) {
      if (change.type !== 'select') continue;
      if (change.selected) selectedIds.push(change.id);
      else unselectedIds.push(change.id);
    }
    if (selectedIds.length > 0) {
      setSelectedEdgeId(selectedIds[selectedIds.length - 1]);
      setSelectedNodeId(null);
    } else if (unselectedIds.length > 0) {
      setSelectedEdgeId((previous) =>
        previous && unselectedIds.includes(previous) ? null : previous,
      );
    }
  }, []);

  const onNodeDragStop: OnNodeDrag<BoardFlowNode> = useCallback(
    (_event, node) => {
      moveItem(node.id, {
        x: Math.round(node.position.x),
        y: Math.round(node.position.y),
      });
      setDragPositions((previous) => {
        if (!(node.id in previous)) return previous;
        const next = { ...previous };
        delete next[node.id];
        return next;
      });
    },
    [moveItem],
  );

  const onNodeClick: NodeMouseHandler<BoardFlowNode> = useCallback((_event, node) => {
    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
  }, []);

  const onNodeDoubleClick: NodeMouseHandler<BoardFlowNode> = useCallback((_event, node) => {
    setDetailItemId(node.id);
  }, []);

  const onEdgeClick = useCallback((_event: ReactMouseEvent, edge: RelationFlowEdge) => {
    setSelectedEdgeId(edge.id);
    setSelectedNodeId(null);
  }, []);

  const onPaneClick = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  }, []);

  /* ---------------- 从线索板拖入：摘录 / 预置证据 ---------------- */

  const onBoardDragOver = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    // dragover 阶段读不到 getData，只能靠 types 判断是不是线索板卡片。
    if (!hasClueDragPayload(Array.from(event.dataTransfer?.types ?? []))) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setDropActive(true);
  }, []);

  const onBoardDragLeave = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    setDropActive(false);
  }, []);

  const onBoardDrop = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      const isClueDrag = hasClueDragPayload(
        Array.from(event.dataTransfer?.types ?? []),
      );
      const payload = parseClueDragPayload(event.dataTransfer?.getData(CLUE_DRAG_MIME));
      // 不是线索板拖进来的内容（例如文件）保持浏览器默认行为。
      if (!payload && !isClueDrag) return;

      event.preventDefault();
      setDropActive(false);

      if (!payload) {
        showNotice('warn', '没有读到这张卡片的信息，请从线索板重新拖一次。');
        return;
      }

      if (state.items[payload.id]) {
        showNotice('warn', '这张卡片已经在调查墙上了。');
        return;
      }

      const position = clueDropPosition(
        screenToFlowPosition({ x: event.clientX, y: event.clientY }),
      );

      if (payload.type === 'excerpt') {
        const excerpt = excerpts[payload.id];
        if (!excerpt) {
          showNotice('warn', '这条摘录已经不在线索板里了，请重新摘录。');
          return;
        }
        pinExcerpt(payload.id, position);
        setSelectedNodeId(payload.id);
        setSelectedEdgeId(null);
        showNotice('info', `摘录已放到调查墙：「${truncate(excerpt.quote, 18)}」`);
        return;
      }

      const evidence = evidenceById(payload.id);
      if (!evidence) {
        showNotice('warn', '找不到这条证据的内容，可能已被内容更新移除。');
        return;
      }
      pinEvidence(payload.id, position);
      setSelectedNodeId(payload.id);
      setSelectedEdgeId(null);
      showNotice('info', `证据已放到调查墙：「${truncate(evidence.label, 18)}」`);
    },
    [excerpts, state.items, screenToFlowPosition, pinExcerpt, pinEvidence, showNotice],
  );

  /* ---------------- 连接流程：先拉线，再选关系 ---------------- */

  const onConnect: (connection: Connection) => void = useCallback((connection) => {
    const { source, target } = connection;
    if (!source || !target) return;
    setPendingConnection({ source, target });
  }, []);

  const onConnectStart: OnConnectStart = useCallback((_event, params) => {
    setConnectingFrom(params.nodeId ?? null);
  }, []);

  const onConnectEnd: OnConnectEnd = useCallback(
    (event, connectionState) => {
      setConnectingFrom(null);
      // 正常情况：拖到目标卡片的连接点（Handle）上，onConnect 已经处理。
      if (connectionState.toNode || !connectionState.fromNode) return;

      // 兜底：玩家把线松在目标卡片主体的任意位置时，也按「连到这张卡片」处理。
      const pointer = eventClientPoint(event);
      if (!pointer) return;
      const flowPoint = screenToFlowPosition(pointer);
      const rects: NodeRect[] = [];
      for (const node of nodes) {
        const internal = getInternalNode(node.id);
        const position = internal?.internals.positionAbsolute ?? node.position;
        rects.push({
          id: node.id,
          x: position.x,
          y: position.y,
          width: internal?.measured.width ?? node.measured?.width ?? 264,
          height: internal?.measured.height ?? node.measured?.height ?? 120,
        });
      }
      const hit = findTopmostNodeAtPoint(rects, flowPoint);
      if (!hit || hit.id === connectionState.fromNode.id) return;
      setPendingConnection({ source: connectionState.fromNode.id, target: hit.id });
    },
    [getInternalNode, nodes, screenToFlowPosition],
  );

  const commitConnection = useCallback(
    (source: string, target: string, relation: RelationKind) => {
      setPendingConnection(null);
      const check = checkConnection(state, source, target);
      if (!check.ok) {
        showNotice('warn', connectionProblemMessage(check.reason));
        return;
      }
      addEdge(source, target, relation);
      showNotice(
        'info',
        `已连接：「${itemDisplayName(state, source)}」—（${RELATION_MAP[relation].label}）→「${itemDisplayName(state, target)}」`,
      );
    },
    [state, addEdge, showNotice],
  );

  /* ---------------- 删除 / 定位 ---------------- */

  const removeItemSafely = useCallback(
    (itemId: string) => {
      const item = state.items[itemId];
      if (!item) {
        setSelectedNodeId(null);
        return;
      }
      if (item.kind === 'hypothesis') {
        showNotice(
          'warn',
          '假设不能被删除。请在右侧假设面板中把它标记为「已放弃」，修订历史会保留。',
        );
        return;
      }
      if (item.kind === 'note') {
        deleteNote(item.refId ?? item.id);
        showNotice('info', '笔记已删除。');
      } else if (item.kind === 'excerpt') {
        // 只撤下墙上的卡片；摘录本身留在线索板里（pinned 由 store 置回 false）。
        removeItem(itemId);
        showNotice('info', '摘录已从墙上移除；它仍保留在线索板里。');
      } else if (item.kind === 'evidence') {
        removeItem(itemId);
        showNotice('info', '证据已从墙上移除；仍可在档案室里重新钉上。');
      } else {
        removeItem(itemId);
        showNotice('info', '档案卡片已从墙上移除。');
      }
      setSelectedNodeId(null);
    },
    [state.items, deleteNote, removeItem, showNotice],
  );

  const deleteSelectedEdge = useCallback(() => {
    if (!selectedEdgeId) return;
    removeEdge(selectedEdgeId);
    setSelectedEdgeId(null);
    showNotice('info', '连接已删除。');
  }, [selectedEdgeId, removeEdge, showNotice]);

  const deleteSelection = useCallback(() => {
    if (selectedEdgeId) deleteSelectedEdge();
    else if (selectedNodeId) removeItemSafely(selectedNodeId);
  }, [selectedEdgeId, selectedNodeId, deleteSelectedEdge, removeItemSafely]);

  const focusItem = useCallback(
    (itemId: string) => {
      if (!state.items[itemId]) {
        showNotice('warn', '这个对象当前不在墙上。');
        return;
      }
      setSelectedNodeId(itemId);
      setSelectedEdgeId(null);
      setDetailItemId(null);
    },
    [state.items, showNotice],
  );

  /* ---------------- 键盘：Delete 删除选中；ESC 关闭浮层 ---------------- */

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPendingConnection(null);
        setSelectedEdgeId(null);
        setDetailItemId(null);
        setLegendOpen(false);
        return;
      }

      if (event.key !== 'Delete' && event.key !== 'Backspace') return;
      if (isEditableTarget(event.target)) return;
      // 调查墙页签不可见时（App 用 hidden 切换页面）不响应快捷键
      if (rootRef.current?.closest('[hidden]')) return;
      if (!selectedNodeId && !selectedEdgeId) return;

      event.preventDefault();
      deleteSelection();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedNodeId, selectedEdgeId, deleteSelection]);

  /* ---------------- 新建对象后的收尾 ---------------- */

  const revealNewItem = useCallback(
    (itemId: string, message: string) => {
      setSelectedNodeId(itemId);
      showNotice('info', message);
      if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
      revealTimer.current = window.setTimeout(() => {
        void fitView({ padding: 0.25, duration: 350, minZoom: 0.8, maxZoom: 1.05 });
      }, 60);
    },
    [fitView, showNotice],
  );

  const handleHypothesisCreated = useCallback(
    (hypothesisId: string) => {
      setNewHypothesisOpen(false);
      revealNewItem(hypothesisId, '假设已建立。把支持或反驳它的证据连上来。');
    },
    [revealNewItem],
  );

  const handleNoteCreated = useCallback(
    (noteId: string) => {
      setNewNoteOpen(false);
      revealNewItem(noteId, '笔记已建立。它也可以作为新的调查入口。');
    },
    [revealNewItem],
  );

  /* ---------------- 渲染 ---------------- */

  return (
    <div
      className={cx('board-root', dropActive && 'board--drop-target')}
      data-testid="board-root"
      ref={rootRef}
    >
      <BoardToolbar
        stats={stats}
        hasSelection={Boolean(selectedNodeId || selectedEdgeId)}
        legendOpen={legendOpen}
        onToggleLegend={() => setLegendOpen((open) => !open)}
        onNewHypothesis={() => setNewHypothesisOpen(true)}
        onNewNote={() => setNewNoteOpen(true)}
        onFitView={() => void fitView({ padding: 0.22, duration: 300, minZoom: 0.8, maxZoom: 1.05 })}
        onDeleteSelection={deleteSelection}
      />

      <div className="board-main">
        <div
          className="board-canvas"
          ref={canvasRef}
          onDragOver={onBoardDragOver}
          onDragLeave={onBoardDragLeave}
          onDrop={onBoardDrop}
          data-testid="board-canvas"
        >
          <ReactFlow<BoardFlowNode, RelationFlowEdge>
            nodes={nodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onConnectStart={onConnectStart}
            onConnectEnd={onConnectEnd}
            onNodeDragStop={onNodeDragStop}
            onNodeClick={onNodeClick}
            onNodeDoubleClick={onNodeDoubleClick}
            onEdgeClick={onEdgeClick}
            onPaneClick={onPaneClick}
            isValidConnection={(connection) => connection.source !== connection.target}
            connectionRadius={32}
            fitView
            fitViewOptions={{ padding: 0.22, minZoom: 0.8, maxZoom: 1.05 }}
            minZoom={0.2}
            maxZoom={2}
            deleteKeyCode={null}
            multiSelectionKeyCode={null}
            zoomOnDoubleClick={false}
            connectionLineStyle={{ stroke: '#8a5a2b', strokeWidth: 2, strokeDasharray: '5 4' }}
            defaultEdgeOptions={{ type: 'relation' }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={18}
              size={1.3}
              color="rgba(90, 68, 38, 0.32)"
            />
            <Controls showInteractive={false} position="bottom-left" />
            {nodes.length > 0 && (
              <MiniMap
                pannable
                zoomable
                position="bottom-right"
                ariaLabel="调查墙缩略图"
                maskColor="rgba(74, 57, 31, 0.26)"
                maskStrokeColor="rgba(74, 57, 31, 0.55)"
                maskStrokeWidth={2}
                nodeBorderRadius={2}
                nodeStrokeColor="rgba(60, 45, 25, 0.55)"
                nodeStrokeWidth={1.5}
                style={{
                  width: 168,
                  height: 126,
                  background: '#efe3c8',
                  border: '1px solid var(--line-strong)',
                  borderRadius: 'var(--radius-sm)',
                  boxShadow: 'var(--shadow-sm)',
                }}
                nodeColor={(node) =>
                  MINIMAP_KIND_COLORS[
                    (node.type ?? 'evidence') as keyof typeof MINIMAP_KIND_COLORS
                  ] ?? '#8a5a2b'
                }
              />
            )}
          </ReactFlow>

          {legendOpen && <RelationLegend counts={stats.relationCounts} />}

          {connectingFrom && (
            <div className="board-hint board-hint--top">
              正在从「{itemDisplayName(state, connectingFrom, 18)}」拉线：松开后选择关系。
            </div>
          )}

          {shouldShowConnectHint(state) &&
            !connectingFrom &&
            !legendOpen &&
            !selectedEdge && (
              <div className="board-hint board-hint--top">
                拖动卡片可以整理线索；从卡片边缘的圆点拉一条线到另一张卡片，即可建立关系。
              </div>
            )}

          {selectedEdge && (
            <EdgeInspector
              edge={selectedEdge}
              sourceLabel={itemDisplayName(state, selectedEdge.source, 24)}
              targetLabel={itemDisplayName(state, selectedEdge.target, 24)}
              onClose={() => setSelectedEdgeId(null)}
              onPickRelation={(relation) => {
                updateEdgeRelation(selectedEdge.id, relation);
                showNotice('info', `关系已改为「${RELATION_MAP[relation].label}」。`);
              }}
              onUpdateNote={(note) => {
                updateEdgeNote(selectedEdge.id, note);
                showNotice('info', '关系备注已保存。');
              }}
              onDelete={() => {
                removeEdge(selectedEdge.id);
                setSelectedEdgeId(null);
                showNotice('info', '连接已删除。');
              }}
            />
          )}

          {boardIsEmpty(state) && (
            <BoardEmptyState
              onNewHypothesis={() => setNewHypothesisOpen(true)}
              onNewNote={() => setNewNoteOpen(true)}
            />
          )}

          {notice && (
            <div
              key={notice.id}
              className={cx('board-notice', notice.kind === 'warn' && 'board-notice--warn')}
              role="status"
              data-kind={notice.kind}
              data-testid="board-notice"
            >
              {notice.text}
            </div>
          )}
        </div>

        <aside className="board-side scroll">
          <Inspector
            state={state}
            selectedItemId={selectedNodeId}
            onTogglePinned={toggleItemPinned}
            onRemoveItem={removeItemSafely}
            onFocusItem={focusItem}
          />
          <HypothesisPanel
            state={state}
            selectedHypothesisId={selectedHypothesisId}
            onCreate={() => setNewHypothesisOpen(true)}
            onFocusItem={focusItem}
          />
        </aside>
      </div>

      {pendingConnection && (
        <RelationPicker
          sourceLabel={itemDisplayName(state, pendingConnection.source, 26)}
          targetLabel={itemDisplayName(state, pendingConnection.target, 26)}
          onSwap={() =>
            setPendingConnection((current) =>
              current ? { source: current.target, target: current.source } : current,
            )
          }
          onCancel={() => setPendingConnection(null)}
          onPick={(relation) =>
            commitConnection(pendingConnection.source, pendingConnection.target, relation)
          }
        />
      )}

      {newHypothesisOpen && (
        <NewHypothesisDialog
          onClose={() => setNewHypothesisOpen(false)}
          onCreated={handleHypothesisCreated}
        />
      )}

      {newNoteOpen && (
        <NewNoteDialog onClose={() => setNewNoteOpen(false)} onCreated={handleNoteCreated} />
      )}

      {detailItemId && (
        <ItemDetailModal
          state={state}
          itemId={detailItemId}
          onClose={() => setDetailItemId(null)}
          onFocusItem={focusItem}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 工具栏                                                               */
/* ------------------------------------------------------------------ */

function BoardToolbar({
  stats,
  hasSelection,
  legendOpen,
  onToggleLegend,
  onNewHypothesis,
  onNewNote,
  onFitView,
  onDeleteSelection,
}: {
  stats: ReturnType<typeof boardStats>;
  hasSelection: boolean;
  legendOpen: boolean;
  onToggleLegend: () => void;
  onNewHypothesis: () => void;
  onNewNote: () => void;
  onFitView: () => void;
  onDeleteSelection: () => void;
}) {
  return (
    <div className="board-toolbar" data-testid="board-toolbar">
      <div className="board-toolbar__title">
        <h2 className="board-toolbar__name">调查墙</h2>
        <span className="board-toolbar__stats" title="墙上对象 / 连接 / 假设">
          对象 {stats.nodes} · 关系 {stats.relations} · 假设 {stats.hypotheses}
        </span>
      </div>

      <div className="board-toolbar__actions">
        <button
          type="button"
          className="btn btn--primary"
          data-testid="add-hypothesis-button"
          onClick={onNewHypothesis}
        >
          新建假设
        </button>
        <button
          type="button"
          className="btn"
          data-testid="add-note-button"
          onClick={onNewNote}
        >
          新建笔记
        </button>
        <button type="button" className="btn" data-testid="fit-view-button" onClick={onFitView}>
          适应视图
        </button>
        <button
          type="button"
          className={cx('btn', legendOpen && 'btn--active')}
          data-testid="legend-button"
          aria-pressed={legendOpen}
          onClick={onToggleLegend}
        >
          图例
        </button>
        <button
          type="button"
          className="btn btn--danger"
          data-testid="delete-selection-button"
          disabled={!hasSelection}
          onClick={onDeleteSelection}
        >
          删除选中
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 浮层：图例 / 空状态                                                   */
/* ------------------------------------------------------------------ */

function RelationLegend({ counts }: { counts: Record<RelationKind, number> }) {
  return (
    <div className="board-legend" data-testid="relation-legend">
      <div className="board-legend__head">
        <strong>八种关系</strong>
        <span className="small muted">拖线后选择</span>
      </div>
      <ul className="board-legend__list">
        {RELATIONS.map((relation) => (
          <li key={relation.kind} className="board-legend__item">
            <span
              className="board-legend__line"
              style={{ background: relation.color }}
              aria-hidden="true"
            />
            <span className="board-legend__label">{relation.label}</span>
            <span className="board-legend__desc">{relation.description}</span>
            <span className="chip chip--static">{counts[relation.kind] ?? 0}</span>
          </li>
        ))}
      </ul>
      <p className="small muted board-legend__foot">
        历史人物的主张（理论）与实验观察要分开标记——「支持 / 反驳」指向的是观点与证据之间的推理。
      </p>
    </div>
  );
}

function BoardEmptyState({
  onNewHypothesis,
  onNewNote,
}: {
  onNewHypothesis: () => void;
  onNewNote: () => void;
}) {
  return (
    <div className="board-empty" data-testid="board-empty">
      <div className="board-empty__card">
        <h2 className="board-empty__title">这面墙还是空的</h2>
        <p className="small muted">一张调查板不会自己长出线索。按下面的顺序开始：</p>
        <ol className="board-empty__steps">
          <li>
            <strong>档案室</strong>：读一份档案，把可以调查的片段「提取证据」。
          </li>
          <li>
            <strong>钉到墙上</strong>：在档案里点「钉到墙上」，证据卡片就会出现在这里。
          </li>
          <li>
            <strong>拖入摘录</strong>：从线索板把亲手摘录的片段拖到这面墙上，卡片会保留来源与段落位置。
          </li>
          <li>
            <strong>建立关系</strong>：从卡片边缘的圆点拉线到另一张卡片，再选择八种关系之一。
          </li>
          <li>
            <strong>提出假设</strong>：在右侧写下你的解释，把支持或反驳它的证据连到假设上。
          </li>
        </ol>
        <div className="board-empty__actions">
          <button
            type="button"
            className="btn btn--primary"
            data-testid="add-hypothesis-button-empty"
            onClick={onNewHypothesis}
          >
            新建假设
          </button>
          <button type="button" className="btn" onClick={onNewNote}>
            新建笔记
          </button>
        </div>
        <p className="small muted board-empty__tip">
          提示：先到左侧顶栏的「档案室」提取证据，再回到这面墙。
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 弹层：新建假设 / 新建笔记                                             */
/* ------------------------------------------------------------------ */

function NewHypothesisDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (hypothesisId: string) => void;
}) {
  const addHypothesis = useGameStore((s) => s.addHypothesis);
  const [title, setTitle] = useState('');
  const [statement, setStatement] = useState('');

  const submit = () => {
    if (!title.trim()) return;
    onCreated(addHypothesis(title, statement));
  };

  return (
    <Modal
      title="建立假设"
      subtitle="假设是你对现有证据的解释。它可以被证据支持，也可以被证据反驳，还可以被修正。"
      label="建立假设"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!title.trim()}
            onClick={submit}
          >
            建立假设
          </button>
        </>
      }
    >
      <div className="board-form">
        <div className="field">
          <label htmlFor="board-hypothesis-title">假设标题</label>
          <input
            id="board-hypothesis-title"
            className="input"
            value={title}
            placeholder="例如：煅烧是金属与空气中的某种成分结合"
            autoFocus
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) submit();
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="board-hypothesis-statement">假设内容</label>
          <textarea
            id="board-hypothesis-statement"
            className="textarea"
            value={statement}
            placeholder="它主张什么？能解释哪些现象？哪些证据会支持或反驳它？"
            onChange={(event) => setStatement(event.target.value)}
          />
        </div>
        <p className="notice small">
          不必写「正确答案」。系统只检查你是否建立了结构性的关系（哪些证据支持、哪些反驳）。
        </p>
      </div>
    </Modal>
  );
}

function NewNoteDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (noteId: string) => void;
}) {
  const addNote = useGameStore((s) => s.addNote);
  const [kind, setKind] = useState<'question' | 'note'>('question');
  const [text, setText] = useState('');

  const submit = () => {
    if (!text.trim()) return;
    onCreated(addNote(kind, text));
  };

  return (
    <Modal
      title="新建笔记"
      subtitle="问题与笔记可以成为新的调查入口（设计文档 §6.4）。"
      label="新建笔记"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!text.trim()}
            onClick={submit}
          >
            记下来
          </button>
        </>
      }
    >
      <div className="board-form">
        <div className="field">
          <label htmlFor="board-note-kind">类型</label>
          <select
            id="board-note-kind"
            className="select"
            value={kind}
            onChange={(event) => setKind(event.target.value as 'question' | 'note')}
          >
            <option value="question">问题</option>
            <option value="note">笔记</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="board-note-text">笔记内容</label>
          <textarea
            id="board-note-text"
            className="textarea"
            value={text}
            autoFocus
            placeholder="例如：如果空气参与了反应，那么空气的质量是否应该减少？"
            onChange={(event) => setText(event.target.value)}
          />
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* 工具函数                                                             */
/* ------------------------------------------------------------------ */

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
}

/** 从鼠标 / 触摸事件里取屏幕坐标（连线松开位置的兜底判定用）。 */
function eventClientPoint(event: MouseEvent | TouchEvent): { x: number; y: number } | null {
  if ('changedTouches' in event) {
    const touch = event.changedTouches[0] ?? event.touches[0];
    return touch ? { x: touch.clientX, y: touch.clientY } : null;
  }
  return { x: event.clientX, y: event.clientY };
}

export default InvestigationBoard;
