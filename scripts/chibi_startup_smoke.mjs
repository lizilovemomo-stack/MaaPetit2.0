import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const exe = resolve(process.argv[2]);
const root = dirname(exe);
const expectedBuild = JSON.parse(await readFile(join(import.meta.dirname, '../client/package.json'), 'utf8')).version;
const cdpBase = 'http://127.0.0.1:17769';
const apiBase = 'http://127.0.0.1:12701/api';
const pending = 'mxu-pending-update';
const sentinel = 'smoke-preserve';
const dummy = join(root, 'cache', 'MaaPetit-v0.2.2-win-x86_64.zip');
const fingerprint = async (file) => createHash('sha256').update(await readFile(file)).digest('hex');

async function waitFor(label, read, timeout = 60000) {
  const end = Date.now() + timeout;
  let failure;
  do {
    try {
      const value = await read();
      if (value) return value;
    } catch (error) {
      failure = error;
    }
    await delay(300);
  } while (Date.now() < end);
  throw new Error(`Timed out waiting for ${label}`, { cause: failure });
}

async function evaluate(expression) {
  const targets = await (await fetch(`${cdpBase}/json/list`)).json();
  const page = targets.find((target) => target.type === 'page' && /tauri\.localhost|^tauri:/.test(target.url));
  if (!page) return;
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  try {
    return await new Promise((done, fail) => {
      const deadline = setTimeout(() => fail(new Error('WebView2 evaluation timed out')), 4000);
      socket.addEventListener('open', () => socket.send(JSON.stringify({
        id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true },
      })));
      socket.addEventListener('message', ({ data }) => {
        const response = JSON.parse(data);
        if (response.id !== 1) return;
        clearTimeout(deadline);
        if (response.error || response.result?.exceptionDetails) {
          fail(new Error(JSON.stringify(response.error ?? response.result.exceptionDetails)));
        } else {
          done(response.result.result.value);
        }
      });
      socket.addEventListener('error', () => {
        clearTimeout(deadline);
        fail(new Error('Cannot attach to WebView2'));
      }, { once: true });
    });
  } finally {
    socket.close();
  }
}

async function start() {
  const child = spawn(exe, [], {
    cwd: root,
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=17769' },
    stdio: 'ignore',
    windowsHide: false,
  });
  await new Promise((done, fail) => {
    child.once('spawn', done);
    child.once('error', fail);
  });
  try {
    await waitFor('packaged MaaPetit REST API', async () => {
      if (child.exitCode !== null) throw new Error(`MaaPetit exited with ${child.exitCode}`);
      const response = await fetch(`${apiBase}/interface`, { signal: AbortSignal.timeout(2500) });
      return response.ok && (await response.json()).interface.version === '0.2.0';
    });
    await waitFor('packaged Tauri window', () => evaluate(`document.title.includes('Chibi') && Boolean(document.querySelector('#root')?.firstElementChild)`));
    return child;
  } catch (error) {
    child.kill();
    throw error;
  }
}

async function stop(child) {
  if (child.exitCode !== null) return;
  const exited = new Promise((resolve) => child.once('exit', resolve));
  child.kill();
  await exited;
  await waitFor('WebView2 shutdown', async () => {
    try {
      await fetch(`${cdpBase}/json/list`, { signal: AbortSignal.timeout(1500) });
      return false;
    } catch {
      return true;
    }
  }, 15000);
}

assert.equal(basename(exe), 'MaaPetit.exe');
await mkdir(dirname(dummy), { recursive: true });
await writeFile(dummy, 'old update cache sentinel');
const baseline = await fingerprint(exe);
const infoHash = await fingerprint(join(root, 'interface.json'));
const dummyHash = await fingerprint(dummy);
let app;
try {
  app = await start();
  assert.equal(await evaluate(`localStorage.getItem('${pending}') === null`), true);
  await evaluate(`localStorage.setItem('${sentinel}', 'original'); localStorage.setItem(
    '${pending}', JSON.stringify({ versionName: 'v0.2.2', downloadSavePath: ${JSON.stringify(dummy)} })
  )`);
  await waitFor('legacy metadata to be written', () => evaluate(`Boolean(localStorage.getItem('${pending}'))`));
  await delay(5500);
  await stop(app);
  app = undefined;

  app = await start();
  assert.equal(await evaluate(`localStorage.getItem('${sentinel}')`), 'original');
  assert.equal(await evaluate(`localStorage.getItem('${pending}') === null`), true);
  assert.equal(await fingerprint(dummy), dummyHash);
  assert.equal(await fingerprint(exe), baseline);
  assert.equal(await fingerprint(join(root, 'interface.json')), infoHash);
  console.log(`MaaPetit Chibi ${expectedBuild} first launch, restart, REST API and stale update cache verified.`);
} finally {
  if (app) await stop(app);
}
