import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const nodeBin = process.execPath;
const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

const apiProc = spawn(nodeBin, [path.join(rootDir, 'server', 'index.js')], {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env },
});

const viteProc = spawn(nodeBin, [viteBin, '--host', '127.0.0.1', '--port', '5173'], {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env },
});

function stopAll() {
  apiProc.kill('SIGTERM');
  viteProc.kill('SIGTERM');
}

process.on('SIGINT', () => {
  stopAll();
  process.exit(0);
});
process.on('SIGTERM', () => {
  stopAll();
  process.exit(0);
});

apiProc.on('exit', (code) => {
  if (code !== null && code !== 0) {
    viteProc.kill('SIGTERM');
    process.exit(code);
  }
});

viteProc.on('exit', (code) => {
  if (code !== null && code !== 0) {
    apiProc.kill('SIGTERM');
    process.exit(code);
  }
});
