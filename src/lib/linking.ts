import { BeadsIssue, Capability, Requirement } from './types';

export interface SpecLink {
  capability: string;
  requirement?: string;
}

export interface LinkedRequirement extends Requirement {
  linkedIssues: BeadsIssue[];
  progress: {
    total: number;
    closed: number;
    inProgress: number;
  };
}

export interface LinkedCapability extends Capability {
  requirements: LinkedRequirement[];
  overallProgress: {
    total: number;
    closed: number;
    inProgress: number;
  };
}

/**
 * Extract spec references from issue text.
 * Supports formats like:
 * - spec:capability-name
 * - spec:capability-name/requirement-name
 * - [spec:capability-name]
 * - Requirement: Some Name (matches requirement names)
 */
export function extractSpecRefs(text: string): SpecLink[] {
  const refs: SpecLink[] = [];

  // Match spec: references
  const specMatches = text.matchAll(/\bspec:([a-z0-9-]+)(?:\/([a-z0-9-]+))?/gi);
  for (const match of specMatches) {
    refs.push({
      capability: match[1].toLowerCase(),
      requirement: match[2]?.toLowerCase(),
    });
  }

  return refs;
}

/**
 * Find issues that match a capability or requirement.
 */
export function findLinkedIssues(
  issues: BeadsIssue[],
  capabilityId: string,
  requirementId?: string
): BeadsIssue[] {
  const capLower = capabilityId.toLowerCase();
  const reqLower = requirementId?.toLowerCase();

  return issues.filter((issue) => {
    const searchText = `${issue.title} ${issue.description || ''} ${issue.labels.join(' ')}`.toLowerCase();

    // Check for explicit spec: references
    const refs = extractSpecRefs(searchText);
    for (const ref of refs) {
      if (ref.capability === capLower) {
        if (!reqLower || ref.requirement === reqLower) {
          return true;
        }
      }
    }

    // Check if title/labels mention the capability name
    if (searchText.includes(capLower.replace(/-/g, ' ')) ||
        searchText.includes(capLower)) {
      return true;
    }

    return false;
  });
}

/**
 * Calculate progress based on linked issues.
 */
export function calculateProgress(issues: BeadsIssue[]): {
  total: number;
  closed: number;
  inProgress: number;
} {
  return {
    total: issues.length,
    closed: issues.filter((i) => i.status === 'closed').length,
    inProgress: issues.filter((i) => i.status === 'in_progress').length,
  };
}

/**
 * Enhance capabilities with linked issues.
 */
export function linkCapabilities(
  capabilities: Capability[],
  issues: BeadsIssue[]
): LinkedCapability[] {
  return capabilities.map((cap) => {
    const capIssues = findLinkedIssues(issues, cap.id);

    const linkedRequirements: LinkedRequirement[] = cap.requirements.map((req) => {
      const reqIssues = findLinkedIssues(issues, cap.id, req.id);
      return {
        ...req,
        linkedIssues: reqIssues,
        progress: calculateProgress(reqIssues),
      };
    });

    return {
      ...cap,
      requirements: linkedRequirements,
      overallProgress: calculateProgress(capIssues),
    };
  });
}

/**
 * Find spec references for an issue.
 */
export function getIssueSpecRefs(
  issue: BeadsIssue,
  capabilities: Capability[]
): { capability: Capability; requirement?: Requirement }[] {
  const refs: { capability: Capability; requirement?: Requirement }[] = [];
  const searchText = `${issue.title} ${issue.description || ''} ${issue.labels.join(' ')}`;
  const specRefs = extractSpecRefs(searchText);

  for (const ref of specRefs) {
    const cap = capabilities.find((c) => c.id.toLowerCase() === ref.capability);
    if (cap) {
      if (ref.requirement) {
        const req = cap.requirements.find(
          (r) => r.id.toLowerCase() === ref.requirement
        );
        refs.push({ capability: cap, requirement: req });
      } else {
        refs.push({ capability: cap });
      }
    }
  }

  // Also check for capability name mentions
  for (const cap of capabilities) {
    const capName = cap.id.toLowerCase().replace(/-/g, ' ');
    if (
      searchText.toLowerCase().includes(capName) &&
      !refs.some((r) => r.capability.id === cap.id)
    ) {
      refs.push({ capability: cap });
    }
  }

  return refs;
}
