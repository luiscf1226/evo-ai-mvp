import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('frontend-review-part-1');
const captures = JSON.parse(await readFile(path.join(root, 'captures.json'), 'utf8'));
const htmlPath = path.join(root, 'index.html');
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

const updated = html.replace(pattern, replacement);
await writeFile(htmlPath, updated);
console.log(`Synced ${captures.length} screens into index.html`);
