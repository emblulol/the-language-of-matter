/**
 * 自定义连接线：按关系类型着色，并在线上显示关系名（设计文档 §6.2）。
 */
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from '@xyflow/react';
import { RELATION_MAP } from '../../lib/labels';
import { cx, type RelationFlowEdge } from './boardModel';

export function RelationEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
  markerEnd,
  interactionWidth,
}: EdgeProps<RelationFlowEdge>) {
  const relation = data?.relation ?? 'uncertain';
  const meta = RELATION_MAP[relation];

  const [path, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    curvature: 0.28,
  });

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        interactionWidth={interactionWidth ?? 24}
        markerEnd={markerEnd}
        style={{
          stroke: meta.color,
          strokeWidth: selected ? 3.2 : 1.9,
          strokeDasharray: relation === 'uncertain' ? '6 5' : undefined,
          opacity: selected ? 1 : 0.88,
        }}
      />
      <EdgeLabelRenderer>
        <div
          className={cx('board-edge-label', selected && 'is-selected')}
          data-testid={`edge-label-${id}`}
          title={meta.description}
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            borderColor: meta.color,
            color: meta.color,
            pointerEvents: 'none',
          }}
        >
          {meta.label}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

/** 传给 <ReactFlow edgeTypes> */
export const edgeTypes = { relation: RelationEdge };
