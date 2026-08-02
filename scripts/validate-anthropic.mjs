import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';

function runConvex(functionName, args = {}, identity) {
  const commandArgs = ['convex', 'run', functionName, JSON.stringify(args)];
  if (identity) commandArgs.push('--identity', JSON.stringify(identity));
  const result = spawnSync('npx', commandArgs, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (result.status !== 0) {
    throw new Error(`${functionName} failed before returning a controlled result.`);
  }
  return JSON.parse(result.stdout);
}

function requireSuccess(label, result) {
  if (!result?.ok) {
    const code = result?.error?.code || 'UNKNOWN_CONTROLLED_FAILURE';
    throw new Error(`${label} returned ${code}.`);
  }
}

const runId = `${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`;
const requestIds = {
  plan: `anthropic-plan-${runId}`,
  coach: `anthropic-coach-${runId}`,
  morning: `anthropic-morning-${runId}`,
  night: `anthropic-night-${runId}`,
};
let fixture;

try {
  const readiness = runConvex('anthropicValidation:readiness');
  if (!readiness.ready) {
    throw new Error(
      'Anthropic validation is not ready. Configure EVO_AI_API_KEY and ensure EVO_AI_PROVIDER is anthropic.',
    );
  }

  fixture = runConvex('anthropicValidation:prepare', { runId });
  const identity = { subject: fixture.userId };

  const plan = runConvex(
    'planGenerator:generatePreview',
    { regenerate: false, requestId: requestIds.plan },
    identity,
  );
  requireSuccess('Plan generation', plan);
  if (plan.provider !== 'anthropic') throw new Error('Plan generation did not use Anthropic.');

  const coachArgs = {
    content: 'Ayúdame a elegir un primer paso pequeño para hoy.',
    conversationId: fixture.conversationId,
    requestId: requestIds.coach,
  };
  requireSuccess('Pet chat', runConvex('conversations:sendCoachMessage', coachArgs, identity));

  requireSuccess(
    'Morning check-in',
    runConvex(
      'checkIns:morningCheckIn',
      {
        availableMinutes: 30,
        energy: 3,
        mood: 4,
        obstacle: 'Tengo poco tiempo antes del trabajo.',
        priority: 'Leer y conservar energía para el resto del día.',
        requestId: requestIds.morning,
      },
      identity,
    ),
  );

  requireSuccess(
    'Night reflection',
    runConvex(
      'reflections:nightReflection',
      {
        reflection:
          'Completé la primera misión. No pude terminar la segunda y la tercera se sintió pesada.',
        requestId: requestIds.night,
      },
      identity,
    ),
  );

  const duplicate = runConvex('conversations:sendCoachMessage', coachArgs, identity);
  if (duplicate?.ok || duplicate?.error?.code !== 'AI_REQUEST_ALREADY_FINALIZED') {
    throw new Error('Duplicate request did not return the expected controlled failure.');
  }

  const summary = runConvex('anthropicValidation:summarize', {
    requestIds,
    userId: fixture.userId,
  });
  if (
    !summary.allSucceeded ||
    !summary.tokenAccountingValid ||
    summary.totalCredits !== summary.expectedCreditTotal
  ) {
    throw new Error('Anthropic usage finalization or token/credit accounting was invalid.');
  }

  console.log(
    'Anthropic validation passed: 4/4 flows, token accounting, 11 credits, duplicate guard.',
  );
} finally {
  if (fixture?.userId) {
    runConvex('anthropicValidation:cleanup', { userId: fixture.userId });
  }
}
