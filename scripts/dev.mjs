import { spawn } from 'node:child_process';

const children = [];
let shuttingDown = false;

function stopOthers(current) {
  for (const child of children) {
    if (child !== current && child.exitCode === null) {
      child.kill('SIGTERM');
    }
  }
}

function start(script, args) {
  const child = spawn(process.execPath, [script, ...args], {
    stdio: 'inherit',
    env: process.env,
  });
  children.push(child);
  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    stopOthers(child);
    process.exitCode = code ?? (signal ? 1 : 0);
  });
  return child;
}

start('node_modules/tsx/dist/cli.mjs', ['watch', 'server/index.ts']);
start('node_modules/vite/bin/vite.js', [
  '--port=3000',
  '--host=0.0.0.0',
]);

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (child.exitCode === null) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(0), 800).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
