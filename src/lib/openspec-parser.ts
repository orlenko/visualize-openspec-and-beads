import * as fs from 'fs';
import * as path from 'path';
import {
  OpenSpecProject,
  Capability,
  Requirement,
  Scenario,
  Change,
  TaskItem,
  SpecDelta,
} from './types';

export function parseOpenSpec(projectPath: string): OpenSpecProject | null {
  const openspecPath = path.join(projectPath, 'openspec');

  if (!fs.existsSync(openspecPath)) {
    return null;
  }

  const projectMdPath = path.join(openspecPath, 'project.md');
  const projectMd = fs.existsSync(projectMdPath)
    ? fs.readFileSync(projectMdPath, 'utf-8')
    : undefined;

  const capabilities = parseSpecs(path.join(openspecPath, 'specs'));
  const changes = parseChanges(path.join(openspecPath, 'changes'), false);
  const archivedChanges = parseChanges(
    path.join(openspecPath, 'changes', 'archive'),
    true
  );

  return {
    projectMd,
    capabilities,
    changes,
    archivedChanges,
  };
}

function parseSpecs(specsPath: string): Capability[] {
  if (!fs.existsSync(specsPath)) {
    return [];
  }

  const capabilities: Capability[] = [];
  const entries = fs.readdirSync(specsPath, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isDirectory()) {
      const capPath = path.join(specsPath, entry.name);
      const specFile = path.join(capPath, 'spec.md');
      const designFile = path.join(capPath, 'design.md');

      if (fs.existsSync(specFile)) {
        const content = fs.readFileSync(specFile, 'utf-8');
        const requirements = parseRequirements(content);

        capabilities.push({
          id: entry.name,
          name: formatName(entry.name),
          path: capPath,
          requirements,
          hasDesign: fs.existsSync(designFile),
        });
      }
    }
  }

  return capabilities;
}

function parseChanges(changesPath: string, isArchived: boolean): Change[] {
  if (!fs.existsSync(changesPath)) {
    return [];
  }

  const changes: Change[] = [];
  const entries = fs.readdirSync(changesPath, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isDirectory() && entry.name !== 'archive') {
      const changePath = path.join(changesPath, entry.name);
      const change = parseChange(changePath, entry.name, isArchived);
      if (change) {
        changes.push(change);
      }
    }
  }

  return changes;
}

function parseChange(
  changePath: string,
  id: string,
  isArchived: boolean
): Change | null {
  const proposalPath = path.join(changePath, 'proposal.md');
  const tasksPath = path.join(changePath, 'tasks.md');
  const designPath = path.join(changePath, 'design.md');

  if (!fs.existsSync(proposalPath)) {
    return null;
  }

  const proposalContent = fs.readFileSync(proposalPath, 'utf-8');
  const proposal = parseProposal(proposalContent);

  let tasks: TaskItem[] = [];
  let tasksCompleted = 0;
  let tasksTotal = 0;

  if (fs.existsSync(tasksPath)) {
    const tasksContent = fs.readFileSync(tasksPath, 'utf-8');
    tasks = parseTasks(tasksContent);
    tasksCompleted = tasks.filter((t) => t.completed).length;
    tasksTotal = tasks.length;
  }

  const deltas = parseDeltas(path.join(changePath, 'specs'));

  return {
    id,
    path: changePath,
    proposal,
    tasks,
    tasksCompleted,
    tasksTotal,
    deltas,
    hasDesign: fs.existsSync(designPath),
    isArchived,
  };
}

