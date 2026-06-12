#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(scriptPath), '..');
const extensionDir = path.join(repoRoot, 'extension');
const releaseDir = path.join(repoRoot, 'release');

export function buildPackageFileName({ name, version }) {
  return `${name}-${version}-chrome-web-store.zip`;
}

export function buildZipArgs(outputPath) {
  return ['-qr', outputPath, '.', '-x', '*.DS_Store', '-x', '__MACOSX/*'];
}

export function packageExtension({ packageJsonPath = path.join(repoRoot, 'package.json') } = {}) {
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const outputPath = path.join(releaseDir, buildPackageFileName(packageJson));

  fs.mkdirSync(releaseDir, { recursive: true });
  fs.rmSync(outputPath, { force: true });
  execFileSync('zip', buildZipArgs(outputPath), {
    cwd: extensionDir,
    stdio: 'inherit'
  });

  return outputPath;
}

if (process.argv[1] === scriptPath) {
  const outputPath = packageExtension();
  console.log(`Created ${outputPath}`);
}
