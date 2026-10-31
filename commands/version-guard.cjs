#!/usr/bin/env node
'use strict';

/**
 * Stops a commit when the version of the project is not raised.
 * Runs as the git pre-commit hook (`.githooks/pre-commit`).
 *
 * The version files are:
 * - a monorepo (`x-monorepo`): the package.json of every workspace that has a version; for a
 *   workspace that is an Angular workspace (`x-ng-component`), its `projects/<name>/package.json`,
 * - an Angular component library (`x-ng-component`): `projects/<name>/package.json`,
 * - every other project: the root package.json.
 * A file without a `version` is skipped; a project without any version is not checked.
 *
 * Fails when:
 * - the staged version of a version file is not greater than its version in HEAD,
 * - the workspaces of a monorepo have different versions.
 *
 * Passes without checking for the first commit, a file that is new in this commit and
 * a merge commit.
 *
 * Usage:
 *   node commands/version-guard.cjs           check the staged versions (the hook)
 *   node commands/version-guard.cjs install   point git to `.githooks` (the `prepare` script)
 */

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function tryGit(...args) {
  try {
    return git(...args);
  } catch {
    return undefined;
  }
}

function fail(lines) {
  console.error(['version-guard: commit stopped', ...lines].join('\n'));
  process.exit(1);
}

function readJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function parseVersion(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(version);
  if (!match) {
    return undefined;
  }
  return {
    numbers: [Number(match[1]), Number(match[2]), Number(match[3])],
    pre: match[4] === undefined ? [] : match[4].split('.'),
  };
}

// Semver precedence: > 0 when `a` is greater
function compareVersions(a, b) {
  for (let index = 0; index < 3; index++) {
    if (a.numbers[index] !== b.numbers[index]) {
      return a.numbers[index] - b.numbers[index];
    }
  }
  if (a.pre.length === 0 || b.pre.length === 0) {
    return b.pre.length - a.pre.length;
  }
  for (let index = 0; index < Math.max(a.pre.length, b.pre.length); index++) {
    const left = a.pre[index];
    const right = b.pre[index];
    if (left === undefined || right === undefined) {
      return left === undefined ? -1 : 1;
    }
    if (left === right) {
      continue;
    }
    const isLeftNumber = /^\d+$/.test(left);
    const isRightNumber = /^\d+$/.test(right);
    if (isLeftNumber && isRightNumber) {
      return Number(left) - Number(right);
    }
    if (isLeftNumber !== isRightNumber) {
      return isLeftNumber ? -1 : 1;
    }
    return left < right ? -1 : 1;
  }
  return 0;
}

function readKeywords(packageJson) {
  return Array.isArray(packageJson?.keywords) ? packageJson.keywords : [];
}

// `projects/<name>/package.json` of the Angular workspace in `dir` ('' is the root)
function findNgProjectFiles(root, dir) {
  const projectsDir = path.join(root, dir, 'projects');
  if (!fs.existsSync(projectsDir)) {
    return [];
  }
  return fs
    .readdirSync(projectsDir)
    .map((name) => path.posix.join(dir, 'projects', name, 'package.json'))
    .filter((file) => fs.existsSync(path.join(root, file)));
}

function findVersionFiles(root, rootPackage) {
  const keywords = readKeywords(rootPackage);
  if (keywords.includes('x-monorepo')) {
    const workspaces = Array.isArray(rootPackage.workspaces) ? rootPackage.workspaces : [];
    return workspaces.flatMap((workspace) => {
      const file = path.posix.join(workspace, 'package.json');
      const workspacePackage = readJson(tryGit('show', `:${file}`) ?? '');
      // An Angular workspace keeps the version in its projects, like a standalone one
      return readKeywords(workspacePackage).includes('x-ng-component')
        ? findNgProjectFiles(root, workspace)
        : [file];
    });
  }
  if (keywords.includes('x-ng-component')) {
    return findNgProjectFiles(root, '');
  }
  return ['package.json'];
}

function install() {
  if (tryGit('rev-parse', '--is-inside-work-tree') !== 'true') {
    // Not a git checkout (e.g. an unpacked tarball); there is nothing to hook into
    return;
  }
  git('config', 'core.hooksPath', '.githooks');
}

function check() {
  const root = tryGit('rev-parse', '--show-toplevel');
  if (root === undefined) {
    fail(['  not a git repository']);
  }
  if (tryGit('rev-parse', '--verify', '--quiet', 'HEAD') === undefined) {
    return;
  }
  if (tryGit('rev-parse', '--verify', '--quiet', 'MERGE_HEAD') !== undefined) {
    return;
  }

  const rootPackage = readJson(tryGit('show', ':package.json') ?? '');
  if (rootPackage === undefined) {
    fail(['  package.json is missing or not valid JSON']);
  }

  const problems = [];
  const versions = new Map();
  for (const file of findVersionFiles(root, rootPackage)) {
    const staged = readJson(tryGit('show', `:${file}`) ?? '');
    if (staged === undefined || typeof staged.version !== 'string') {
      continue;
    }
    versions.set(file, staged.version);
    const stagedVersion = parseVersion(staged.version);
    if (stagedVersion === undefined) {
      problems.push(`  ${file}: "${staged.version}" is not a semver version`);
      continue;
    }
    const head = readJson(tryGit('show', `HEAD:${file}`) ?? '');
    if (head === undefined || typeof head.version !== 'string') {
      continue;
    }
    const headVersion = parseVersion(head.version);
    if (headVersion !== undefined && compareVersions(stagedVersion, headVersion) <= 0) {
      problems.push(`  ${file}: version ${staged.version} is not greater than ${head.version} in HEAD`);
    }
  }

  if (new Set(versions.values()).size > 1) {
    problems.push(
      '  the workspaces must share one version:',
      ...[...versions].map(([file, version]) => `    ${file}: ${version}`),
    );
  }
  if (problems.length > 0) {
    fail([...problems, '  raise the version and stage it']);
  }
}

if (process.argv[2] === 'install') {
  install();
} else {
  check();
}
