// Data types for Project Status Dashboard

export interface Project {
  id: string;
  name: string;
  path: string;
  hasOpenSpec: boolean;
  hasBeads: boolean;
}

export interface Scenario {
  name: string;
  conditions: string[];
}

export interface Requirement {
  id: string;
  name: string;
  content: string;
  scenarios: Scenario[];
}

export interface Capability {
  id: string;
  name: string;
  path: string;
  requirements: Requirement[];
  hasDesign: boolean;
}

export interface TaskItem {
  text: string;
  completed: boolean;
  indent: number;
}

export interface SpecDelta {
  capability: string;
  operations: {
    type: 'ADDED' | 'MODIFIED' | 'REMOVED' | 'RENAMED';
    requirements: Requirement[];
  }[];
}

export interface Change {
  id: string;
  path: string;
  proposal: {
    title: string;
    why: string;
    whatChanges: string[];
    impact: string[];
  };
  tasks: TaskItem[];
  tasksCompleted: number;
  tasksTotal: number;
  deltas: SpecDelta[];
  hasDesign: boolean;
  isArchived: boolean;
}

export interface BeadsIssue {
  id: string;
  title: string;
  status: 'open' | 'in_progress' | 'closed';
  type: 'task' | 'bug' | 'feature' | 'epic' | 'chore';
  priority: number;
  description?: string;
  dependencies: string[];
  blockedBy: string[];
  parent?: string;
  labels: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface BeadsStats {
  total: number;
  open: number;
  inProgress: number;
  closed: number;
  blocked: number;
  byType: Record<string, number>;
}

export interface BeadsProject {
  issues: BeadsIssue[];
  stats: BeadsStats;
}

// Graph visualization types for beads issues
export interface GraphNode {
  id: string;
  type: 'epic' | 'feature' | 'task' | 'bug';
  title: string;
  status: 'open' | 'in_progress' | 'closed';
  isBlocked: boolean;
  parentId?: string;
}

export interface GraphEdge {
  id: string;
  source: string; // blocking issue ID
  target: string; // blocked issue ID
}

export interface BeadsGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface OpenSpecProject {
  projectMd?: string;
  capabilities: Capability[];
  changes: Change[];
  archivedChanges: Change[];
}

export interface ProjectData {
  project: Project;
  openspec?: OpenSpecProject;
  beads?: BeadsProject;
}
