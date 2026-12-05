#!/usr/bin/env node
/**
 * Raises SpotCam's version number, in package.json and in package-lock.json.
 *
 *   npm run bump -- major   a major feature (1.4.2 -> 2.0.0)
 *   npm run bump -- minor   a minor feature or improvement (1.4.2 -> 1.5.0)
 *   npm run bump -- patch   a fix (1.4.2 -> 1.4.3)
 *
 * Every feature pull request runs this once: a major feature for the major bump, otherwise a minor one. The Settings page shows
 * the version, and the build records the time it was made (see utils/version.ts).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const level = process.argv[2];
if (!['major', 'minor', 'patch'].includes(level)) {
  console.error('Usage: npm run bump -- major|minor|patch');
  process.exit(1);
}

const root = resolve(import.meta.dirname, '..');
const pkgPath = resolve(root, 'package.json');
const lockPath = resolve(root, 'package-lock.json');

const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(pkg.version);
if (!match) throw new Error(`package.json version "${pkg.version}" is not MAJOR.MINOR.PATCH`);
let [major, minor, patch] = match.slice(1).map(Number);
if (level === 'major') [major, minor, patch] = [major + 1, 0, 0];
else if (level === 'minor') [minor, patch] = [minor + 1, 0];
else patch += 1;
const next = `${major}.${minor}.${patch}`;

pkg.version = next;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

// The lockfile repeats the version at the top (and for the root package), so it is changed too.
const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
lock.version = next;
if (lock.packages?.['']) lock.packages[''].version = next;
writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');

console.log(`SpotCam ${next}`);
