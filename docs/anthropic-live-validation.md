# Anthropic live validation

Use this smoke test only against an isolated Convex test deployment. It creates a synthetic Max-plan user, calls the four AI flows required by issue #75, verifies finalized token and credit accounting, checks the duplicate-request guard, and removes the fixture in a `finally` block.

The script does not read an Anthropic key locally. The key remains a server-side Convex environment variable, and output is limited to pass/fail status and accounting metadata. Prompts, generated content, and secret values are not printed.

## Runbook

1. Confirm that the selected Convex deployment is an isolated test deployment.
2. Deploy the current functions:

   ```bash
   npm run convex:once
   ```

3. Configure `EVO_AI_API_KEY` through the Convex environment variable command or dashboard. Do not place the key in `.env.local`, command history, an issue, or a PR.
4. Ensure `EVO_AI_PROVIDER` is unset or set to `anthropic`. Optionally set `EVO_AI_MODEL`; otherwise the app uses `claude-haiku-4-5`.
5. Run:

   ```bash
   npm run convex:anthropic-validate
   ```

A passing run reports all four flows, positive input/output token accounting, 11 finalized credits, and the controlled duplicate-request failure. A missing key fails before any fixture is created. Any later failure still attempts fixture cleanup.

Do not close #75 until this command passes using a real Anthropic key. Remove the test deployment key afterward if it is no longer needed.
