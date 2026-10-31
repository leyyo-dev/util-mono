#!/usr/bin/env node
'use strict';

/**
 * Writes an ASCII-art banner of the package name at the top of README.md.
 *
 * The banner lives between two HTML comment markers, so running the script
 * again replaces it in place instead of adding a second one.
 *
 * Usage:
 *   node commands/readme-banner.cjs  # adds the banner if it is missing, updates it if it changed
 *
 * Optional overrides in package.json:
 *   "readmeBanner": { "text": "redis-common" }
 */

const fs = require('node:fs');
const path = require('node:path');
const figlet = require('figlet');

const START = '<!-- banner:start -->';
const END = '<!-- banner:end -->';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const readmePath = path.join(root, 'README.md');
const options = pkg.readmeBanner ?? {};

// "@scope/redis_common" -> "redis common", "@scope/redis-common" -> "redis-common"
const text = options.text ?? pkg.name.replace(/^@[^/]+\//, '').replace(/_+/g, ' ');

const MAX_WIDTH = 80;

// Same settings as the TAAG link: Terrace, controlled smushing (h=3),
// universal smushing (v=4), no whitespace break. The width is unlimited here;
// lines are split at dashes below instead of letting figlet wrap them.
function render(value) {
  return figlet
    .textSync(value, {
      font: 'Terrace',
      horizontalLayout: 'controlled smushing',
      verticalLayout: 'universal smushing',
      width: 10000,
      whitespaceBreak: false,
    })
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/^\n+|\n+$/g, '');
}

function measure(value) {
  return Math.max(...render(value).split('\n').map((line) => line.length));
}

// A text wider than MAX_WIDTH is split at its dashes, and the parts are packed
// into as few lines as possible: "http-errors" -> "http" / "errors"
const lines = [];
for (const part of text.split('-')) {
  const last = lines.length - 1;
  if (last >= 0 && measure(`${lines[last]}-${part}`) <= MAX_WIDTH) {
    lines[last] = `${lines[last]}-${part}`;
  } else {
    lines.push(part);
  }
}
// Each line is rendered on its own and separated by an empty line; rendering them
// together lets figlet smush them vertically into each other, which is unreadable
const art = lines.map((line) => render(line)).join('\n\n');

const block = `${START}\n\`\`\`text\n${art}\n\`\`\`\n${END}`;

const current = fs.existsSync(readmePath)
  ? fs.readFileSync(readmePath, 'utf8')
  : `# ${pkg.name}\n`;

const start = current.indexOf(START);
const end = current.indexOf(END);

const next =
  start !== -1 && end > start
    ? current.slice(0, start) + block + current.slice(end + END.length)
    : // A new banner is wrapped in prettier-ignore, otherwise Prettier reformats it
      `<!-- prettier-ignore-start -->\n${block}\n<!-- prettier-ignore-end -->\n\n${current}`;

// Missing: added at the top. Outdated: replaced. Up to date: the file is left untouched.
if (next !== current) fs.writeFileSync(readmePath, next);
