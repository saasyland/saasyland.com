---
name: implement-feature
description: Implements a SaaSy Land feature end to end, from the plan and code placement to tests, flow entry, docs in nine locales and done checks. Use when asked to build or change a feature, page, server function, API route, table, form or email.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `AGENTS.md`, sections "Where code goes" and "Rules without exceptions".

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Read the conventions page for each kind of code the feature needs, listed in `content/docs/conventions/index.en-US.mdx`.
- [ ] Write a short plan in your reply: what the feature must do, the user or admin flows it adds or changes, the files it touches, and any path under human review it needs. Change such a path only when the feature needs it, and name it, with the reason, in the commit message and the pull request, because a person reads it before the merge.
- [ ] Put each part where `AGENTS.md` says, and open the reference for every kind of code you write:
  - a new table: `references/table-module.md`;
  - a schema change or migration: `references/database-schema.md`;
  - a server function or use case: `references/server-function.md`;
  - a page or layout: `references/route.md`;
  - a form or dialog: `references/form.md`;
  - a list with columns: `references/data-table.md`;
  - an email: `references/email.md`;
  - a secret or environment variable: `references/env-variables.md`;
  - any user-facing string: `references/translations.md`.
- [ ] Copy the example each reference names instead of starting from nothing, and keep every rule of `AGENTS.md`: no comments but a one-line link, no `as` casts or disables, no `unknown` where a library, table or module names the type, no `Proxy` or `Reflect` where a plain function does it, JSON text only where it leaves the program, named constants, Zod at the boundaries.
- [ ] Put every constant, type and Zod schema that a second file reads in the file of its kind: of the table in `src/modules/<table>/`, of the vendor in `src/integrations/<vendor>/`, of neither in `src/modules/_core/{constants,types,zod}/<topic>.ts`. `src/lib/` holds functions, never these ([Files and naming](../../../content/docs/conventions/files-and-naming.en-US.mdx#constants-types-and-schemas)).
- [ ] An optional feature names its files, paths and permissions in `src/modules/_core/constants/optional-feature.ts`; when `bun run check:features` cannot prune a reference, move the code instead of adding an exception.
- [ ] Write the tests with the code: unit and component tests that assert behaviour with `toStrictEqual` and the code's own constants, use the typed doubles and [shared helpers](../../../content/docs/testing/writing-tests.en-US.mdx#shared-helpers), and write a step that a second test needs once, keeping coverage at 100% by deleting unreachable branches rather than reaching them with stubs.
- [ ] Register every flow the feature adds or changes in `e2e/data/<feature>.flows.ts` with the Playwright test that performs it, or the reason it has none yet; write the test with the `test-flow` skill.
- [ ] Put every string in all nine locales, and leave every text true with the `write-content` skill: the docs, the skills, the README, the blog posts and the site copy say in every locale what the code now does, and the roadmap no longer lists what ships. A change to what the landing page or the features page shows records the README media again with `bun run readme:media`.
- [ ] For UI, build from the shadcn and React Aria controls of `content/docs/conventions/components.en-US.mdx`, check a 360 px window in all nine locales, starting with de-DE and pl-PL, and the desktop width, add a new public template to `e2e/specs/small-phone.spec.ts`, and keep controls working before JavaScript loads (`content/docs/conventions/performance/index.en-US.mdx`).
- [ ] Run the tests of the code you changed and the browser specs of its flows, then ship with the `ship-change` skill.

## Done when

- `bun run check`, `bun run test:coverage` at 100% and `bun run build:test` exit 0 in the pull request's CI run.
- `bun run check:features` exits 0 when the feature is optional.
- The browser specs the feature touches pass on a free port from 3020 to 3029.

## Not covered by checks

- Whether the plan matches what was asked, and whether every flow it changes is in the flow list.
- Whether a component reads its own translations and data instead of taking them through props.
- Whether a loader awaits only what the first flush needs.
- Whether the docs, the posts, the roadmap and the site copy describe what the code now does.

## References

- `references/table-module.md`
- `references/database-schema.md`
- `references/server-function.md`
- `references/route.md`
- `references/form.md`
- `references/data-table.md`
- `references/email.md`
- `references/env-variables.md`
- `references/translations.md`
