---
name: write-skill
description: Writes or changes one of SaaSy Land's own agent skills, with its references, its docs page in every locale and its checks. Use when creating or editing a skill in .agents/skills.
disable-model-invocation: true
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `content/docs/agents/skills/index.en-US.mdx` for the shape of a skill and the checks that hold it.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Name the skill after the whole job it covers, as an imperative verb phrase in lowercase words and hyphens, such as `fix-bug`, that no vendor skill in `skills-lock.json` uses.
- [ ] Create `.agents/skills/<name>/SKILL.md` with `name` equal to the folder and a third-person `description` that says what the skill does and when to use it, in the words a task would use. Add `disable-model-invocation: true` when only a person should start it; its description then leaves the listing every agent loads.
- [ ] Open the body with one line saying that the task's explicit instructions take precedence over the skill.
- [ ] Write the steps in the order the job runs, as a `- [ ]` checklist under Steps, and pair every prohibition with what to do instead. An optional Read first section before them names the docs pages by repository path.
- [ ] Under Done when, list the commands that must exit 0 and the files or states anyone can check; under Not covered by checks, what only a reviewer catches.
- [ ] Move the detail of each kind of work into a file of the skill's own `references` folder, one level deep, named in `SKILL.md` under References, and end each with the mistakes it prevents and the pull request that fixed each one.
- [ ] Name only paths, scripts, constants, lint rules and checks the repository has; `bun run check:docs-references` and `bun run check:own-skills` fail on any other.
- [ ] Link the skill at `.claude/skills/<name>` with a relative link to `../../.agents/skills/<name>`.
- [ ] Write `content/docs/agents/skills/<name>.<locale>.mdx` in every locale with `<SkillFile name="<name>" />`, and link it from each docs page the skill reads first.
- [ ] Name the skill in the task index of `AGENTS.md`, unless only a person starts it.
- [ ] Correct every text that the skill makes outdated or untrue, in every locale: the docs, the skills, the README, the blog posts, the roadmap and the site copy.
- [ ] Run the skill on two or three past tasks, with and without it, and keep it only if it changes the result.

## Done when

- `bun run check:own-skills` exits 0.
- `bun run check:agent-files` exits 0.
- `bun run check:skills` exits 0, with the skill's description inside the listing budget.
- `bun run check:content` exits 0 with the new page in every locale.

## Not covered by checks

- Whether the steps are the ones agents skip in this codebase.
- Whether the skill changes the outcome of a task, which only a run with and without it shows.
