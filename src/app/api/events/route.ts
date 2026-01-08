import { NextRequest } from 'next/server';
import * as chokidar from 'chokidar';
import * as path from 'path';
import { getProjectById } from '@/lib/project-scanner';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get('id');

  if (!projectId) {
    return new Response('Project ID required', { status: 400 });
  }

  const projectPath = getProjectById(projectId);
  if (!projectPath) {
    return new Response('Invalid project ID', { status: 400 });
  }

  const encoder = new TextEncoder();
  let watcher: chokidar.FSWatcher | null = null;

  const stream = new ReadableStream({
    start(controller) {
      // Send initial connected message
      controller.enqueue(encoder.encode('data: {"type":"connected"}\n\n'));

      // Set up file watcher
      const watchPaths = [
        path.join(projectPath, 'openspec'),
        path.join(projectPath, '.beads'),
      ];

      // Function to ignore non-text files that can't be watched
      const shouldIgnore = (filePath: string) => {
        const name = path.basename(filePath);
        const ext = path.extname(filePath).toLowerCase();
        // Ignore socket files, database files, lock files
        if (name.endsWith('.sock')) return true;
        if (name.endsWith('.db')) return true;
        if (name.endsWith('.db-journal')) return true;
        if (name.endsWith('.db-wal')) return true;
        if (name.endsWith('.db-shm')) return true;
        if (name === 'lock') return true;
        if (filePath.includes('.git')) return true;
        // Only watch markdown and jsonl files
        if (ext && !['.md', '.jsonl', '.json'].includes(ext)) return true;
        return false;
      };

      watcher = chokidar.watch(watchPaths, {
        ignoreInitial: true,
        persistent: true,
        usePolling: false,
        depth: 10,
        ignored: shouldIgnore,
      });

      const sendUpdate = (type: string, filePath: string) => {
        try {
          const data = JSON.stringify({
            type,
            path: filePath,
            timestamp: Date.now(),
          });
          controller.enqueue(encoder.encode(`data: ${data}\n\n`));
        } catch (e) {
          // Controller closed
        }
      };

      watcher.on('change', (filePath) => sendUpdate('change', filePath));
      watcher.on('add', (filePath) => sendUpdate('add', filePath));
      watcher.on('unlink', (filePath) => sendUpdate('unlink', filePath));
      watcher.on('error', (error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        console.error('[events] Watcher error:', message);
      });

      // Keep-alive ping every 30 seconds
      const pingInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode('data: {"type":"ping"}\n\n'));
        } catch (e) {
          clearInterval(pingInterval);
        }
      }, 30000);

      // Cleanup on close
      request.signal.addEventListener('abort', () => {
        clearInterval(pingInterval);
        if (watcher) {
          watcher.close();
        }
      });
    },
    cancel() {
      if (watcher) {
        watcher.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
