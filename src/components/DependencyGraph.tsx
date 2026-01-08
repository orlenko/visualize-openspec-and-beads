'use client';

import { useMemo, useCallback, useState, useEffect } from 'react';
import {
  ReactFlow,
  Controls,
  MiniMap,
  Background,
  Node,
  Edge,
  Handle,
  Position,
  NodeProps,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import { BeadsIssue, BeadsGraph } from '@/lib/types';
import { convertIssuesToGraph } from '@/lib/graph-utils';

interface DependencyGraphProps {
  issues: BeadsIssue[];
}

// Custom node component for issues
interface IssueNodeData extends Record<string, unknown> {
  id: string;
  title: string;
  status: 'open' | 'in_progress' | 'closed';
  type: string;
  isBlocked: boolean;
  isHighlighted?: boolean;
  isDimmed?: boolean;
  highlightType?: 'selected' | 'blocker' | 'blocked';
}

// Tooltip component for rich hover information
function NodeTooltip({ data, visible, position }: {
  data: IssueNodeData;
  visible: boolean;
  position: { x: number; y: number };
}) {
  if (!visible) return null;

  const statusLabel = {
    open: 'Open',
    in_progress: 'In Progress',
    closed: 'Closed',
  }[data.status] || data.status;

  const typeLabel = data.type.charAt(0).toUpperCase() + data.type.slice(1);

  return (
    <div
      className="fixed z-50 bg-gray-900 text-white text-xs rounded-lg shadow-lg p-3 max-w-[280px] pointer-events-none"
      style={{
        left: position.x + 10,
        top: position.y + 10,
      }}
    >
      <div className="font-mono text-gray-300 mb-1">{data.id}</div>
      <div className="font-semibold mb-2">{data.title}</div>
      <div className="flex flex-wrap gap-2">
        <span className="px-1.5 py-0.5 rounded bg-gray-700">{typeLabel}</span>
        <span className="px-1.5 py-0.5 rounded bg-gray-700">{statusLabel}</span>
        {data.isBlocked && data.status !== 'closed' && (
          <span className="px-1.5 py-0.5 rounded bg-red-600">Blocked</span>
        )}
      </div>
    </div>
  );
}

function IssueNode({ data }: NodeProps<Node<IssueNodeData>>) {
  const { id, title, status, type, isBlocked, isDimmed, highlightType } = data;
  const [showTooltip, setShowTooltip] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });

  const handleMouseEnter = useCallback((e: React.MouseEvent) => {
    setTooltipPosition({ x: e.clientX, y: e.clientY });
    setShowTooltip(true);
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    setTooltipPosition({ x: e.clientX, y: e.clientY });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setShowTooltip(false);
  }, []);

  // Determine border color based on status, blocked state, and highlight
  const getBorderStyle = () => {
    // Special highlight borders
    if (highlightType === 'selected') {
      return 'border-indigo-600 border-[3px] ring-2 ring-indigo-300';
    }
    if (highlightType === 'blocker') {
      return 'border-orange-500 border-[3px]';
    }
    if (highlightType === 'blocked') {
      return 'border-cyan-500 border-[3px]';
    }

    if (isBlocked) {
      return 'border-red-500 border-2';
    }
    switch (status) {
      case 'open':
        return 'border-blue-500 border-2';
      case 'in_progress':
        return 'border-amber-500 border-2';
      case 'closed':
        return 'border-gray-300 border';
      default:
        return 'border-gray-400 border';
    }
  };

  // Determine background and text styling for closed state
  const getContentStyle = () => {
    if (status === 'closed') {
      return 'bg-gray-100 text-gray-400';
    }
    return 'bg-white text-gray-800';
  };

  // Badge colors for issue type
  const getTypeBadgeColor = () => {
    switch (type) {
      case 'epic':
        return 'bg-purple-100 text-purple-700';
      case 'feature':
        return 'bg-green-100 text-green-700';
      case 'bug':
        return 'bg-red-100 text-red-700';
      case 'task':
      default:
        return 'bg-blue-100 text-blue-700';
    }
  };

  // Status badge colors
  const getStatusBadgeColor = () => {
    switch (status) {
      case 'open':
        return 'bg-blue-100 text-blue-700';
      case 'in_progress':
        return 'bg-amber-100 text-amber-700';
      case 'closed':
        return 'bg-gray-100 text-gray-500';
      default:
        return 'bg-gray-100 text-gray-600';
    }
  };

  // Dim styling for unrelated nodes
  const getDimStyle = () => {
    if (isDimmed) {
      return 'opacity-30 grayscale';
    }
    return '';
  };

  return (
    <>
      <div
        className={`px-3 py-2 rounded-lg shadow-md min-w-[180px] max-w-[220px] transition-all duration-200 ${getBorderStyle()} ${getContentStyle()} ${getDimStyle()}`}
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* Input handle (top) - for incoming edges (this node is blocked by something) */}
        <Handle
          type="target"
          position={Position.Top}
          className="w-2 h-2 !bg-gray-400"
        />

        {/* Header with ID and badges */}
        <div className="flex items-center gap-1.5 mb-1">
          <span className="font-mono text-xs text-gray-500">{id}</span>
          <span className={`text-[10px] px-1 py-0.5 rounded ${getTypeBadgeColor()}`}>
            {type}
          </span>
        </div>

        {/* Title */}
        <div
          className={`text-sm font-medium leading-tight mb-1.5 ${
            status === 'closed' ? 'line-through' : ''
          }`}
        >
          {title.length > 40 ? `${title.slice(0, 40)}...` : title}
        </div>

        {/* Status and blocked indicator */}
        <div className="flex items-center gap-1.5">
          <span className={`text-[10px] px-1.5 py-0.5 rounded ${getStatusBadgeColor()}`}>
            {status.replace('_', ' ')}
          </span>
          {isBlocked && status !== 'closed' && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-700">
              blocked
            </span>
          )}
        </div>

        {/* Output handle (bottom) - for outgoing edges (this node blocks something) */}
        <Handle
          type="source"
          position={Position.Bottom}
          className="w-2 h-2 !bg-gray-400"
        />
      </div>
      <NodeTooltip data={data} visible={showTooltip} position={tooltipPosition} />
    </>
  );
}

