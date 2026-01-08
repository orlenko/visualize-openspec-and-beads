import { NextResponse } from 'next/server';
import { scanForProjects, getProjectData, getProjectById } from '@/lib/project-scanner';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get('id');
  const basePath = searchParams.get('path');

  if (projectId) {
    const projectPath = getProjectById(projectId);
    if (!projectPath) {
      return NextResponse.json({ error: 'Invalid project ID' }, { status: 400 });
    }
    const data = getProjectData(projectPath);
    return NextResponse.json(data);
  }

  const paths = basePath ? [basePath] : undefined;
  const projects = scanForProjects(paths);
  return NextResponse.json({ projects });
}
