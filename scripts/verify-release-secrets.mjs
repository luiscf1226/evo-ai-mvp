#!/usr/bin/env node
/**
 * Release secret audit for #92.
 * - Ensures server-only env var names never appear outside documented allowlists.
 * - Scans the exported client bundle for forbidden secret names and non-placeholder values.
 */
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const repoRoot = process.cwd();
const forbiddenNames = [
  'EVO_AI_API_KEY',
  'REVENUECAT_WEBHOOK_AUTH',
  'AUTH_RESEND_KEY',
  'BREVO_API_KEY',
  'FEEDBACK_ADMIN_SECRET',
  'EVO_SPEECH_API_KEY',
];
const allowedPathPatterns = [
  /^\.env\.example$/,
  /^README\.md$/,
  /^docs\//,
  /^QA_CHECKLIST/,
  /^convex\//,
  /^scripts\/validate-anthropic\.mjs$/,
  /^scripts\/verify-release-secrets\.mjs$/,
  /^\.github\//,
  /^package\.json$/,
  /^package-lock\.json$/,
];

function walkFiles(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '.git' || entry === 'dist') continue;
    const path = join(dir, entry);
    const stats = statSync(path);
    if (stats.isDirectory()) walkFiles(path, files);
    else files.push(path);
  }
  return files;
}

function isAllowedReference(relativePath) {
  return allowedPathPatterns.some((pattern) => pattern.test(relativePath));
}

function scanRepoReferences() {
  const violations = [];
  for (const filePath of walkFiles(repoRoot)) {
    const relativePath = relative(repoRoot, filePath);
    if (relativePath === '.env' || relativePath === '.env.local') continue;
    if (!/\.(ts|tsx|js|mjs|json|md|yml|yaml|html|example|env)$/.test(relativePath)) continue;

    const contents = readFileSync(filePath, 'utf8');
    for (const name of forbiddenNames) {
      if (!contents.includes(name)) continue;
      if (isAllowedReference(relativePath)) continue;
      violations.push(`${relativePath} references ${name}`);
    }
  }
  return violations;
}

function readEnvExamplePlaceholders() {
  const examplePath = join(repoRoot, '.env.example');
  const contents = readFileSync(examplePath, 'utf8');
  const issues = [];
  for (const line of contents.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const [, value = ''] = trimmed.split('=');
    if (/secret|sk-|apikey|password/i.test(value.trim())) {
      issues.push(`.env.example contains a non-blank secret-like value: ${trimmed}`);
    }
  }
  return issues;
}

function collectBundleFiles(dir, files = []) {
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const stats = statSync(path);
    if (stats.isDirectory()) collectBundleFiles(path, files);
    else files.push(path);
  }
  return files;
}

function scanBundleDir(distDir, label) {
  const violations = [];
  const bundleFiles = collectBundleFiles(distDir);
  if (bundleFiles.length === 0) {
    violations.push(`No bundle files found under ${label} (${relative(repoRoot, distDir)})`);
    return violations;
  }

  for (const filePath of bundleFiles) {
    const contents = readFileSync(filePath, 'utf8');
    for (const name of forbiddenNames) {
      if (contents.includes(name)) {
        violations.push(
          `${label}: ${relative(repoRoot, filePath)} contains forbidden name ${name}`,
        );
      }
    }
  }
  return violations;
}

function scanConfiguredSecretValues(distDirs) {
  const violations = [];
  const probeValues = forbiddenNames
    .map((name) => ({ name, value: process.env[name]?.trim() }))
    .filter((entry) => entry.value && entry.value.length >= 8);

  if (probeValues.length === 0) return violations;

  for (const distDir of distDirs) {
    if (!existsSync(distDir)) continue;
    for (const filePath of collectBundleFiles(distDir)) {
      const contents = readFileSync(filePath, 'utf8');
      for (const { name, value } of probeValues) {
        if (contents.includes(value)) {
          violations.push(`${relative(repoRoot, filePath)} contains configured value for ${name}`);
        }
      }
    }
  }
  return violations;
}

function ensureExport(distDir, fresh) {
  if (!fresh && existsSync(distDir)) return;
  execSync('npm run expo:export', { cwd: repoRoot, stdio: 'inherit' });
}

function ensureLandingBuild(landingStaticDir, fresh) {
  if (!fresh && existsSync(landingStaticDir)) return;
  execSync('npm run landing:build', { cwd: repoRoot, stdio: 'inherit' });
}

const fresh = process.argv.includes('--fresh');
const skipExport = process.argv.includes('--no-export');
const distDir = join(repoRoot, 'dist');
const landingStaticDir = join(repoRoot, 'apps/landing/.next/static');
const failures = [...scanRepoReferences(), ...readEnvExamplePlaceholders()];

if (!skipExport) {
  ensureExport(distDir, fresh);
  failures.push(...scanBundleDir(distDir, 'expo'));
  ensureLandingBuild(landingStaticDir, fresh);
  failures.push(...scanBundleDir(landingStaticDir, 'landing'));
  failures.push(...scanConfiguredSecretValues([distDir, landingStaticDir]));
} else if (existsSync(distDir)) {
  failures.push(...scanBundleDir(distDir, 'expo'));
  if (existsSync(landingStaticDir)) {
    failures.push(...scanBundleDir(landingStaticDir, 'landing'));
  }
  failures.push(...scanConfiguredSecretValues([distDir, landingStaticDir]));
}

if (failures.length > 0) {
  console.error('Release secret audit failed:\n');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log('Release secret audit passed.');
