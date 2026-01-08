'use client';

import { Project } from '@/lib/types';

interface ProjectListProps {
  projects: Project[];
  selectedId: string | null;
  onSelect: (project: Project) => void;
}

export function ProjectList({ projects, selectedId, onSelect }: ProjectListProps) {
  return (
    <div className="space-y-1">
      <h2 className="px-3 py-2 text-sm font-semibold text-gray-600 uppercase tracking-wider">
        Projects
      </h2>
      {projects.length === 0 ? (
        <p className="px-3 py-2 text-sm text-gray-500">No projects found</p>
      ) : (
        projects.map((project) => (
          <button
            key={project.id}
            onClick={() => onSelect(project)}
            className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
              selectedId === project.id
                ? 'bg-blue-100 text-blue-800'
                : 'hover:bg-gray-100 text-gray-700'
            }`}
          >
            <div className="font-medium truncate">{project.name}</div>
            <div className="flex gap-2 mt-1">
              {project.hasOpenSpec && (
                <span className="text-xs px-1.5 py-0.5 bg-purple-100 text-purple-700 rounded">
                  OpenSpec
                </span>
              )}
              {project.hasBeads && (
                <span className="text-xs px-1.5 py-0.5 bg-green-100 text-green-700 rounded">
                  Beads
                </span>
              )}
            </div>
          </button>
        ))
      )}
    </div>
  );
}
