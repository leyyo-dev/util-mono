#!/usr/bin/env node
'use strict';

/**
 * Raises the build number of a monorepo (`x-monorepo`) and aligns its versions: it takes the
 * highest version of all version files (semver order), raises its last number and writes the
 * result into every version file at once. Runs as `npm run version:bump` at the root.
 *
 * The version files are the same as in version-guard.cjs: the package.json of every workspace
 * that has a version; for an Angular workspace (`x-ng-component`), its `projects/<name>/package.json`.
 *
 * The build number is the last number of the version:
 *   1.2.3        -> 1.2.4
 *   1.2.0-beta.1 -> 1.2.0-beta.2
 *   1.2.0-beta   -> 1.2.0-beta.1
 * Build metadata (`+...`) is dropped. The entries of the workspaces in package-lock.json get the
 * new version too, so the lock file stays in step without an `npm install`.
 *
 * Versions that differ are no error: they all end up on the new version, one above the highest.
 *
 * Fails when the project is not a monorepo, has no version file, or a version is not semver.
 *
 * Usage:
 *   node commands/mono-version.cjs
 */

const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();

function fail(lines) {
  console.error(['mono-version: stopped', ...lines].join('\n'));
  process.exit(1);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
  } catch {
    return undefined;
  }
}

// Keeps the indentation of the file
function writeJson(file, data) {
  const full = path.join(root, file);
  const indent = /^[ \t]+/m.exec(fs.readFileSync(full, 'utf8'))?.[0] ?? '  ';
  fs.writeFileSync(full, `${JSON.stringify(data, null, indent)}\n`);
}

function readKeywords(packageJson) {
  return Array.isArray(packageJson?.keywords) ? packageJson.keywords : [];
}

// `projects/<name>/package.json` of the Angular workspace in `dir`
function findNgProjectFiles(dir) {
  const projectsDir = path.join(root, dir, 'projects');
  if (!fs.existsSync(projectsDir)) {
    return [];
  }
  return fs
    .readdirSync(projectsDir)
    .map((name) => path.posix.join(dir, 'projects', name, 'package.json'))
    .filter((file) => fs.existsSync(path.join(root, file)));
}

function findVersionFiles(rootPackage) {
  const workspaces = Array.isArray(rootPackage.workspaces) ? rootPackage.workspaces : [];
  return workspaces.flatMap((workspace) => {
    const file = path.posix.join(workspace, 'package.json');
    // An Angular workspace keeps the version in its projects, like a standalone one
    return readKeywords(readJson(file)).includes('x-ng-component')
      ? findNgProjectFiles(workspace)
      : [file];
  });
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

// Semver precedence: > 0 when `a` is greater (the same as in version-guard.cjs)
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

function raise(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(version);
  if (!match) {
    return undefined;
  }
  const [, major, minor, patch, pre] = match;
  if (pre === undefined) {
    return `${major}.${minor}.${Number(patch) + 1}`;
  }
  const parts = pre.split('.');
  const last = parts[parts.length - 1];
  if (/^\d+$/.test(last)) {
    parts[parts.length - 1] = String(Number(last) + 1);
  } else {
    parts.push('1');
  }
  return `${major}.${minor}.${patch}-${parts.join('.')}`;
}

function main() {
  const rootPackage = readJson('package.json');
  if (rootPackage === undefined) {
    fail(['  package.json is missing or not valid JSON']);
  }
  if (!readKeywords(rootPackage).includes('x-monorepo')) {
    fail(['  not a monorepo: package.json has no `x-monorepo` keyword']);
  }

  const versions = new Map();
  for (const file of findVersionFiles(rootPackage)) {
    const version = readJson(file)?.version;
    if (typeof version === 'string') {
      versions.set(file, version);
    }
  }
  if (versions.size === 0) {
    fail(['  no workspace has a version']);
  }
  const invalid = [...versions].filter(([, version]) => parseVersion(version) === undefined);
  if (invalid.length > 0) {
    fail(invalid.map(([file, version]) => `  ${file}: "${version}" is not a semver version`));
  }

  const highest = [...versions.values()].reduce((a, b) =>
    compareVersions(parseVersion(b), parseVersion(a)) > 0 ? b : a,
  );
  const next = raise(highest);

  for (const file of versions.keys()) {
    const data = readJson(file);
    data.version = next;
    writeJson(file, data);
  }

  const lock = readJson('package-lock.json');
  if (lock?.packages !== undefined) {
    for (const file of versions.keys()) {
      const entry = lock.packages[path.posix.dirname(file)];
      if (entry !== undefined && typeof entry.version === 'string') {
        entry.version = next;
      }
    }
    writeJson('package-lock.json', lock);
  }

  console.log(`${highest} (highest) -> ${next}`);
  for (const [file, version] of versions) {
    console.log(`  ${file}: ${version} -> ${next}`);
  }
}

main();
