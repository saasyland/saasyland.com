---
name: writing-a-skill
description: Writes or changes one of SaaSy Land's own agent skills to the repository's skill format, with its docs page in every locale and the checks that keep both true. Use when creating or editing a skill in .agents/skills.
disable-model-invocation: true
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `content/docs/agents/skills/index.en-US.mdx` for the format and the checks.
- `.agents/skills/finishing-a-change/SKILL.md` as the example to copy.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Choose a gerund name of lowercase words and hyphens, such as `adding-a-route`, that no vendor skill in `skills-lock.json` uses.
- [ ] Create `.agents/skills/<name>/SKILL.md` with `name` equal to the folder and a third-person `description` of at most 250 characters that says what the skill does and when to use it. Add `disable-model-invocation: true` when only a person should start it.
- [ ] Write the body in these sections, in this order: Read first, Steps, Done when, Gotchas, Enforced by, Not covered by checks, Docs. Keep it to 150 lines; move a long branch into `references/<branch>.md`, one folder deep.
- [ ] Open with one line saying that the task's explicit instructions take precedence over the skill.
- [ ] In Read first, name the conventions or guides pages by repository path, and the file to copy.
- [ ] Write Steps as a `- [ ]` checklist the agent copies into its reply. Pair every prohibition with what to do instead.
- [ ] Write Done when as commands that exit 0 and states anyone can observe.
- [ ] Take each Gotcha from a real fix: one line, ending with the pull request that fixed it.
- [ ] List under Enforced by, one per line in backticks, each script, path, lint rule or CI workflow that fails when a step is skipped.
- [ ] Link the skill into `.claude/skills/<name>` with a relative symbolic link to `../../.agents/skills/<name>`.
- [ ] Write `content/docs/agents/skills/<name>.<locale>.mdx` in every locale with `<SkillChecks>` and `<SkillFile>`, and add a link back to it from each docs page the skill reads first.
- [ ] Add the skill to the task list in `AGENTS.md`.
- [ ] Run the skill on two or three past tasks with and without it, and keep it only if it changes the result.

## Done when

- `bun run check:agent-files` and `bun run check:skills` exit 0.
- `bun run check:content` exits 0 with the new page in every locale.
- A fresh agent session at the repository root lists the skill.

## Gotchas

- Skills installed a folder deeper, under a group folder, were invisible to Claude Code, Copilot and Gemini CLI.
- Every listed skill's description is loaded in every session, so a long description costs every task.
- An Enforced by line that names a check which was later renamed silently stops protecting anything; the check fails it now.

## Enforced by

- `bun run check:agent-files`
- `bun run check:skills`
- `bun run check:content`
- `scripts/check-agent-files.ts`
- `scripts/check-skills.ts`

## Not covered by checks

- Whether the steps are the ones agents actually skip in this codebase.
- Whether the skill changes the outcome of a task, which only a run with and without it shows.

## Docs

- `/docs/agents/skills/writing-a-skill`
