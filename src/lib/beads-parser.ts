import * as fs from 'fs';
import * as path from 'path';
import {
  BeadsProject,
  BeadsIssue,
  BeadsStats,
  BeadsGraph,
  GraphNode,
  GraphEdge,
} from './types';

export function parseBeads(projectPath: string): BeadsProject | null {
  const beadsPath = path.join(projectPath, '.beads');

  if (!fs.existsSync(beadsPath)) {
    return null;
  }

  const issues = parseIssues(beadsPath);
  const stats = calculateStats(issues);

  return { issues, stats };
}

function parseIssues(beadsPath: string): BeadsIssue[] {
  // Beads stores all issues in a single issues.jsonl file
  const issuesFile = path.join(beadsPath, 'issues.jsonl');

  if (!fs.existsSync(issuesFile)) {
    return [];
  }

  const issues: BeadsIssue[] = [];
  const content = fs.readFileSync(issuesFile, 'utf-8');
  const lines = content.split('\n').filter((l) => l.trim());

  for (const line of lines) {
    try {
      const data = JSON.parse(line);

      // Skip tombstoned (deleted) issues
      if (data.status === 'tombstone') {
        continue;
      }

      // Extract blocked-by IDs from dependencies array
      // Format: [{"issue_id":"KWA-2n9","depends_on_id":"KWA-e8o","type":"blocks",...}]
      const blockedBy: string[] = [];
      if (Array.isArray(data.dependencies)) {
        for (const dep of data.dependencies) {
          if (dep.depends_on_id) {
            blockedBy.push(dep.depends_on_id);
          }
        }
      }

      const issue: BeadsIssue = {
        id: data.id,
        title: data.title || '',
        status: data.status || 'open',
        type: data.issue_type || 'task',
        priority: data.priority ?? 2,
        description: data.description || '',
        dependencies: blockedBy,
        blockedBy: blockedBy,
        labels: data.labels || [],
        parent: data.parent,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };

      if (issue.id) {
        issues.push(issue);
      }
    } catch (e) {
      // Skip malformed lines
      continue;
    }
  }

  return issues;
}

function calculateStats(issues: BeadsIssue[]): BeadsStats {
  const stats: BeadsStats = {
    total: issues.length,
    open: 0,
    inProgress: 0,
    closed: 0,
    blocked: 0,
    byType: {},
  };

  const closedIds = new Set(
    issues.filter((i) => i.status === 'closed').map((i) => i.id)
  );

  for (const issue of issues) {
    // Count by status
    if (issue.status === 'open') stats.open++;
    else if (issue.status === 'in_progress') stats.inProgress++;
    else if (issue.status === 'closed') stats.closed++;

    // Count blocked (has unclosed dependencies)
    if (issue.blockedBy.some((dep) => !closedIds.has(dep))) {
      stats.blocked++;
    }

    // Count by type
    stats.byType[issue.type] = (stats.byType[issue.type] || 0) + 1;
  }

  return stats;
}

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
