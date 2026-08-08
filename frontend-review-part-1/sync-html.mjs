import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const repoRoot = path.resolve('.');
const root = path.join(repoRoot, 'frontend-review-part-1');
const capturesPath = path.join(root, 'captures.json');
const htmlPath = path.join(root, 'index.html');
const captures = JSON.parse(await readFile(capturesPath, 'utf8'));
const html = await readFile(htmlPath, 'utf8');

const screensArray = captures
  .map(
    (capture) =>
      `        [\n          '${capture.filename}',\n          '${capture.phase}',\n          '${capture.title.replace(/'/g, "\\'")}',\n          '${capture.url}',\n          '${capture.description.replace(/'/g, "\\'")}',\n        ]`,
  )
  .join(',\n');

const pattern = /const screens = \[\n[\s\S]*?\n      \]\.map/;
const replacement = `const screens = [\n${screensArray},\n      ].map`;

if (!pattern.test(html)) {
  throw new Error('Could not locate screens array in index.html');
}

await writeFile(htmlPath, html.replace(pattern, replacement));
await execFileAsync('npx', ['prettier', '--write', capturesPath, htmlPath], {
  cwd: repoRoot,
});
console.log(`Synced ${captures.length} screens into index.html and formatted review artifacts`);
