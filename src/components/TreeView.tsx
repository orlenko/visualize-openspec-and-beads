'use client';

import { useState, useMemo } from 'react';
import { BeadsIssue } from '@/lib/types';

interface TreeViewProps {
  issues: BeadsIssue[];
}

interface TreeNode {
  issue: BeadsIssue;
  children: TreeNode[];
  depth: number;
}

/**
 * Parses an issue ID to extract the parent prefix.
 * Examples:
 *   "bdv-153.1.2" -> "bdv-153.1"
 *   "bdv-153.1" -> "bdv-153"
 *   "bdv-153" -> null (root level)
 */
function getParentId(id: string): string | null {
  const lastDotIndex = id.lastIndexOf('.');
  if (lastDotIndex === -1) return null;
  return id.substring(0, lastDotIndex);
}

/**
 * Gets the nesting depth based on dot notation.
 * "bdv-153" -> 0
 * "bdv-153.1" -> 1
 * "bdv-153.1.2" -> 2
 */
function getDepth(id: string): number {
  const matches = id.match(/\./g);
  return matches ? matches.length : 0;
}

/**
 * Builds a tree structure from flat issues array using dot notation hierarchy.
 */
function buildTree(issues: BeadsIssue[]): TreeNode[] {
  const issueMap = new Map<string, BeadsIssue>();
  const nodeMap = new Map<string, TreeNode>();

  // Create lookup maps
  for (const issue of issues) {
    issueMap.set(issue.id, issue);
  }

  // Create tree nodes for all issues
  for (const issue of issues) {
    nodeMap.set(issue.id, {
      issue,
      children: [],
      depth: getDepth(issue.id),
    });
  }

  // Build parent-child relationships
  const rootNodes: TreeNode[] = [];

  for (const issue of issues) {
    const node = nodeMap.get(issue.id)!;

    // First check if issue has explicit parent field
    if (issue.parent && nodeMap.has(issue.parent)) {
      nodeMap.get(issue.parent)!.children.push(node);
      continue;
    }

    // Fall back to dot notation hierarchy
    const parentId = getParentId(issue.id);
    if (parentId && nodeMap.has(parentId)) {
      nodeMap.get(parentId)!.children.push(node);
    } else {
      rootNodes.push(node);
    }
  }

  // Sort children at each level
  const sortNodes = (nodes: TreeNode[]): TreeNode[] => {
    return nodes
      .map((node) => ({
        ...node,
        children: sortNodes(node.children),
      }))
      .sort((a, b) => {
        // Sort by type (epics first), then by ID
        const typeOrder = { epic: 0, feature: 1, task: 2, bug: 3, chore: 4 };
        const aTypeOrder = typeOrder[a.issue.type] ?? 5;
        const bTypeOrder = typeOrder[b.issue.type] ?? 5;
        if (aTypeOrder !== bTypeOrder) return aTypeOrder - bTypeOrder;
        return a.issue.id.localeCompare(b.issue.id, undefined, { numeric: true });
      });
  };

  return sortNodes(rootNodes);
}

