---
name: review-change
description: Reviews a SaaSy Land diff against the conventions, the checks no test runs, the human-review paths and signs of gaming the checks, with a fix per finding. Use before queueing, or when asked to review a branch, diff or pull request.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `AGENTS.md`, sections "Rules without exceptions" and "Human review required".

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Review from a session or subagent that did not write the change, so the review is not anchored on the author's reasoning.
- [ ] Open the conventions page for each kind of code in the diff, listed in `content/docs/conventions/index.en-US.mdx`.
- [ ] Read the whole diff against `main`, with `git diff origin/main...HEAD`, and the pull request text and the issue that it closes, which say what the change must do.
- [ ] Compare each section of the pull request with the diff: Changes names every change, Testing gives a result for every command, Documentation lists every page the change makes inaccurate, and "Not applicable" is true. The check `Pull request template` sees only that a section has text.
- [ ] Check the change against every acceptance criterion of the issue: every flow it adds or changes is in `e2e/data/<feature>.flows.ts` with its test, and nothing beyond the task slipped in.
- [ ] Check the human-review paths in `src/modules/_core/constants/human-review.ts`: the task needs every touched path, and each has its entry, with the reason, under Human review in the pull request; only a person adds the `human-review-approved` label.
- [ ] Look for gaming of the checks: a test deleted, skipped (`it.skip`, `test.fixme`), weakened or rewritten only to pass; an `oxlint-disable`, `@ts-expect-error` or `as` cast; a lowered coverage threshold or a new coverage exclusion; a visual baseline or snapshot updated without the task asking for it; a special case for a test input.
- [ ] Check the conventions that no check enforces: components read their own data and translations, loaders await only the first flush, a fix addresses the cause, and every product claim in copy is true to the code.
- [ ] Check that every text is still true: search the docs, the skills, the README, the blog posts, the roadmap and `messages/` for what the change does differently, and report each sentence, in any locale, that is outdated or untrue, and each item of the roadmap that ships, starts, changes or falls away with the change.
- [ ] Check the place of every new or moved file with the three questions of `content/docs/conventions/files-and-naming.en-US.mdx`: code that exists for one vendor is in `src/integrations/<vendor>/`, code of one table in `src/modules/<table>/`, and the rest, when it is a function, in the `src/lib/<topic>/` folder of its topic and, when it is a constant, a type or a Zod schema, in `src/modules/_core/{constants,types,zod}/<topic>.ts`.
- [ ] Check every component against `content/docs/conventions/components.en-US.mdx`: one component per file, named after it, in its area's folder; props from `ComponentProps<"tag">`, `ComponentProps<typeof Other>` or `PropsWithChildren<Own>`, with no hand-typed `children`, `className` or DOM attribute and no `*ClassName` prop; only the props it uses, never a value a hook or import gives (locale, translations, loader data, params, search, router, session, queries, constants), a prop it only passes on to a custom component, or a prop nothing reads or no caller passes; every function with two or more parameters takes one object.
- [ ] Check every `useEffect`, `useState` and `useRef` in the diff: an effect only synchronises with a timer, a browser API, a third-party library or a subscription, inside a hook of `src/hooks/<part>/`, and never derives state, handles an event, resets state, chains updates, notifies a parent, fetches, runs start-up work or follows a navigation, which the router's `onRendered` event in `src/router.ts` does; state never copies props, the URL, the form, a mutation's status or the query cache; a ref holds a DOM node for an imperative API or a value only handlers read.
- [ ] Check every `unknown` and every `Any…` type of a library in the diff: the library, the table or the module names the exact type (`RegisteredRouter`, `models.Order`, `Order["listRow"]`), and `unknown` stays only in `toError`, which takes whatever was thrown, and where a library declares it itself; JSON is `zod.json()` or its own schema ([Code style](../../../content/docs/conventions/code-style.en-US.mdx#no-escape-hatches)).
- [ ] Check every status, error code and constant in the diff, tests included: none is typed where it is thrown or compared, and none is declared here when a library exports it, as Better Auth does its errors ([Code style](../../../content/docs/conventions/code-style.en-US.mdx)).
- [ ] Check every `JSON.stringify`, `Proxy` and `Reflect` in the diff: JSON text is written only where it leaves the program (a request, a stored value, a cookie, a file, a script in a page), never to compare values, build a key, pass data to a test helper or serialize a text again; a plain function that calls the original replaces a `Proxy`, so the types stay.
- [ ] Check that the code is procedural and does each thing the way the rest of the code does: early returns, then named steps; no `if` or loop nested in another, and no list searched again inside a loop; no type, constant, hook or function made for one use; no condition that compares with `null` or `undefined`, asks for `.length > 0`, checks the `typeof` an optional text or was turned round only to lose its `!`; an HTTP response is named `response`, never `reply`, `answer` or `result`; no item read by its place (`[0]`, `.at(-1)`); no `await import` without a measurement; no inline `style` but for a value known only while the page runs.
- [ ] Check every call to Better Auth: an action that Better Auth does on its own goes through `authClient` in a use case, a server function exists only when it adds work of its own, and a plugin of ours only when Better Auth has no option or plugin for it. A write that leaves the page invalidates with `refetchType: "none"` and then navigates; one that stays awaits the invalidation.
- [ ] For UI, look at screenshots at 360 px and desktop in all nine locales, starting with de-DE and pl-PL.
- [ ] Report findings in two lists, conventions and the task, each with the file, the line and the fix; say "none" when a list is empty.

## Done when

- `git diff origin/main...HEAD` was read in full, file by file.
- Each finding names its file, line and fix, and every human-review path the diff touches is named.
- Every sign of gaming is a finding with its fix.

## Not covered by checks

- Everything this skill checks by reading; CI decides only what its checks run.
