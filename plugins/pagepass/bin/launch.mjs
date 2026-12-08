#!/usr/bin/env node
// Starts the PagePass MCP server (@_pagepass/mcp, from npm) for Claude Code.
//
// Why a launcher instead of "command": "npx" in .mcp.json:
//
// - Speed. Claude Code gives an MCP server 30 s to answer, and starts every
//   server at once. `npx -y` asks the npm registry about the package on every
//   start, which on a slow or busy connection took 7-70 s and timed out.
//   The launcher installs the package once into the plugin's data folder and
//   runs it directly (~1 s); updates are fetched in the background at most
//   once a day and used from the next start. Only the very first start, with
//   nothing installed yet, goes through npx.
// - Windows. npx is a .cmd script there, which needs a shell to start. The
//   launcher runs npm's own JS entry points with this same node binary.
// - Certificates. Node trusts its own bundled list of authorities, not the
//   operating system's. Antivirus HTTPS scanning (Avast, Kaspersky, ...) and
//   company proxies re-sign traffic with a root only the OS trusts, so npm
//   and the server fail with UNABLE_TO_VERIFY_LEAF_SIGNATURE. Where Node
//   supports it, --use-system-ca adds the OS store, as browsers do; every
//   certificate is still verified. PAGEPASS_SYSTEM_CA=0 turns this off.
//
// Installs live in <data>/runtime-<version>-<pid>/ and <data>/current.json
// names the one to run. A new version goes into a new folder, so an update
// never touches files a running server has open (Windows locks the keychain
// module's .node file). Old folders are removed once they are a day old.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, openSync, closeSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE = '@_pagepass/mcp';
const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;
const PRUNE_AFTER_MS = 24 * 60 * 60 * 1000;
const LOCK_STALE_MS = 10 * 60 * 1000;
const log = (msg) => console.error(`[pagepass-plugin] ${msg}`);

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20) {
  log(`PagePass needs Node.js 20 or later, and this is ${process.version}. Install a current version from https://nodejs.org, then restart Claude Code.`);
  process.exit(1);
}

const env = { ...process.env };
const systemCaSupported = major > 23 || (major === 23 && minor >= 8) || (major === 22 && minor >= 15);
if (systemCaSupported && env.PAGEPASS_SYSTEM_CA !== '0' && !/--use-(system|openssl|bundled)-ca/.test(env.NODE_OPTIONS ?? '')) {
  env.NODE_OPTIONS = `${env.NODE_OPTIONS ?? ''} --use-system-ca`.trim();
}

// .mcp.json passes ${CLAUDE_PLUGIN_DATA} as PAGEPASS_PLUGIN_DATA; a host that
// doesn't expand it leaves the placeholder, which is skipped.
const usable = (v) => (v && !v.includes('${') ? v : undefined);
const dataDir = usable(env.PAGEPASS_PLUGIN_DATA) ?? usable(env.CLAUDE_PLUGIN_DATA) ?? join(homedir(), '.pagepass', 'claude-plugin');
const currentFile = join(dataDir, 'current.json');
const entryIn = (dir) => join(dir, 'node_modules', '@_pagepass', 'mcp', 'dist', 'index.js');

// npm ships beside node: <dir of node.exe>/node_modules/npm on Windows,
// <prefix>/lib/node_modules/npm (node in <prefix>/bin) elsewhere.
const npmBin = (name) => {
  const nodeDir = dirname(process.execPath);
  return [join(nodeDir, 'node_modules', 'npm', 'bin', name), join(nodeDir, '..', 'lib', 'node_modules', 'npm', 'bin', name)].find((p) => existsSync(p));
};

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

/** Runs npm (or npx) and resolves with its stdout. Never touches our stdout. */
function runNpm(tool, args) {
  return new Promise((resolve, reject) => {
    const cli = npmBin(`${tool}-cli.js`);
    const child = cli
      ? spawn(process.execPath, [cli, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
      : spawn(tool, args, { env, stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32', windowsHide: true });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolve(out) : reject(new Error(err.trim().split('\n').pop() || `${tool} exited with ${code}`))));
  });
}

/** Background job: install the latest version if it isn't the current one. */
async function update() {
  mkdirSync(dataDir, { recursive: true });
  const lock = join(dataDir, 'update.lock');
  try {
    if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > LOCK_STALE_MS) rmSync(lock, { force: true });
    closeSync(openSync(lock, 'wx'));
  } catch {
    return; // another update is running
  }
  try {
    const current = readJson(currentFile);
    const latest = JSON.parse(await runNpm('npm', ['view', `${PACKAGE}@latest`, 'version', '--json', '--prefer-online']));
    if (current?.version === latest && existsSync(entryIn(current.dir))) {
      writeFileSync(currentFile, JSON.stringify({ ...current, checkedAt: Date.now() }));
      return;
    }
    const dir = join(dataDir, `runtime-${latest}-${process.pid}`);
    mkdirSync(dir, { recursive: true });
    await runNpm('npm', ['install', `${PACKAGE}@${latest}`, '--prefix', dir, '--omit=dev', '--no-audit', '--no-fund', '--no-save', '--loglevel=error']);
    if (!existsSync(entryIn(dir))) throw new Error('the installed package has no dist/index.js');
    writeFileSync(currentFile, JSON.stringify({ version: latest, dir, checkedAt: Date.now() }));
  } finally {
    rmSync(lock, { force: true });
  }
}

/** Removes install folders that aren't current and are old enough that no server should still use them. */
function prune(keep) {
  try {
    for (const name of readdirSync(dataDir)) {
      const dir = join(dataDir, name);
      if (!name.startsWith('runtime-') || dir === keep) continue;
      if (Date.now() - statSync(dir).mtimeMs > PRUNE_AFTER_MS) rmSync(dir, { recursive: true, force: true });
    }
  } catch {
    // A folder still in use (Windows) stays until a later start.
  }
}

function startBackgroundUpdate() {
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--update'], { env, detached: true, stdio: 'ignore', windowsHide: true });
  child.on('error', () => {});
  child.unref();
}

if (process.argv[2] === '--update') {
  await update().catch(() => {}); // the next check retries
  process.exit(0);
}

const current = readJson(currentFile);
const installed = current?.dir && existsSync(entryIn(current.dir)) ? current : null;
if (!installed || !(Date.now() - (installed.checkedAt ?? 0) < CHECK_EVERY_MS)) startBackgroundUpdate();
if (installed) prune(installed.dir);

const npx = npmBin('npx-cli.js');
const server = installed
  ? spawn(process.execPath, [entryIn(installed.dir)], { stdio: 'inherit', env })
  : npx
    ? spawn(process.execPath, [npx, '-y', `${PACKAGE}@latest`], { stdio: 'inherit', env })
    : spawn('npx', ['-y', `${PACKAGE}@latest`], { stdio: 'inherit', env, shell: process.platform === 'win32' });

server.on('error', (err) => {
  log(`Couldn't start the PagePass server: ${err.message}. Check that Node.js and npm are installed and on your PATH.`);
  process.exit(1);
});
server.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => server.kill(sig));
