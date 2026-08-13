import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const releaseType = process.argv[2] ?? 'patch';
if (!['patch', 'minor', 'major'].includes(releaseType)) {
  throw new Error('Uso: npm run android:version -- [patch|minor|major]');
}

const root = resolve(import.meta.dirname, '..');
const packagePath = resolve(root, 'package.json');
const appPath = resolve(root, 'app.json');
const gradlePath = resolve(root, 'android/app/build.gradle');
const packageJson = JSON.parse(readFileSync(packagePath, 'utf8'));
const appJson = JSON.parse(readFileSync(appPath, 'utf8'));
const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(packageJson.version);
if (!match) throw new Error(`Versión semver no válida: ${packageJson.version}`);

let [, major, minor, patch] = match.map(Number);
if (releaseType === 'major') [major, minor, patch] = [major + 1, 0, 0];
if (releaseType === 'minor') [minor, patch] = [minor + 1, 0];
if (releaseType === 'patch') patch += 1;
const version = `${major}.${minor}.${patch}`;

const gradle = readFileSync(gradlePath, 'utf8');
const versionCodeMatch = /versionCode\s+(\d+)/.exec(gradle);
if (!versionCodeMatch) throw new Error('No encontré versionCode en android/app/build.gradle');
const versionCode = Number(versionCodeMatch[1]) + 1;
const nextGradle = gradle
  .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
  .replace(/versionName\s+"[^"]+"/, `versionName "${version}"`);

packageJson.version = version;
appJson.expo.version = version;
appJson.expo.android.versionCode = versionCode;
writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`);
writeFileSync(appPath, `${JSON.stringify(appJson, null, 2)}\n`);
writeFileSync(gradlePath, nextGradle);

console.log(`Android version updated: ${version} (${versionCode})`);
