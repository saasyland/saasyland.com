---
name: investigate-issue
description: Investigates a reported SaaSy Land problem without changing code by reproducing it, reading console, network and Worker logs and measuring, then writes the cause with evidence. Use when something is broken, slow or wrong for an unknown reason.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `content/docs/guides/local-debugging.en-US.mdx` for logs, the local servers and the test database.
- `content/docs/conventions/performance/index.en-US.mdx` for how speed is measured here.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Change no code. Take notes in your reply or in a scratch file outside the repository.
- [ ] Believe the report and reproduce the reported state before guessing: the same page and locale, signed in or out with the same role, the same browser, and the same cached assets, such as an entry script cached from an older deploy.
- [ ] Read the evidence: the browser console, the network panel with status codes and cache headers, and the Worker's logs from `bun run dev` or the test build started with `bun run start:test --port <port>` on a free port from 3020 to 3029.
- [ ] For speed, measure instead of reasoning: at least five interleaved Lighthouse runs of each build on `bun run build:test` behind HTTP/2 with Brotli, compared by their medians.
- [ ] Narrow it down: the smallest page, request or test that still shows the problem, and the first commit that shows it when an older one does not.
- [ ] Rank a few causes that the evidence could tell apart, and test each against the evidence until one is left.
- [ ] Write the cause with its evidence: what you saw, the request or log line, the measurement, and the file and line where it happens.
- [ ] Hand the fix to the `fix-bug` skill, with the failing test it should start from.

## Done when

- The reported state is reproduced, or the report says exactly what was tried and why it did not reproduce.
- The cause is written with evidence that someone else can check.
- `git status` shows no change to tracked files.

## Not covered by checks

- Whether the evidence supports the cause rather than a guess.
- Whether the reproduction matches the reported state.
