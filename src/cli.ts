#!/usr/bin/env node

import { spawn, ChildProcess } from 'child_process';
import { program } from 'commander';
import detectPort from 'detect-port';
import open from 'open';
import * as path from 'path';
import * as fs from 'fs';

const packageJson = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf-8')
);

interface CLIOptions {
  port: string;
  open: boolean;
  path?: string;
}

program
  .name('beads-visualizer')
  .description('Visual dashboard for monitoring beads issues and OpenSpec specifications')
  .version(packageJson.version)
  .option('-p, --port <port>', 'Port to run the server on', '3000')
  .option('--no-open', 'Do not automatically open the browser')
  .option('--path <path>', 'Path to scan for projects (defaults to current directory)')
  .parse();

const options = program.opts<CLIOptions>();

async function main() {
  const requestedPort = parseInt(options.port, 10);

  // Detect available port
  let port: number;
  try {
    port = await detectPort(requestedPort);
  } catch (error) {
    console.error('Failed to detect available port:', error);
    process.exit(1);
  }

  if (port !== requestedPort) {
    if (options.port !== '3000') {
      // User explicitly requested a port that's busy
      console.error(`Error: Port ${requestedPort} is already in use.`);
      console.error(`Try a different port with --port <port>`);
      process.exit(1);
    }
    console.log(`Port ${requestedPort} is busy, using port ${port} instead.`);
  }

  // Set environment variables for the Next.js server
  const projectPath = options.path ? path.resolve(options.path) : process.cwd();

  // Verify the path exists
  if (!fs.existsSync(projectPath)) {
    console.error(`Error: Path does not exist: ${projectPath}`);
    process.exit(1);
  }

  process.env.PROJECTS_ROOT = projectPath;
  process.env.PORT = String(port);

  // Find the Next.js standalone server
  const standaloneServerPath = path.join(__dirname, '..', '.next', 'standalone', 'server.js');
  const devServerPath = path.join(__dirname, '..', 'node_modules', 'next', 'dist', 'bin', 'next');

  let serverProcess: ChildProcess;
  const url = `http://localhost:${port}`;

  // Check if we're running from the built package or development
  if (fs.existsSync(standaloneServerPath)) {
    // Production mode - use standalone server
    console.log('\n  beads-visualizer v' + packageJson.version);
    console.log('  ─────────────────────────────────');
    console.log(`  Scanning: ${projectPath}`);
    console.log(`  Server:   ${url}`);
    console.log('  ─────────────────────────────────');
    console.log('  Press Ctrl+C to stop\n');

    serverProcess = spawn('node', [standaloneServerPath], {
      env: { ...process.env, PORT: String(port), HOSTNAME: '0.0.0.0' },
      stdio: 'inherit',
    });
  } else if (fs.existsSync(devServerPath)) {
    // Development mode - use next start
    console.log('\n  beads-visualizer v' + packageJson.version + ' (dev mode)');
    console.log('  ─────────────────────────────────');
    console.log(`  Scanning: ${projectPath}`);
    console.log(`  Server:   ${url}`);
    console.log('  ─────────────────────────────────');
    console.log('  Press Ctrl+C to stop\n');

    serverProcess = spawn('node', [devServerPath, 'start', '-p', String(port)], {
      cwd: path.join(__dirname, '..'),
      env: { ...process.env },
      stdio: 'inherit',
    });
  } else {
    console.error('Error: Could not find Next.js server. Please run "npm run build" first.');
    process.exit(1);
  }

  // Handle graceful shutdown
  const shutdown = () => {
    console.log('\n  Shutting down...');
    serverProcess.kill('SIGTERM');
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  // Wait a moment for the server to start, then open browser
  if (options.open) {
    setTimeout(async () => {
      try {
        await open(url);
      } catch (error) {
        // Silently fail if browser can't be opened
      }
    }, 1500);
  }

  // Handle server process exit
  serverProcess.on('exit', (code) => {
    process.exit(code ?? 0);
  });

  serverProcess.on('error', (error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
