/**
 * Client-safe graph utilities for dependency visualization.
 * This module contains only browser-compatible code (no Node.js fs/path).
 */

import { BeadsIssue, BeadsGraph, GraphNode, GraphEdge } from './types';

/**
 * Converts parsed beads issues into graph format for visualization.
 * Creates nodes for each issue and edges for blocking dependencies.
 *
 * @param issues - Array of parsed BeadsIssue objects
 * @returns BeadsGraph with nodes and edges for dependency visualization
 */
export function convertIssuesToGraph(issues: BeadsIssue[]): BeadsGraph {
  // Build a set of closed issue IDs for blocked status calculation
  const closedIds = new Set(
    issues.filter((i) => i.status === 'closed').map((i) => i.id)
  );

  // Build a set of valid issue IDs for edge validation
  const validIds = new Set(issues.map((i) => i.id));

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  for (const issue of issues) {
    // Determine if issue is blocked (has unclosed dependencies)
    const isBlocked = issue.blockedBy.some((dep) => !closedIds.has(dep));

    // Map issue type to graph node type (handle 'chore' as 'task')
    const nodeType: GraphNode['type'] =
      issue.type === 'chore' ? 'task' : (issue.type as GraphNode['type']);

    const node: GraphNode = {
      id: issue.id,
      type: nodeType,
      title: issue.title,
      status: issue.status,
      isBlocked,
    };

    // Add parent reference if present
    if (issue.parent) {
      node.parentId = issue.parent;
    }

    nodes.push(node);

    // Create edges for blocking dependencies
    // Edge direction: source (blocker) -> target (blocked)
    for (const blockerId of issue.blockedBy) {
      // Only create edge if the blocking issue exists in our dataset
      if (validIds.has(blockerId)) {
        const edge: GraphEdge = {
          id: `${blockerId}->${issue.id}`,
          source: blockerId,
          target: issue.id,
        };
        edges.push(edge);
      }
    }
  }

  return { nodes, edges };
}
