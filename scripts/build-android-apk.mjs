import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const root = resolve(import.meta.dirname, '..');
const androidDir = resolve(root, 'android');
const sdkRoot = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;

if (!sdkRoot || !existsSync(resolve(sdkRoot, 'platforms/android-36'))) {
  console.error('Android SDK API 36 no está instalado. Instálalo en Android Studio → SDK Manager.');
  process.exit(1);
}

const initScript = resolve(tmpdir(), `evo-skip-posthog-${process.pid}.gradle`);
writeFileSync(
  initScript,
  `gradle.taskGraph.whenReady { graph ->\n  graph.allTasks.findAll { it.name.contains('PostHogUpload') }.each { it.enabled = false }\n}\n`,
);

const result = spawnSync('./gradlew', [':app:assembleRelease', '--init-script', initScript], {
  cwd: androidDir,
  stdio: 'inherit',
  env: { ...process.env, ANDROID_HOME: sdkRoot, ANDROID_SDK_ROOT: sdkRoot, NODE_ENV: 'production' },
});
rmSync(initScript, { force: true });
if (result.status !== 0) process.exit(result.status ?? 1);

console.log(`\nAPK listo: ${resolve(androidDir, 'app/build/outputs/apk/release/app-release.apk')}`);
