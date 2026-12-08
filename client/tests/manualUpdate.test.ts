import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';
import { discardLegacyUpdateState } from '../src/services/manualUpdatePolicy';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
vi.mock('@/stores/appStore', () => ({ useAppStore: { getState: () => ({ mirrorChyanSettings: {} }) } }));
vi.mock('@/services/proxyService', () => ({ downloadWithProxy: vi.fn() }));

const sourceFile = (name: string) => ts.createSourceFile(
  name, readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8'),
  ts.ScriptTarget.Latest, true,
);

function isEventHandler(node: ts.Node): boolean {
  for (let current = node.parent; current; current = current.parent) {
    if (ts.isJsxAttribute(current) && ['onClick', 'onRetryClick'].includes(current.name.getText())) return true;
    if (ts.isVariableDeclaration(current)) {
      const source = current.getSourceFile().getFullText();
      const name = current.name.getText();
      if (source.includes(`onClick={${name}}`) || new RegExp(`onClick=\\{[^}]*\\b${name}\\(`).test(source)) return true;
    }
  }
  return false;
}

describe('manual update boundaries', () => {
  it('drops only legacy metadata, even with corrupt or unrelated paths', () => {
    const storage = new Map([
      ['mxu-pending-update', '{"downloadSavePath":"config/fishing_stats/default.json"}'],
      ['mxu-update-complete', 'malformed'],
      ['config', 'original config'],
      ['stats', 'original stats'],
    ]);
    discardLegacyUpdateState({ removeItem: (key) => { storage.delete(key); } });
    discardLegacyUpdateState({ removeItem: (key) => { storage.delete(key); } });
    expect(Object.fromEntries(storage)).toEqual({ config: 'original config', stats: 'original stats' });
  });

  it('keeps startup, reconnect, task transitions and window lifecycle free of update operations', () => {
    const app = sourceFile('App.tsx').getFullText();
    expect(app).toContain('discardLegacyUpdateState()');
    expect(app).not.toMatch(/checkAndPrepareDownload|downloadUpdate|installOfficialArchive|getPendingUpdateInfo|tryAutoInstallUpdate/);
    expect(app).toContain("source: 'autostart'");
  });

  it('permits package operations only through the displayed buttons', () => {
    const checks = [
      ['components/settings/UpdateSection.tsx', 'checkAndPrepareDownload'],
      ['components/InstallConfirmModal.tsx', 'installOfficialArchive'],
      ['components/settings/UpdateSection.tsx', 'startDownload'],
      ['components/UpdatePanel.tsx', 'startDownload'],
    ];
    for (const [file, operation] of checks) {
      const tree = sourceFile(file);
      const calls: ts.CallExpression[] = [];
      function visit(node: ts.Node) {
        if (ts.isCallExpression(node) && node.expression.getText() === operation) calls.push(node);
        ts.forEachChild(node, visit);
      }
      visit(tree);
      expect(calls.length, `${file} ${operation}`).toBeGreaterThan(0);
      for (const call of calls) {
        expect(isEventHandler(call), `${file} ${call.getText()}`).toBe(true);
      }
    }
  });

  it('queries a newer GitHub release and selects only the full archive without downloading', async () => {
    const { checkAndPrepareDownload } = await import('../src/services/updateService');
    invoke.mockReset();
    invoke.mockResolvedValueOnce([{
      tag_name: 'v0.2.2',
      body: 'release notes',
      assets: [
        { name: 'MaaPetit-v0.2.2-from-v0.2.0.patch.zip', size: 2, browser_download_url: 'https://github.com/test/patch.zip' },
        { name: 'MaaPetit-v0.2.2-win-x86_64.zip', size: 20, browser_download_url: 'https://github.com/test/full.zip' },
      ],
    }]);
    await expect(checkAndPrepareDownload({
      resourceId: '', currentVersion: '0.2.0', fullArchiveOnly: true,
      githubUrl: 'https://github.com/architect9331/MaaPetit',
    })).resolves.toMatchObject({ hasUpdate: true, versionName: 'v0.2.2', updateType: 'full' });
    expect(invoke.mock.calls.map(([command]) => command)).toEqual(['get_github_releases']);
  });
});
