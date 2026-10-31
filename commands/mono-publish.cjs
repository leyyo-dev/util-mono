#!/usr/bin/env node
'use strict';

/**
 * Publishes every component of a monorepo (`x-monorepo`) that is not published yet.
 * Runs as `npm run publish:npm` / `npm run publish:verdaccio` at the root.
 *
 * - Components are the workspaces with a component type in their keywords (`x-be-component`,
 *   `x-nj-component`, `x-ng-component`, `x-js-component`); other workspaces are skipped.
 * - An Angular workspace (`x-ng-component`) publishes each of its `projects/<name>` from its
 *   build output `dist/<name>`, never the workspace folder.
 * - A package whose version is already in the registry is skipped, so the script can run again
 *   after a failed or partial publish.
 * - Before publishing it runs `commands/git-clean.cjs` (the published packages must match a pushed
 *   commit), then `npm test` and `npm run build` at the root, once for all workspaces.
 * - Packages are published in the order of `workspaces` in package.json (the build order).
 *
 * Usage:
 *   node commands/mono-publish.cjs npm|verdaccio            publish
 *   node commands/mono-publish.cjs npm|verdaccio --dry-run  only list what would be published
 */

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const REGISTRIES = {
  npm: 'https://registry.npmjs.org',
  verdaccio: 'http://localhost:4873',
};
const COMPONENT_TYPES = ['x-be-component', 'x-nj-component', 'x-ng-component', 'x-js-component'];

const root = process.cwd();

function fail(lines) {
  console.error(['mono-publish: stopped', ...lines].join('\n'));
  process.exit(1);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
  } catch {
    return undefined;
  }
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

function run(command, args) {
  console.log(`> ${[command, ...args].join(' ')}`);
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) {
    fail([`  "${[command, ...args].join(' ')}" failed`]);
  }
}

function findPackages(rootPackage) {
  const workspaces = Array.isArray(rootPackage.workspaces) ? rootPackage.workspaces : [];
  const packages = [];
  for (const workspace of workspaces) {
    const workspacePackage = readJson(path.posix.join(workspace, 'package.json'));
    const keywords = readKeywords(workspacePackage);
    if (!keywords.some((keyword) => COMPONENT_TYPES.includes(keyword))) {
      continue;
    }
    if (keywords.includes('x-ng-component')) {
      for (const file of findNgProjectFiles(workspace)) {
        const name = path.basename(path.dirname(file));
        packages.push({ file, data: readJson(file), dir: path.posix.join(workspace, 'dist', name) });
      }
    } else {
      packages.push({ file: path.posix.join(workspace, 'package.json'), data: workspacePackage, dir: workspace });
    }
  }
  return packages;
}

function isPublished(name, version, registry) {
  // An explicit log level, so `npm run -s` (silent) doesn't hide the E404 of a missing package
  const args = ['view', `${name}@${version}`, 'version', '--registry', registry, '--loglevel', 'error'];
  const result = spawnSync('npm', args, { cwd: root, encoding: 'utf8' });
  if (result.status === 0) {
    // An existing package without this version prints nothing
    return result.stdout.trim() !== '';
  }
  if (/E404|404 Not Found/.test(result.stderr)) {
    return false;
  }
  fail([`  could not ask ${registry} for ${name}@${version}:`, result.stderr.trim()]);
}

function main() {
  const target = process.argv[2];
  const registry = REGISTRIES[target];
  const isDryRun = process.argv.includes('--dry-run');
  if (registry === undefined) {
    fail(['  usage: node commands/mono-publish.cjs npm|verdaccio [--dry-run]']);
  }

  const rootPackage = readJson('package.json');
  if (rootPackage === undefined) {
    fail(['  package.json is missing or not valid JSON']);
  }
  if (!readKeywords(rootPackage).includes('x-monorepo')) {
    fail(['  not a monorepo: package.json has no `x-monorepo` keyword']);
  }

  const pending = [];
  for (const { file, data, dir } of findPackages(rootPackage)) {
    if (data === undefined || typeof data.name !== 'string' || typeof data.version !== 'string') {
      fail([`  ${file}: no name or version`]);
    }
    const label = `${data.name}@${data.version}`;
    if (data.private === true) {
      console.log(`skip ${label}: private`);
    } else if (isPublished(data.name, data.version, registry)) {
      console.log(`skip ${label}: already in ${target}`);
    } else {
      console.log(`${isDryRun ? 'would publish' : 'publish'} ${label} from ./${dir}`);
      pending.push({ label, dir });
    }
  }

  if (pending.length === 0) {
    console.log(`nothing to publish to ${target}`);
    return;
  }
  if (isDryRun) {
    return;
  }

  if (!fs.existsSync(path.join(root, 'commands', 'git-clean.cjs'))) {
    fail(['  commands/git-clean.cjs is missing; copy it from ~/.claude/rules/commands/']);
  }
  run('node', ['commands/git-clean.cjs']);
  run('npm', ['test']);
  run('npm', ['run', 'build']);

  for (const { label, dir } of pending) {
    if (!fs.existsSync(path.join(root, dir, 'package.json'))) {
      fail([`  ${label}: ./${dir} has no package.json; did the build write it?`]);
    }
    // The leading ./ keeps npm from reading the path as a GitHub repository
    run('npm', ['publish', `./${dir}`, '--registry', registry]);
  }
  console.log(`published to ${target}: ${pending.map((p) => p.label).join(', ')}`);
}

main();
