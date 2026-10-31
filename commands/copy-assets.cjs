#!/usr/bin/env node
'use strict';

/**
 * Copies src/assets to dist/assets. Runs as part of `npm run build`.
 *
 * - Creates src/assets if it doesn't exist, and puts an empty .gitkeep into it
 *   when it holds no files, so the folder is always committed.
 * - Replaces dist/assets with a fresh copy, so files deleted from src/assets
 *   don't stay in dist. An empty copy gets a .gitkeep as well.
 *
 * Usage:
 *   node commands/copy-assets.cjs
 */

const fs = require('node:fs');
const path = require('node:path');

const GITKEEP = '.gitkeep';

const root = process.cwd();
const sourceDir = path.join(root, 'src', 'assets');
const targetDir = path.join(root, 'dist', 'assets');

function addGitkeepIfEmpty(dir) {
  if (fs.readdirSync(dir).length === 0) fs.writeFileSync(path.join(dir, GITKEEP), '');
}

fs.mkdirSync(sourceDir, { recursive: true });
addGitkeepIfEmpty(sourceDir);

fs.rmSync(targetDir, { recursive: true, force: true });
fs.cpSync(sourceDir, targetDir, { recursive: true });
addGitkeepIfEmpty(targetDir);
