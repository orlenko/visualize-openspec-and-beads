'use client';

import { useState, useMemo } from 'react';
import { OpenSpecProject, Capability, Requirement, Change, BeadsIssue } from '@/lib/types';
import { linkCapabilities, LinkedCapability, LinkedRequirement } from '@/lib/linking';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface SpecViewerProps {
  openspec: OpenSpecProject;
  issues?: BeadsIssue[];
}

export function SpecViewer({ openspec, issues = [] }: SpecViewerProps) {
  const [expandedCaps, setExpandedCaps] = useState<Set<string>>(new Set());
  const [expandedReqs, setExpandedReqs] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<'specs' | 'changes' | 'project'>('specs');

  // Link capabilities with issues
  const linkedCapabilities = useMemo(
    () => linkCapabilities(openspec.capabilities, issues),
    [openspec.capabilities, issues]
  );

  const toggleCap = (id: string) => {
    const next = new Set(expandedCaps);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedCaps(next);
  };

  const toggleReq = (id: string) => {
    const next = new Set(expandedReqs);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedReqs(next);
  };

  return (
    <div>
      <div className="flex border-b mb-4">
        <button
          onClick={() => setActiveTab('specs')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'specs'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          Specs ({openspec.capabilities.length})
        </button>
        <button
          onClick={() => setActiveTab('changes')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'changes'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          Changes ({openspec.changes.length})
        </button>
        {openspec.projectMd && (
          <button
            onClick={() => setActiveTab('project')}
            className={`px-4 py-2 font-medium ${
              activeTab === 'project'
                ? 'border-b-2 border-blue-500 text-blue-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            Project
          </button>
        )}
      </div>

      {activeTab === 'specs' && (
        <div className="space-y-2">
          {linkedCapabilities.length === 0 ? (
            <p className="text-gray-600">No specifications defined yet.</p>
          ) : (
            linkedCapabilities.map((cap) => (
              <CapabilityCard
                key={cap.id}
                capability={cap}
                expanded={expandedCaps.has(cap.id)}
                onToggle={() => toggleCap(cap.id)}
                expandedReqs={expandedReqs}
                onToggleReq={toggleReq}
              />
            ))
          )}
        </div>
      )}

      {activeTab === 'changes' && (
        <div className="space-y-4">
          {openspec.changes.length === 0 ? (
            <p className="text-gray-600">No active changes.</p>
          ) : (
            openspec.changes.map((change) => (
              <ChangeCard key={change.id} change={change} />
            ))
          )}
        </div>
      )}

      {activeTab === 'project' && openspec.projectMd && (
        <div className="prose prose-sm max-w-none">
          <Markdown remarkPlugins={[remarkGfm]}>{openspec.projectMd}</Markdown>
        </div>
      )}
    </div>
  );
}

function CapabilityCard({
  capability,
  expanded,
  onToggle,
  expandedReqs,
  onToggleReq,
}: {
  capability: LinkedCapability;
  expanded: boolean;
  onToggle: () => void;
  expandedReqs: Set<string>;
  onToggleReq: (id: string) => void;
}) {
  const { overallProgress } = capability;
  const hasProgress = overallProgress.total > 0;

  return (
    <div className="border rounded-lg overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className={`transform transition-transform ${expanded ? 'rotate-90' : ''}`}>
            ▶
          </span>
          <span className="font-medium">{capability.name}</span>
          {capability.hasDesign && (
            <span className="text-xs px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded">
              design
            </span>
          )}
          {hasProgress && (
            <span className="text-xs px-1.5 py-0.5 bg-green-100 text-green-700 rounded">
              {overallProgress.closed}/{overallProgress.total} done
            </span>
          )}
        </div>
        <span className="text-sm text-gray-600">
          {capability.requirements.length} requirement{capability.requirements.length !== 1 ? 's' : ''}
        </span>
      </button>

      {expanded && (
        <div className="border-t divide-y">
          {capability.requirements.map((req) => (
            <RequirementCard
              key={req.id}
              requirement={req}
              capId={capability.id}
              expanded={expandedReqs.has(`${capability.id}/${req.id}`)}
              onToggle={() => onToggleReq(`${capability.id}/${req.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function RequirementCard({
  requirement,
  capId,
  expanded,
  onToggle,
}: {
  requirement: LinkedRequirement;
  capId: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const { progress, linkedIssues } = requirement;
  const hasIssues = linkedIssues.length > 0;

  return (
    <div>
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-2 hover:bg-gray-50 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <span className={`text-xs transform transition-transform ${expanded ? 'rotate-90' : ''}`}>
            ▶
          </span>
          <span>{requirement.name}</span>
          {hasIssues && (
            <span
              className={`text-xs px-1.5 py-0.5 rounded ${
                progress.closed === progress.total
                  ? 'bg-green-100 text-green-700'
                  : progress.inProgress > 0
                  ? 'bg-yellow-100 text-yellow-700'
                  : 'bg-blue-100 text-blue-700'
              }`}
            >
              {progress.closed}/{progress.total}
            </span>
          )}
        </div>
        <span className="text-xs text-gray-600">
          {requirement.scenarios.length} scenario{requirement.scenarios.length !== 1 ? 's' : ''}
        </span>
      </button>

      {expanded && (
        <div className="px-4 py-3 bg-gray-50 border-t">
          {requirement.content && (
            <p className="text-sm text-gray-700 mb-3">{requirement.content}</p>
          )}

          {/* Linked Issues */}
          {hasIssues && (
            <div className="mb-3 p-2 bg-white rounded border">
              <h5 className="text-xs font-medium text-gray-600 mb-2">Linked Issues</h5>
              <div className="space-y-1">
                {linkedIssues.map((issue) => (
                  <div
                    key={issue.id}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="font-mono text-gray-600">{issue.id}</span>
                    <div className="flex items-center gap-2">
                      <span className="truncate max-w-48">{issue.title}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded ${
                          issue.status === 'closed'
                            ? 'bg-green-100 text-green-700'
                            : issue.status === 'in_progress'
                            ? 'bg-yellow-100 text-yellow-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {issue.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {requirement.scenarios.map((scenario, idx) => (
            <div key={idx} className="mb-2 last:mb-0">
              <div className="text-sm font-medium text-gray-600 mb-1">
                Scenario: {scenario.name}
              </div>
              <ul className="text-sm text-gray-600 space-y-0.5 pl-4">
                {scenario.conditions.map((cond, i) => (
                  <li key={i} className="font-mono text-xs">
                    {cond}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ChangeCard({ change }: { change: Change }) {
  const [expanded, setExpanded] = useState(false);
  const progress = change.tasksTotal > 0
    ? Math.round((change.tasksCompleted / change.tasksTotal) * 100)
    : 0;

  return (
    <div className="border rounded-lg overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left px-4 py-3 bg-orange-50 hover:bg-orange-100 transition-colors"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`transform transition-transform ${expanded ? 'rotate-90' : ''}`}>
              ▶
            </span>
            <span className="font-medium">{change.id}</span>
            {change.hasDesign && (
              <span className="text-xs px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded">
                design
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm text-gray-600">
              {change.tasksCompleted}/{change.tasksTotal} tasks
            </div>
            <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-green-500 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
        {change.proposal.title && (
          <p className="mt-1 text-sm text-gray-600 truncate">{change.proposal.title}</p>
        )}
      </button>

      {expanded && (
        <div className="px-4 py-3 border-t space-y-4 bg-white">
          {change.proposal.why && (
            <div>
              <h4 className="font-medium text-sm text-gray-600 mb-1">Why</h4>
              <p className="text-sm text-gray-800">{change.proposal.why}</p>
            </div>
          )}

          {change.proposal.whatChanges.length > 0 && (
            <div>
              <h4 className="font-medium text-sm text-gray-600 mb-1">Changes</h4>
              <ul className="text-sm text-gray-800 list-disc pl-4 space-y-0.5">
                {change.proposal.whatChanges.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {change.tasks.length > 0 && (
            <div>
              <h4 className="font-medium text-sm text-gray-600 mb-1">Tasks</h4>
              <ul className="text-sm space-y-0.5">
                {change.tasks.map((task, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className={task.completed ? 'text-green-600' : 'text-gray-500'}>
                      {task.completed ? '✓' : '○'}
                    </span>
                    <span className={task.completed ? 'line-through text-gray-500' : 'text-gray-800'}>
                      {task.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {change.deltas.length > 0 && (
            <div>
              <h4 className="font-medium text-sm text-gray-600 mb-1">Affected Specs</h4>
              <div className="flex flex-wrap gap-2">
                {change.deltas.map((delta) => (
                  <span
                    key={delta.capability}
                    className="text-xs px-2 py-1 bg-purple-100 text-purple-700 rounded"
                  >
                    {delta.capability}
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
