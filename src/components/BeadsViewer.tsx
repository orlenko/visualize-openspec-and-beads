'use client';

import { useState } from 'react';
import { BeadsProject, BeadsIssue, Capability } from '@/lib/types';
import { getIssueSpecRefs } from '@/lib/linking';
import { DependencyGraph } from './DependencyGraph';
import { TreeView } from './TreeView';

interface BeadsViewerProps {
  beads: BeadsProject;
  capabilities?: Capability[];
}

export function BeadsViewer({ beads, capabilities = [] }: BeadsViewerProps) {
  const [activeTab, setActiveTab] = useState<'list' | 'tree' | 'graph'>('list');
  const [filter, setFilter] = useState<'all' | 'open' | 'in_progress' | 'blocked' | 'closed'>('all');
  const [expandedIssue, setExpandedIssue] = useState<string | null>(null);

  const closedIds = new Set(
    beads.issues.filter((i) => i.status === 'closed').map((i) => i.id)
  );

  const isBlocked = (issue: BeadsIssue) =>
    issue.blockedBy.some((dep) => !closedIds.has(dep));

  const filteredIssues = beads.issues.filter((issue) => {
    if (filter === 'all') return true;
    if (filter === 'open') return issue.status === 'open' && !isBlocked(issue);
    if (filter === 'in_progress') return issue.status === 'in_progress';
    if (filter === 'blocked') return isBlocked(issue) && issue.status !== 'closed';
    if (filter === 'closed') return issue.status === 'closed';
    return true;
  });

  // Group by parent/epic
  const epics = beads.issues.filter((i) => {
    if (i.type !== 'epic') return false;
    if (filter === 'all') return true;
    if (filter === 'closed') return i.status === 'closed';
    return i.status !== 'closed';
  });
  const issuesByParent = new Map<string | undefined, BeadsIssue[]>();
  for (const issue of filteredIssues) {
    if (issue.type === 'epic') continue;
    const parent = issue.parent || undefined;
    if (!issuesByParent.has(parent)) {
      issuesByParent.set(parent, []);
    }
    issuesByParent.get(parent)!.push(issue);
  }

  return (
    <div>
      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <StatCard label="Open" value={beads.stats.open} color="blue" />
        <StatCard label="In Progress" value={beads.stats.inProgress} color="yellow" />
        <StatCard label="Blocked" value={beads.stats.blocked} color="red" />
        <StatCard label="Closed" value={beads.stats.closed} color="green" />
      </div>

      {/* Tabs */}
      <div className="flex border-b mb-4">
        <button
          onClick={() => setActiveTab('list')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'list'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          List
        </button>
        <button
          onClick={() => setActiveTab('tree')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'tree'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          Tree
        </button>
        <button
          onClick={() => setActiveTab('graph')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'graph'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          Graph
        </button>
      </div>

      {activeTab === 'graph' && (
        <DependencyGraph issues={beads.issues} />
      )}

      {/* Filters - visible for list and tree tabs */}
      {(activeTab === 'list' || activeTab === 'tree') && (
        <div className="flex gap-2 mb-4">
          {(['all', 'open', 'in_progress', 'blocked', 'closed'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1 rounded text-sm ${
                filter === f
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {f === 'in_progress' ? 'In Progress' : f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      )}

      {activeTab === 'tree' && (
        <TreeView issues={filteredIssues} />
      )}

      {activeTab === 'list' && (
        <>
          {/* Issues grouped by epic */}
      <div className="space-y-4">
        {epics.map((epic) => {
          const children = issuesByParent.get(epic.id) || [];
          if (children.length === 0 && filter !== 'all') return null;

          return (
            <div key={epic.id} className="border rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-purple-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-purple-600 font-medium">{epic.id}</span>
                  <span className="font-medium">{epic.title}</span>
                </div>
                <span className="text-sm text-gray-600">
                  {children.length} issue{children.length !== 1 ? 's' : ''}
                </span>
              </div>
              {children.length > 0 && (
                <div className="divide-y">
                  {children.map((issue) => (
                    <IssueRow
                      key={issue.id}
                      issue={issue}
                      isBlocked={isBlocked(issue)}
                      expanded={expandedIssue === issue.id}
                      onToggle={() =>
                        setExpandedIssue(expandedIssue === issue.id ? null : issue.id)
                      }
                      allIssues={beads.issues}
                      capabilities={capabilities}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* Orphan issues (no parent) */}
        {(issuesByParent.get(undefined) || []).length > 0 && (
          <div className="border rounded-lg overflow-hidden">
            <div className="px-4 py-3 bg-gray-50">
              <span className="font-medium text-gray-600">Other Issues</span>
            </div>
            <div className="divide-y">
              {(issuesByParent.get(undefined) || []).map((issue) => (
                <IssueRow
                  key={issue.id}
                  issue={issue}
                  isBlocked={isBlocked(issue)}
                  expanded={expandedIssue === issue.id}
                  onToggle={() =>
                    setExpandedIssue(expandedIssue === issue.id ? null : issue.id)
                  }
                  allIssues={beads.issues}
                      capabilities={capabilities}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {filteredIssues.length === 0 && (
        <p className="text-gray-600 text-center py-8">No issues match the current filter.</p>
      )}
        </>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: 'blue' | 'yellow' | 'red' | 'green';
}) {
  const colors = {
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    yellow: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    green: 'bg-green-50 text-green-700 border-green-200',
  };

  return (
    <div className={`rounded-lg border p-4 ${colors[color]}`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm opacity-80">{label}</div>
    </div>
  );
}

function IssueRow({
  issue,
  isBlocked,
  expanded,
  onToggle,
  allIssues,
  capabilities,
}: {
  issue: BeadsIssue;
  isBlocked: boolean;
  expanded: boolean;
  onToggle: () => void;
  allIssues: BeadsIssue[];
  capabilities: Capability[];
}) {
  const specRefs = getIssueSpecRefs(issue, capabilities);

  const statusColors = {
    open: 'bg-blue-100 text-blue-700',
    in_progress: 'bg-yellow-100 text-yellow-700',
    closed: 'bg-green-100 text-green-700',
  };

  const typeColors = {
    task: 'bg-gray-100 text-gray-700',
    bug: 'bg-red-100 text-red-700',
    feature: 'bg-purple-100 text-purple-700',
    epic: 'bg-purple-100 text-purple-700',
    chore: 'bg-gray-100 text-gray-600',
  };

  const priorityLabels = ['P0', 'P1', 'P2', 'P3', 'P4'];

  return (
    <div>
      <button
        onClick={onToggle}
        className="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-xs font-mono text-gray-600 shrink-0">{issue.id}</span>
            <span className="truncate">{issue.title}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-2">
            {isBlocked && (
              <span className="text-xs px-1.5 py-0.5 bg-red-100 text-red-700 rounded">
                blocked
              </span>
            )}
            <span className={`text-xs px-1.5 py-0.5 rounded ${typeColors[issue.type] || typeColors.task}`}>
              {issue.type}
            </span>
            <span className={`text-xs px-1.5 py-0.5 rounded ${statusColors[issue.status]}`}>
              {issue.status.replace('_', ' ')}
            </span>
            <span className="text-xs text-gray-600">{priorityLabels[issue.priority] || 'P2'}</span>
          </div>
        </div>
      </button>

      {expanded && (
        <div className="px-4 py-3 bg-gray-50 border-t space-y-3">
          {issue.description && (
            <div>
              <h4 className="text-xs font-medium text-gray-600 mb-1">Description</h4>
              <p className="text-sm">{issue.description}</p>
            </div>
          )}

          {specRefs.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-gray-600 mb-1">Related Specs</h4>
              <div className="flex flex-wrap gap-1">
                {specRefs.map((ref, idx) => (
                  <span
                    key={idx}
                    className="text-xs px-2 py-0.5 bg-purple-100 text-purple-700 rounded"
                  >
                    {ref.capability.name}
                    {ref.requirement && ` / ${ref.requirement.name}`}
                  </span>
                ))}
              </div>
            </div>
          )}

          {issue.blockedBy.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-gray-600 mb-1">Blocked By</h4>
              <div className="flex flex-wrap gap-1">
                {issue.blockedBy.map((depId) => {
                  const dep = allIssues.find((i) => i.id === depId);
                  const isClosed = dep?.status === 'closed';
                  return (
                    <span
                      key={depId}
                      className={`text-xs px-2 py-0.5 rounded ${
                        isClosed
                          ? 'bg-green-100 text-green-700 line-through'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {depId}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {issue.labels.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-gray-600 mb-1">Labels</h4>
              <div className="flex flex-wrap gap-1">
                {issue.labels.map((label) => (
                  <span
                    key={label}
                    className="text-xs px-2 py-0.5 bg-gray-200 text-gray-700 rounded"
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