function parseProposal(content: string): Change['proposal'] {
  const lines = content.split('\n');
  let title = '';
  let why = '';
  let whatChanges: string[] = [];
  let impact: string[] = [];

  let currentSection = '';

  for (const line of lines) {
    if (line.startsWith('# Change:') || line.startsWith('# ')) {
      title = line.replace(/^#\s*(Change:\s*)?/, '').trim();
    } else if (line.match(/^##\s*Why/i)) {
      currentSection = 'why';
    } else if (line.match(/^##\s*What\s*Changes?/i)) {
      currentSection = 'what';
    } else if (line.match(/^##\s*Impact/i)) {
      currentSection = 'impact';
    } else if (line.startsWith('## ')) {
      currentSection = '';
    } else if (line.trim()) {
      if (currentSection === 'why') {
        why += (why ? '\n' : '') + line;
      } else if (currentSection === 'what' && line.startsWith('- ')) {
        whatChanges.push(line.slice(2).trim());
      } else if (currentSection === 'impact' && line.startsWith('- ')) {
        impact.push(line.slice(2).trim());
      }
    }
  }

  return { title, why: why.trim(), whatChanges, impact };
}

function parseTasks(content: string): TaskItem[] {
  const tasks: TaskItem[] = [];
  const lines = content.split('\n');

  for (const line of lines) {
    const match = line.match(/^(\s*)- \[([ xX])\]\s*(.+)$/);
    if (match) {
      const indent = match[1].length;
      const completed = match[2].toLowerCase() === 'x';
      const text = match[3].trim();
      tasks.push({ text, completed, indent });
    }
  }

  return tasks;
}

function parseDeltas(specsPath: string): SpecDelta[] {
  if (!fs.existsSync(specsPath)) {
    return [];
  }

  const deltas: SpecDelta[] = [];
  const entries = fs.readdirSync(specsPath, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isDirectory()) {
      const specFile = path.join(specsPath, entry.name, 'spec.md');
      if (fs.existsSync(specFile)) {
        const content = fs.readFileSync(specFile, 'utf-8');
        const operations = parseDeltaOperations(content);
        if (operations.length > 0) {
          deltas.push({
            capability: entry.name,
            operations,
          });
        }
      }
    }
  }

  return deltas;
}

function parseDeltaOperations(
  content: string
): SpecDelta['operations'] {
  const operations: SpecDelta['operations'] = [];
  const sections = content.split(/^##\s+/m);

  for (const section of sections) {
    const match = section.match(
      /^(ADDED|MODIFIED|REMOVED|RENAMED)\s+Requirements?\s*\n/i
    );
    if (match) {
      const type = match[1].toUpperCase() as SpecDelta['operations'][0]['type'];
      const requirements = parseRequirements('## ' + section);
      if (requirements.length > 0) {
        operations.push({ type, requirements });
      }
    }
  }

  return operations;
}

function parseRequirements(content: string): Requirement[] {
  const requirements: Requirement[] = [];
  const sections = content.split(/^###\s+Requirement:\s*/m);

  for (let i = 1; i < sections.length; i++) {
    const section = sections[i];
    const lines = section.split('\n');
    const name = lines[0].trim();
    const id = name.toLowerCase().replace(/\s+/g, '-');

    const scenarios: Scenario[] = [];
    let currentContent = '';
    let currentScenario: Scenario | null = null;

    for (let j = 1; j < lines.length; j++) {
      const line = lines[j];
      const scenarioMatch = line.match(/^####\s+Scenario:\s*(.+)/);

      if (scenarioMatch) {
        if (currentScenario) {
          scenarios.push(currentScenario);
        }
        currentScenario = {
          name: scenarioMatch[1].trim(),
          conditions: [],
        };
      } else if (currentScenario) {
        const conditionMatch = line.match(
          /^-\s+\*\*(WHEN|THEN|AND|GIVEN)\*\*\s*(.+)/
        );
        if (conditionMatch) {
          currentScenario.conditions.push(
            `${conditionMatch[1]} ${conditionMatch[2]}`
          );
        }
      } else if (!line.startsWith('##')) {
        currentContent += line + '\n';
      }
    }

    if (currentScenario) {
      scenarios.push(currentScenario);
    }

    requirements.push({
      id,
      name,
      content: currentContent.trim(),
      scenarios,
    });
  }

  return requirements;
}

function formatName(kebabCase: string): string {
  return kebabCase
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
