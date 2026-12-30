---
name: test-flow
description: Writes a Playwright test of one SaaSy Land user or admin flow end to end, with seeded data, an asserted outcome, its entry in the flow list and a run on a free test port. Use when adding or changing a flow, an e2e test or a browser spec.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `content/docs/conventions/testing.en-US.mdx` for the test layers, the flow list and the browser suite.
- `e2e/data/flows.ts` for the shape of a flow, and a spec in `e2e/specs/` for the same feature to copy.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Name the flow as one thing a user or an admin does, from the first page to the outcome they came for.
- [ ] Register it in `e2e/data/<feature>.flows.ts` with the test that performs it.
- [ ] Take the data from the seed: accounts from `e2e/data/accounts.ts` and records that `bun run db:reset:test` creates; add seed data in `e2e/data/<feature>.seed.ts`, which `scripts/seed-test.ts` applies, rather than creating it through the interface in each test.
- [ ] Drive the page as a user does, through roles and labels, with named constants for values and the messages of `messages/en-US/` for text.
- [ ] Assert the outcome the user came for: the saved record, the page they land on, the email the test inbox received. A test that only clicks through proves nothing.
- [ ] Wait for the page's own signals and settled requests instead of fixed timeouts, and leave a page only after its requests have finished.
- [ ] Pick a free port from 3020 to 3029 (`lsof -nP -iTCP:<port> -sTCP:LISTEN` prints nothing) and run `PLAYWRIGHT_BASE_URL=http://127.0.0.1:<port> bunx playwright test -c e2e e2e/specs/<spec>.spec.ts --project=chromium --project=webkit`, which resets the test database and builds the test Worker before it starts its own server. CI runs every spec in both browsers, so never skip a test in one: where the browsers differ, expect what each of them does, and put what Playwright can do only in Chromium in a test of its own with the tag `CHROMIUM_TAG` from `e2e/fixtures/chromium.ts`, beside the flow's test in both. Never stop or reuse a server you did not start.
- [ ] Run the test several times: CI fails a test that passes only on a retry, so fix a flaky test at its cause, never with a retry, a longer timeout or a fixed wait.
- [ ] Correct every text that the test proves wrong or makes outdated, in every locale: the docs, the skills, the README, the blog posts, the roadmap and the site copy. A flow without a browser test is in the roadmap's table of known gaps, which reads the flow list.

## Done when

- The test passes on a free port in `chromium` and in `webkit`.
- `bun run check:flows` exits 0 with the flow registered.
- `bun run check` exits 0.

## Not covered by checks

- Whether the test asserts the outcome rather than only the steps.
- Whether the flow list names every flow the feature has.