// Node types registry
const nodeTypes = {
  issueNode: IssueNode,
};

// Dagre layout configuration
const NODE_WIDTH = 200;
const NODE_HEIGHT = 90;

function getLayoutedElements(
  graph: BeadsGraph
): { nodes: Node<IssueNodeData>[]; edges: Edge[] } {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));

  // Configure dagre for top-to-bottom layout (blockers above blocked)
  dagreGraph.setGraph({
    rankdir: 'TB', // Top to bottom
    nodesep: 50, // Horizontal spacing between nodes
    ranksep: 80, // Vertical spacing between ranks
    marginx: 20,
    marginy: 20,
  });

  // Add nodes to dagre
  for (const node of graph.nodes) {
    dagreGraph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }

  // Add edges to dagre (source is blocker, target is blocked)
  for (const edge of graph.edges) {
    dagreGraph.setEdge(edge.source, edge.target);
  }

  // Run layout algorithm
  dagre.layout(dagreGraph);

  // Convert to React Flow nodes
  const nodes: Node<IssueNodeData>[] = graph.nodes.map((graphNode) => {
    const nodeWithPosition = dagreGraph.node(graphNode.id);
    return {
      id: graphNode.id,
      type: 'issueNode',
      position: {
        x: nodeWithPosition.x - NODE_WIDTH / 2,
        y: nodeWithPosition.y - NODE_HEIGHT / 2,
      },
      data: {
        id: graphNode.id,
        title: graphNode.title,
        status: graphNode.status,
        type: graphNode.type,
        isBlocked: graphNode.isBlocked,
      },
    };
  });

  // Convert to React Flow edges with arrows
  const edges: Edge[] = graph.edges.map((graphEdge) => ({
    id: graphEdge.id,
    source: graphEdge.source,
    target: graphEdge.target,
    type: 'smoothstep',
    animated: false,
    style: { stroke: '#94a3b8', strokeWidth: 2 },
    markerEnd: {
      type: 'arrowclosed' as const,
      color: '#94a3b8',
    },
  }));

  return { nodes, edges };
}

