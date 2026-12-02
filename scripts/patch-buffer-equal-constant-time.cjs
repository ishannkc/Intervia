#!/usr/bin/env node
'use strict';

/**
 * Patches installed copies of buffer-equal-constant-time@1.0.1.
 *
 * The published package reads `require('buffer').SlowBuffer.prototype` at
 * module load time. Node.js 26 removed the long-deprecated SlowBuffer export,
 * so requiring it crashes with "Cannot read properties of undefined (reading
 * 'prototype')". That crash propagates through jwa -> jws -> jsonwebtoken /
 * firebase-admin and breaks server rendering with:
 *
 *   Error: Failed to load external module firebase-admin/app
 *
 * This script replaces the broken implementation with the local fork in
 * vendor/buffer-equal-constant-time. It runs from the "postinstall" script so
 * `npm install` and `npm ci` both end up with a working dependency tree.
 *
 * See vendor/buffer-equal-constant-time/README.md for details.
 */

const fs = require('node:fs');
const path = require('node:path');

const PACKAGE_NAME = 'buffer-equal-constant-time';
const ROOT = path.join(__dirname, '..');
const REPLACEMENT = fs.readFileSync(
  path.join(ROOT, 'vendor', PACKAGE_NAME, 'index.js'),
  'utf8',
);

let patched = 0;
let alreadyPatched = 0;

function patchPackage(directory) {
  const manifestPath = path.join(directory, 'package.json');
  const entryPath = path.join(directory, 'index.js');

  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch {
    return false;
  }

  if (manifest.name !== PACKAGE_NAME || !fs.existsSync(entryPath)) {
    return false;
  }

  const current = fs.readFileSync(entryPath, 'utf8');
  if (current === REPLACEMENT) {
    alreadyPatched += 1;
  } else if (current.includes('SlowBuffer')) {
    fs.writeFileSync(entryPath, REPLACEMENT);
    patched += 1;
    console.log(
      `[patch] buffer-equal-constant-time -> ${path.relative(ROOT, entryPath)}`,
    );
  }

  return true;
}

function walk(directory, depth) {
  if (depth > 10) {
    return;
  }

  let entries;
  try {
    entries = fs.readdirSync(directory, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    // Skip symlinks to avoid loops (npm installs real directories).
    if (!entry.isDirectory()) {
      continue;
    }

    const child = path.join(directory, entry.name);

    if (entry.name === PACKAGE_NAME && patchPackage(child)) {
      continue;
    }

    walk(child, depth + 1);
  }
}

walk(path.join(ROOT, 'node_modules'), 0);

if (patched === 0 && alreadyPatched === 0) {
  console.log(
    '[patch] buffer-equal-constant-time not installed, nothing to patch',
  );
} else if (patched > 0) {
  console.log(
    `[patch] buffer-equal-constant-time patched (${patched} file(s) updated, ${alreadyPatched} already current)`,
  );
}