// Chevron icons as inline SVGs
function ChevronRight({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function ChevronDown({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

interface TreeNodeRowProps {
  node: TreeNode;
  expanded: Set<string>;
  onToggle: (id: string) => void;
  closedIds: Set<string>;
}

function TreeNodeRow({ node, expanded, onToggle, closedIds }: TreeNodeRowProps) {
  const { issue, children, depth } = node;
  const hasChildren = children.length > 0;
  const isExpanded = expanded.has(issue.id);

  const isBlocked = issue.blockedBy.some((dep) => !closedIds.has(dep));

  // Type-based colors
  const typeColors = {
    epic: 'text-purple-700 bg-purple-50 border-purple-200',
    feature: 'text-blue-700 bg-blue-50 border-blue-200',
    task: 'text-gray-700 bg-gray-50 border-gray-200',
    bug: 'text-red-700 bg-red-50 border-red-200',
    chore: 'text-gray-600 bg-gray-50 border-gray-200',
  };

  // Status indicator colors
  const statusIndicatorColors = {
    open: 'bg-blue-500',
    in_progress: 'bg-yellow-500',
    closed: 'bg-green-500',
  };

  // Background colors for type badges
  const typeBadgeColors = {
    epic: 'bg-purple-100 text-purple-700',
    feature: 'bg-blue-100 text-blue-700',
    task: 'bg-gray-100 text-gray-700',
    bug: 'bg-red-100 text-red-700',
    chore: 'bg-gray-100 text-gray-600',
  };

  const statusBadgeColors = {
    open: 'bg-blue-100 text-blue-700',
    in_progress: 'bg-yellow-100 text-yellow-700',
    closed: 'bg-green-100 text-green-700',
  };

  const rowClasses = [
    'flex items-center py-2 px-2 rounded-lg transition-colors',
    typeColors[issue.type] || typeColors.task,
    isBlocked ? 'ring-2 ring-red-400' : '',
    'hover:opacity-80',
  ].join(' ');

  const indentPadding = depth * 24;

  return (
    <div>
      <div
        className={rowClasses}
        style={{ marginLeft: `${indentPadding}px` }}
      >
        {/* Expand/Collapse toggle */}
        <button
          onClick={() => hasChildren && onToggle(issue.id)}
          className={`w-6 h-6 flex items-center justify-center shrink-0 ${
            hasChildren ? 'cursor-pointer hover:bg-black/10 rounded' : 'cursor-default'
          }`}
          disabled={!hasChildren}
          aria-label={hasChildren ? (isExpanded ? 'Collapse' : 'Expand') : undefined}
        >
          {hasChildren ? (
            isExpanded ? (
              <ChevronDown className="text-current" />
            ) : (
              <ChevronRight className="text-current" />
            )
          ) : (
            <span className="w-4 h-4" />
          )}
        </button>

        {/* Status indicator dot */}
        <div
          className={`w-2.5 h-2.5 rounded-full shrink-0 mx-2 ${statusIndicatorColors[issue.status]}`}
          title={issue.status.replace('_', ' ')}
        />

        {/* Issue ID */}
        <span className="font-mono text-xs shrink-0 opacity-70 mr-2">
          {issue.id}
        </span>

        {/* Title */}
        <span className="flex-1 truncate font-medium text-sm">
          {issue.title}
        </span>

        {/* Badges */}
        <div className="flex items-center gap-1.5 ml-2 shrink-0">
          {isBlocked && (
            <span className="text-xs px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-medium">
              blocked
            </span>
          )}
          <span className={`text-xs px-1.5 py-0.5 rounded ${typeBadgeColors[issue.type] || typeBadgeColors.task}`}>
            {issue.type}
          </span>
          <span className={`text-xs px-1.5 py-0.5 rounded ${statusBadgeColors[issue.status]}`}>
            {issue.status.replace('_', ' ')}
          </span>
        </div>
      </div>

      {/* Render children if expanded */}
      {hasChildren && isExpanded && (
        <div className="mt-1 space-y-1">
          {children.map((child) => (
            <TreeNodeRow
              key={child.issue.id}
              node={child}
              expanded={expanded}
              onToggle={onToggle}
              closedIds={closedIds}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function TreeView({ issues }: TreeViewProps) {
  // Build tree structure
  const tree = useMemo(() => buildTree(issues), [issues]);

  // Track expanded nodes - default to expanding root nodes (epics)
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    for (const node of tree) {
      if (node.issue.type === 'epic' || node.children.length > 0) {
        initial.add(node.issue.id);
      }
    }
    return initial;
  });

  // Track closed issue IDs for blocked calculation
  const closedIds = useMemo(
    () => new Set(issues.filter((i) => i.status === 'closed').map((i) => i.id)),
    [issues]
  );

  const handleToggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Expand/collapse all controls
  const expandAll = () => {
    const allIds = new Set<string>();
    const collect = (nodes: TreeNode[]) => {
      for (const node of nodes) {
        if (node.children.length > 0) {
          allIds.add(node.issue.id);
          collect(node.children);
        }
      }
    };
    collect(tree);
    setExpanded(allIds);
  };

  const collapseAll = () => {
    setExpanded(new Set());
  };

  if (tree.length === 0) {
    return (
      <div className="text-center py-8 text-gray-600">
        No issues to display.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex gap-2 justify-end">
        <button
          onClick={expandAll}
          className="text-xs px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
        >
          Expand All
        </button>
        <button
          onClick={collapseAll}
          className="text-xs px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
        >
          Collapse All
        </button>
      </div>

      {/* Tree */}
      <div className="space-y-1">
        {tree.map((node) => (
          <TreeNodeRow
            key={node.issue.id}
            node={node}
            expanded={expanded}
            onToggle={handleToggle}
            closedIds={closedIds}
          />
        ))}
      </div>

      {/* Legend */}
      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="text-xs text-gray-500 mb-2">Legend</div>
        <div className="flex flex-wrap gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-600">Type:</span>
            <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">epic</span>
            <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">feature</span>
            <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-700">task</span>
            <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700">bug</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-600">Status:</span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              open
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-yellow-500" />
              in progress
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-green-500" />
              closed
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded ring-2 ring-red-400 bg-gray-100 text-gray-700">blocked</span>
            <span className="text-gray-500">= has unresolved blockers</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TreeView;