// Helper function to find all blockers (transitive) for a node
function findBlockers(nodeId: string, edges: Edge[]): Set<string> {
  const blockers = new Set<string>();
  const toVisit = [nodeId];
  const visited = new Set<string>();

  while (toVisit.length > 0) {
    const current = toVisit.pop()!;
    if (visited.has(current)) continue;
    visited.add(current);

    // Find edges where current node is the target (being blocked)
    for (const edge of edges) {
      if (edge.target === current && !blockers.has(edge.source)) {
        blockers.add(edge.source);
        toVisit.push(edge.source);
      }
    }
  }

  return blockers;
}

// Helper function to find all nodes blocked by a node (transitive)
function findBlocked(nodeId: string, edges: Edge[]): Set<string> {
  const blocked = new Set<string>();
  const toVisit = [nodeId];
  const visited = new Set<string>();

  while (toVisit.length > 0) {
    const current = toVisit.pop()!;
    if (visited.has(current)) continue;
    visited.add(current);

    // Find edges where current node is the source (blocking something)
    for (const edge of edges) {
      if (edge.source === current && !blocked.has(edge.target)) {
        blocked.add(edge.target);
        toVisit.push(edge.target);
      }
    }
  }

  return blocked;
}

export function DependencyGraph({ issues }: DependencyGraphProps) {
  // State for selected node
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Convert issues to graph format
  const graph = useMemo(() => convertIssuesToGraph(issues), [issues]);

  // Filter to only show issues with dependencies (have edges)
  const filteredGraph = useMemo(() => {
    // Get all node IDs that participate in at least one edge
    const connectedNodeIds = new Set<string>();
    for (const edge of graph.edges) {
      connectedNodeIds.add(edge.source);
      connectedNodeIds.add(edge.target);
    }

    // Filter nodes to only those with connections
    const filteredNodes = graph.nodes.filter((node) =>
      connectedNodeIds.has(node.id)
    );

    return {
      nodes: filteredNodes,
      edges: graph.edges,
    };
  }, [graph]);

  // Apply dagre layout
  const { nodes: baseNodes, edges: baseEdges } = useMemo(
    () => getLayoutedElements(filteredGraph),
    [filteredGraph]
  );

  // Calculate highlighted and dimmed nodes based on selection
  const { nodes, edges } = useMemo(() => {
    if (!selectedNodeId) {
      return { nodes: baseNodes, edges: baseEdges };
    }

    const blockers = findBlockers(selectedNodeId, baseEdges);
    const blocked = findBlocked(selectedNodeId, baseEdges);
    const relatedNodeIds = new Set([selectedNodeId, ...blockers, ...blocked]);

    // Update nodes with highlight/dim status
    const updatedNodes = baseNodes.map((node) => {
      const isSelected = node.id === selectedNodeId;
      const isBlocker = blockers.has(node.id);
      const isBlockedNode = blocked.has(node.id);
      const isRelated = relatedNodeIds.has(node.id);

      let highlightType: 'selected' | 'blocker' | 'blocked' | undefined;
      if (isSelected) highlightType = 'selected';
      else if (isBlocker) highlightType = 'blocker';
      else if (isBlockedNode) highlightType = 'blocked';

      return {
        ...node,
        data: {
          ...node.data,
          isHighlighted: isRelated,
          isDimmed: !isRelated,
          highlightType,
        },
      };
    });

    // Update edges to highlight related connections
    const updatedEdges = baseEdges.map((edge) => {
      const isRelatedEdge =
        relatedNodeIds.has(edge.source) && relatedNodeIds.has(edge.target);

      if (isRelatedEdge) {
        // Determine edge color based on relationship
        const isBlockerEdge = blockers.has(edge.source) || edge.source === selectedNodeId;
        const edgeColor = isBlockerEdge ? '#f97316' : '#06b6d4'; // orange for blockers, cyan for blocked

        return {
          ...edge,
          style: { stroke: edgeColor, strokeWidth: 3 },
          markerEnd: {
            type: 'arrowclosed' as const,
            color: edgeColor,
          },
        };
      }

      // Dim unrelated edges
      return {
        ...edge,
        style: { stroke: '#e5e7eb', strokeWidth: 1 },
        markerEnd: {
          type: 'arrowclosed' as const,
          color: '#e5e7eb',
        },
      };
    });

    return { nodes: updatedNodes, edges: updatedEdges };
  }, [baseNodes, baseEdges, selectedNodeId]);

  // Handle node click
  const onNodeClick = useCallback((_event: React.MouseEvent, node: Node) => {
    setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
  }, []);

  // Handle pane click (clicking background)
  const onPaneClick = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  // Handle escape key to clear selection
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedNodeId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // MiniMap node color based on status
  const getNodeColor = useCallback((node: Node<IssueNodeData>) => {
    const data = node.data;
    if (data.isBlocked) return '#ef4444'; // red
    switch (data.status) {
      case 'open':
        return '#3b82f6'; // blue
      case 'in_progress':
        return '#f59e0b'; // amber
      case 'closed':
        return '#9ca3af'; // gray
      default:
        return '#6b7280';
    }
  }, []);

  // Empty state
  if (filteredGraph.nodes.length === 0) {
    return (
      <div className="text-center py-8 text-gray-600">
        <div className="mb-2">No dependency relationships found.</div>
        <div className="text-sm text-gray-500">
          Issues with blocking dependencies will appear here as a visual graph.
        </div>
      </div>
    );
  }

  // Find selected node info for display
  const selectedNode = selectedNodeId
    ? baseNodes.find((n) => n.id === selectedNodeId)
    : null;
  const blockerCount = selectedNodeId ? findBlockers(selectedNodeId, baseEdges).size : 0;
  const blockedCount = selectedNodeId ? findBlocked(selectedNodeId, baseEdges).size : 0;

  return (
    <div className="space-y-4">
      <div className="text-sm text-gray-600">
        Showing {filteredGraph.nodes.length} issues with {filteredGraph.edges.length} dependency relationships
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-xs">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded border-2 border-blue-500 bg-white" />
          <span>Open</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded border-2 border-amber-500 bg-white" />
          <span>In Progress</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded border border-gray-300 bg-gray-100" />
          <span>Closed</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded border-2 border-red-500 bg-white" />
          <span>Blocked</span>
        </div>
        <div className="flex items-center gap-1.5">
          <svg className="w-6 h-3" viewBox="0 0 24 12">
            <line x1="0" y1="6" x2="18" y2="6" stroke="#94a3b8" strokeWidth="2" />
            <polygon points="18,2 24,6 18,10" fill="#94a3b8" />
          </svg>
          <span>blocks</span>
        </div>
        {selectedNodeId && (
          <>
            <div className="border-l border-gray-300 pl-4 flex items-center gap-1.5">
              <div className="w-3 h-3 rounded border-[3px] border-indigo-600 bg-white" />
              <span>Selected</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded border-[3px] border-orange-500 bg-white" />
              <span>Blockers</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded border-[3px] border-cyan-500 bg-white" />
              <span>Blocked by</span>
            </div>
          </>
        )}
      </div>

      {/* Selection info bar */}
      {selectedNode && (
        <div className="flex items-center gap-3 p-2 bg-indigo-50 border border-indigo-200 rounded-lg text-sm">
          <span className="font-mono text-indigo-600">{selectedNode.data.id}</span>
          <span className="text-gray-700 truncate flex-1">{selectedNode.data.title}</span>
          <span className="text-orange-600">{blockerCount} blocker{blockerCount !== 1 ? 's' : ''}</span>
          <span className="text-cyan-600">{blockedCount} blocked</span>
          <button
            onClick={() => setSelectedNodeId(null)}
            className="text-gray-500 hover:text-gray-700 px-2"
            title="Clear selection (Esc)"
          >
            Clear
          </button>
        </div>
      )}

      {/* React Flow container */}
      <div className="h-[500px] border rounded-lg bg-gray-50">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.1}
          maxZoom={2}
          defaultEdgeOptions={{
            type: 'smoothstep',
          }}
        >
          <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="#e5e7eb" />
          <Controls showInteractive={false} />
          <MiniMap
            nodeColor={getNodeColor}
            nodeStrokeWidth={2}
            zoomable
            pannable
            className="!bg-white !border-gray-200"
          />
        </ReactFlow>
      </div>
    </div>
  );
}
