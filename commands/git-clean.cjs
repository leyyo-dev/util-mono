#!/usr/bin/env node
'use strict';

/**
 * Stops a publish when the working tree doesn't match the pushed commit.
 * Runs first in `npm run x:prepublish`.
 *
 * Fails when:
 * - a file is changed, staged or untracked (`git status --porcelain`),
 * - the branch has no upstream,
 * - the branch has commits that are not pushed to its upstream.
 *
 * The upstream is compared as git last saw it; nothing is fetched.
 *
 * Usage:
 *   node commands/git-clean.cjs
 */

const { execFileSync } = require('node:child_process');

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function fail(lines) {
  console.error(['git-clean: publish stopped', ...lines].join('\n'));
  process.exit(1);
}

try {
  git('rev-parse', '--is-inside-work-tree');
} catch {
  fail(['  not a git repository']);
}

const changes = git('status', '--porcelain');
if (changes !== '') {
  fail(['  commit these files first:', ...changes.split('\n').map((line) => `    ${line}`)]);
}

let upstream;
try {
  upstream = git('rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}');
} catch {
  fail([`  branch ${git('rev-parse', '--abbrev-ref', 'HEAD')} has no upstream; push it first`]);
}

const ahead = Number(git('rev-list', '--count', `${upstream}..HEAD`));
if (ahead > 0) {
  fail([`  ${ahead} commit(s) not pushed to ${upstream}; push them first`]);
}
