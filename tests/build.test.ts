import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { resolveBuildVersion } from '../scripts/build-version.ts';

test('release builds use the triggering tag on a clean HEAD', () => {
  const tags = () => ['v27.1.0', 'v26.3.12'];
  assert.equal(
    resolveBuildVersion({ ci: true, releaseTag: 'v26.3.12' }, tags),
    '26.3.12',
  );
  assert.equal(resolveBuildVersion({ releaseTag: 'v27.1.0' }, tags), '27.1.0');
});

test('release builds reject missing, malformed and mismatched tags', () => {
  for (const releaseTag of [
    '',
    '26.3.4',
    'v1.2.0',
    'v2026.1.0',
    'v26.0.1',
    'v26.4.1',
    'v26.3.01',
    'v26.3.4-beta',
    'v26.3.4/extra',
  ]) {
    assert.throws(
      () => resolveBuildVersion({ ci: true, releaseTag }, () => [releaseTag]),
      /无效的发布标签/,
    );
  }
  const mode = { ci: true, releaseTag: 'v26.3.4' };
  assert.throws(() => resolveBuildVersion(mode, () => ['v26.3.3']), /HEAD/);
  assert.throws(() => resolveBuildVersion(mode, () => []), /工作区/);
  assert.throws(() => resolveBuildVersion(mode, noGit), /Git unavailable/);
});

function noGit(): never {
  throw new Error('Git unavailable');
}

test('only clean tagged local builds inherit a release version', () => {
  const tags = () => ['preview', 'v26.3.10', 'v26.3.9'];
  assert.equal(resolveBuildVersion({}, tags), '26.3.10');
  assert.equal(
    resolveBuildVersion({}, () => ['v1.2.0']),
    '0.0.0',
  );
  assert.equal(
    resolveBuildVersion({}, () => []),
    '0.0.0',
  );
  assert.equal(resolveBuildVersion({}, noGit), '0.0.0');
  assert.equal(resolveBuildVersion({ ci: true }, tags), '0.0.0');
  assert.equal(resolveBuildVersion({ watch: true }, tags), '0.0.0');
});

test('direct builds without Git create dist with a development version', () => {
  using project = mkdtempDisposableSync(join(tmpdir(), 'hsguru-build-'));
  mkdirSync(join(project.path, 'src'));
  writeFileSync(join(project.path, 'src/index.ts'), 'export {};');

  const script = join(import.meta.dirname, '../scripts/build.ts');
  execFileSync(process.execPath, [script], {
    cwd: project.path,
    env: {
      ...process.env,
      CI: undefined,
      RELEASE_TAG: undefined,
      npm_package_version: '99.1.0',
    },
  });

  const output = readFileSync(
    join(project.path, 'dist/hsguru-zh-cn.user.js'),
    'utf8',
  );
  assert.equal(output.match(/^\/\/ @version +(.+)$/m)?.[1], '0.0.0');
  assert.ok(output.endsWith('\n'));
});
