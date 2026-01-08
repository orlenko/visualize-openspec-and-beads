'use client';

import { useState, useEffect, useCallback } from 'react';
import { Project, ProjectData } from '@/lib/types';
import { ProjectList } from '@/components/ProjectList';
import { SpecViewer } from '@/components/SpecViewer';
import { BeadsViewer } from '@/components/BeadsViewer';

export default function Dashboard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [projectData, setProjectData] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [activeView, setActiveView] = useState<'specs' | 'beads' | 'overview'>('overview');

  // Load projects on mount
  useEffect(() => {
    fetch('/api/projects')
      .then((res) => res.json())
      .then((data) => {
        setProjects(data.projects || []);
        setLoading(false);
        // Auto-select first project
        if (data.projects?.length > 0) {
          setSelectedProject(data.projects[0]);
        }
      })
      .catch((err) => {
        console.error('Failed to load projects:', err);
        setLoading(false);
      });
  }, []);

  // Load project data when selection changes
  const loadProjectData = useCallback(async () => {
    if (!selectedProject) return;

    try {
      const res = await fetch(`/api/projects?id=${selectedProject.id}`);
      const data = await res.json();
      setProjectData(data);
      setLastUpdate(new Date());
    } catch (err) {
      console.error('Failed to load project data:', err);
    }
  }, [selectedProject]);

  useEffect(() => {
    loadProjectData();
  }, [loadProjectData]);

  // SSE for live updates
  useEffect(() => {
    if (!selectedProject || !autoRefresh) return;

    const eventSource = new EventSource(`/api/events?id=${selectedProject.id}`);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'change' || data.type === 'add' || data.type === 'unlink') {
          // Debounce reloads
          loadProjectData();
        }
      } catch (e) {
        // Ignore parse errors
      }
    };

    eventSource.onerror = () => {
      // Reconnect will happen automatically
    };

    return () => {
      eventSource.close();
    };
  }, [selectedProject, autoRefresh, loadProjectData]);

  const handleProjectSelect = (project: Project) => {
    setSelectedProject(project);
    setProjectData(null);
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r flex flex-col">
        <div className="p-4 border-b">
          <h1 className="text-lg font-bold text-gray-800">Project Status</h1>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {loading ? (
            <p className="px-3 py-2 text-sm text-gray-500">Loading...</p>
          ) : (
            <ProjectList
              projects={projects}
              selectedId={selectedProject?.id || null}
              onSelect={handleProjectSelect}
            />
          )}
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white border-b px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-800">
              {selectedProject?.name || 'Select a Project'}
            </h2>
            {lastUpdate && (
              <p className="text-xs text-gray-500">
                Last updated: {lastUpdate.toLocaleTimeString()}
              </p>
            )}
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={loadProjectData}
              className="px-3 py-1.5 bg-gray-200 hover:bg-gray-300 rounded text-sm font-medium text-gray-700 transition-colors"
            >
              Refresh
            </button>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded"
              />
              Auto-refresh
            </label>
          </div>
        </header>

        {/* View tabs */}
        {selectedProject && (
          <div className="bg-white border-b px-6">
            <div className="flex gap-1">
              <TabButton
                active={activeView === 'overview'}
                onClick={() => setActiveView('overview')}
              >
                Overview
              </TabButton>
              {projectData?.openspec && (
                <TabButton
                  active={activeView === 'specs'}
                  onClick={() => setActiveView('specs')}
                >
                  Specifications
                </TabButton>
              )}
              {projectData?.beads && (
                <TabButton
                  active={activeView === 'beads'}
                  onClick={() => setActiveView('beads')}
                >
                  Issues
                </TabButton>
              )}
            </div>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {!selectedProject ? (
            <div className="flex items-center justify-center h-full text-gray-500">
              Select a project from the sidebar
            </div>
          ) : !projectData ? (
            <div className="flex items-center justify-center h-full text-gray-500">
              Loading project data...
            </div>
          ) : (
            <>
              {activeView === 'overview' && (
                <OverviewPanel data={projectData} />
              )}
              {activeView === 'specs' && projectData.openspec && (
                <SpecViewer
                  openspec={projectData.openspec}
                  issues={projectData.beads?.issues}
                />
              )}
              {activeView === 'beads' && projectData.beads && (
                <BeadsViewer
                  beads={projectData.beads}
                  capabilities={projectData.openspec?.capabilities}
                />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
        active
          ? 'border-blue-600 text-blue-700'
          : 'border-transparent text-gray-600 hover:text-gray-800'
      }`}
    >
      {children}
    </button>
  );
}

function OverviewPanel({ data }: { data: ProjectData }) {
  const { openspec, beads } = data;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* OpenSpec Summary */}
      {openspec && (
        <div className="bg-white rounded-lg border p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span className="w-3 h-3 bg-purple-500 rounded-full"></span>
            OpenSpec
          </h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Capabilities</span>
              <span className="font-medium">{openspec.capabilities.length}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Requirements</span>
              <span className="font-medium">
                {openspec.capabilities.reduce(
                  (sum, c) => sum + c.requirements.length,
                  0
                )}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Active Changes</span>
              <span className="font-medium">{openspec.changes.length}</span>
            </div>
            {openspec.changes.length > 0 && (
              <div className="pt-2 border-t">
                <h4 className="text-sm font-medium text-gray-600 mb-2">
                  Active Changes
                </h4>
                {openspec.changes.map((change) => (
                  <div
                    key={change.id}
                    className="flex items-center justify-between py-1"
                  >
                    <span className="text-sm">{change.id}</span>
                    <span className="text-xs text-gray-600">
                      {change.tasksCompleted}/{change.tasksTotal} tasks
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Beads Summary */}
      {beads && (
        <div className="bg-white rounded-lg border p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span className="w-3 h-3 bg-green-500 rounded-full"></span>
            Beads Issues
          </h3>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-blue-50 rounded-lg p-3">
                <div className="text-2xl font-bold text-blue-700">
                  {beads.stats.open}
                </div>
                <div className="text-sm text-blue-600">Open</div>
              </div>
              <div className="bg-yellow-50 rounded-lg p-3">
                <div className="text-2xl font-bold text-yellow-700">
                  {beads.stats.inProgress}
                </div>
                <div className="text-sm text-yellow-600">In Progress</div>
              </div>
              <div className="bg-red-50 rounded-lg p-3">
                <div className="text-2xl font-bold text-red-700">
                  {beads.stats.blocked}
                </div>
                <div className="text-sm text-red-600">Blocked</div>
              </div>
              <div className="bg-green-50 rounded-lg p-3">
                <div className="text-2xl font-bold text-green-700">
                  {beads.stats.closed}
                </div>
                <div className="text-sm text-green-600">Closed</div>
              </div>
            </div>
            {Object.keys(beads.stats.byType).length > 0 && (
              <div className="pt-2 border-t">
                <h4 className="text-sm font-medium text-gray-600 mb-2">
                  By Type
                </h4>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(beads.stats.byType).map(([type, count]) => (
                    <span
                      key={type}
                      className="text-xs px-2 py-1 bg-gray-200 text-gray-700 rounded"
                    >
                      {type}: {count}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Activity - placeholder for future */}
      <div className="bg-white rounded-lg border p-6 lg:col-span-2">
        <h3 className="text-lg font-semibold mb-4">Project Path</h3>
        <code className="text-sm bg-gray-100 px-3 py-2 rounded block overflow-x-auto">
          {data.project.path}
        </code>
      </div>
    </div>
  );
}
