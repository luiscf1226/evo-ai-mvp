const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * Keep iOS Release/Debug bundles working when PostHog CLI credentials are absent.
 * The upstream posthog-xcode.sh hard-fails if posthog-cli is missing or upload fails;
 * for local/EAS preview builds we still want a shippable app binary.
 */
function patchPosthogXcodeScript(projectRoot) {
  const scriptPath = path.join(
    projectRoot,
    'node_modules/posthog-react-native/tooling/posthog-xcode.sh',
  );
  if (!fs.existsSync(scriptPath)) return;

  let contents = fs.readFileSync(scriptPath, 'utf8');
  if (contents.includes('EVO_POSTHOG_CLI_RESILIENCE')) return;

  contents = contents.replace(
    `if [ -z "$PH_CLI_PATH" ] || [ ! -x "$PH_CLI_PATH" ]; then
  echo "error: posthog-cli not found"
  exit 1
fi`,
    `if [ -z "$PH_CLI_PATH" ] || [ ! -x "$PH_CLI_PATH" ]; then
  # EVO_POSTHOG_CLI_RESILIENCE
  echo "warning: posthog-cli not found; bundling without PostHog sourcemap upload"
  set +x +e
  if [ "$#" -gt 0 ]; then
    "$@"
    exit $?
  fi
  /bin/sh "$REACT_NATIVE_XCODE_DEFAULT"
  exit $?
fi`,
  );

  contents = contents.replaceAll(
    '"$PH_CLI_PATH hermes clone',
    '"$PH_CLI_PATH --no-fail hermes clone',
  );
  contents = contents.replaceAll(
    '"$PH_CLI_PATH hermes upload',
    '"$PH_CLI_PATH --no-fail hermes upload',
  );

  contents = contents.replace(
    `else
  print_command_error "posthog-cli hermes clone" "$CLONE_EXIT_CODE" "$CLI_CLONE_OUTPUT"
  exit $CLONE_EXIT_CODE
fi`,
    `else
  # EVO_POSTHOG_CLI_RESILIENCE
  print_command_error "posthog-cli hermes clone" "$CLONE_EXIT_CODE" "$CLI_CLONE_OUTPUT"
  echo "warning: continuing build without PostHog hermes clone"
fi`,
  );

  contents = contents.replace(
    `else
  print_command_error "posthog-cli hermes upload" "$UPLOAD_EXIT_CODE" "$CLI_UPLOAD_OUTPUT"
  exit $UPLOAD_EXIT_CODE
fi`,
    `else
  # EVO_POSTHOG_CLI_RESILIENCE
  print_command_error "posthog-cli hermes upload" "$UPLOAD_EXIT_CODE" "$CLI_UPLOAD_OUTPUT"
  echo "warning: continuing build without PostHog hermes upload"
fi`,
  );

  fs.writeFileSync(scriptPath, contents);
}

/**
 * Android invokes the PostHog CLI directly from posthog.gradle. Unlike the
 * iOS shell integration, it has no non-fatal fallback by default. Keep an
 * unavailable PostHog API (or intentionally absent symbol-upload credentials)
 * from failing an otherwise valid Android binary.
 */
function patchPosthogAndroidGradle(projectRoot) {
  const scriptPath = path.join(
    projectRoot,
    'node_modules/posthog-react-native/tooling/posthog.gradle',
  );
  if (!fs.existsSync(scriptPath)) return;

  let contents = fs.readFileSync(scriptPath, 'utf8');
  if (contents.includes('EVO_POSTHOG_CLI_RESILIENCE')) return;

  const cloneCommand = 'args.addAll(["hermes", "clone",';
  const uploadCommand = 'args.addAll(["hermes", "upload",';
  if (!contents.includes(cloneCommand) || !contents.includes(uploadCommand)) {
    console.warn('Unable to patch PostHog Android CLI upload task; upstream format changed.');
    return;
  }

  contents = contents.replace(
    cloneCommand,
    '// EVO_POSTHOG_CLI_RESILIENCE: do not fail builds when symbol upload fails.\n                            args.addAll(["--no-fail", "hermes", "clone",',
  );
  contents = contents.replace(
    uploadCommand,
    'args.addAll(["--no-fail", "hermes", "upload",',
  );
  fs.writeFileSync(scriptPath, contents);
}

function withPosthogCliResilience(config) {
  config = withDangerousMod(config, [
    'ios',
    async (config) => {
      patchPosthogXcodeScript(config.modRequest.projectRoot);
      return config;
    },
  ]);

  return withDangerousMod(config, [
    'android',
    async (config) => {
      patchPosthogAndroidGradle(config.modRequest.projectRoot);
      return config;
    },
  ]);
}

module.exports = withPosthogCliResilience;
