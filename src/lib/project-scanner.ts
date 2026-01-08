import * as fs from 'fs';
import * as path from 'path';
import { Project, ProjectData } from './types';
import { parseOpenSpec } from './openspec-parser';
import { parseBeads } from './beads-parser';

function getDefaultScanPaths(): string[] {
  const paths: string[] = [];

  // Use PROJECTS_ROOT or PROJECT_ROOT env var if set (for Docker deployment)
  if (process.env.PROJECTS_ROOT) {
    paths.push(process.env.PROJECTS_ROOT);
  }
  if (process.env.PROJECT_ROOT) {
    paths.push(process.env.PROJECT_ROOT);
  }

  // Scan current directory and ancestors up to 3 levels
  let current = process.cwd();
  for (let i = 0; i < 4; i++) {
    paths.push(current);
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }

  return paths;
}

export function scanForProjects(basePaths?: string[]): Project[] {
  const paths = basePaths || getDefaultScanPaths();
  const projects: Project[] = [];
  const seen = new Set<string>();

  for (const basePath of paths) {
    const resolved = path.resolve(basePath);
    if (seen.has(resolved)) continue;
    seen.add(resolved);

    // Check if this path itself is a project
    if (isProject(resolved)) {
      projects.push(createProject(resolved));
    }

    // Check subdirectories
    if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
      try {
        const entries = fs.readdirSync(resolved, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isDirectory() && !entry.name.startsWith('.')) {
            const subPath = path.join(resolved, entry.name);
            if (!seen.has(subPath) && isProject(subPath)) {
              seen.add(subPath);
              projects.push(createProject(subPath));
            }
          }
        }
      } catch (e) {
        // Skip inaccessible directories
      }
    }
  }

  return projects;
}

function isProject(dir: string): boolean {
  const hasOpenSpec = fs.existsSync(path.join(dir, 'openspec'));
  const hasBeads = fs.existsSync(path.join(dir, '.beads'));
  return hasOpenSpec || hasBeads;
}

function createProject(projectPath: string): Project {
  const hasOpenSpec = fs.existsSync(path.join(projectPath, 'openspec'));
  const hasBeads = fs.existsSync(path.join(projectPath, '.beads'));

  // Try to get project name from openspec/project.md
  let name = path.basename(projectPath);
  if (hasOpenSpec) {
    const projectMdPath = path.join(projectPath, 'openspec', 'project.md');
    if (fs.existsSync(projectMdPath)) {
      const content = fs.readFileSync(projectMdPath, 'utf-8');
      const match = content.match(/^\*\*(.+?)\*\*/m) || content.match(/^#\s*(.+)/m);
      if (match) {
        name = match[1].trim();
      }
    }
  }

  return {
    id: Buffer.from(projectPath).toString('base64url'),
    name,
    path: projectPath,
    hasOpenSpec,
    hasBeads,
  };
}

export function getProjectData(projectPath: string): ProjectData {
  const project = createProject(projectPath);
  const openspec = parseOpenSpec(projectPath) || undefined;
  const beads = parseBeads(projectPath) || undefined;

  return { project, openspec, beads };
}

export function getProjectById(id: string): string | null {
  try {
    return Buffer.from(id, 'base64url').toString('utf-8');
  } catch {
    return null;
  }
}
