---
name: write-content
description: Writes SaaSy Land docs, changelog entries, messages and public copy in nine locales with the glossaries, style guides and values from the code, true and useful to a visitor. Use when writing docs, copy, translations, posts or the changelog.
---

The task's explicit instructions take precedence over this skill; it is a checklist, not a script.

## Read first

- `content/docs/conventions/translations.en-US.mdx` for locales, messages, forms of address and values from the code.
- `content/docs/conventions/german-style.en-US.mdx` and `content/docs/conventions/polish-style.en-US.mdx`.
- `.agents/skills/implement-feature/references/translations.md` for messages and their checks.

## Steps

Copy this list into your reply and tick each item as it passes.

- [ ] Write the English first, then every other locale as native copy, not a calque: the form of address each locale uses, and the terms of `src/platform/translations/german-glossary.ts` and `src/platform/translations/polish-glossary.ts`.
- [ ] Put every user-facing string in `messages/<locale>/<namespace>.json` for all nine locales, with ICU arguments for every value the code defines.
- [ ] Never type a number or a setting the code defines: print it with `<RepositoryFact>` or `<RepositoryTable>` in docs, and with a value from `REPOSITORY_FACTS` or `src/data` in messages.
- [ ] A docs page exists in all nine locales with its `meta.<locale>.json` entry, quotes real files in code blocks titled with their path, and links pages by their canonical `/docs/` path. A moved page gets a 301 in `MOVED_PAGES` (`src/data/moved-pages.ts`), and an entry that pointed to it is retargeted, so no redirect chains.
- [ ] Public copy states only what is true and useful to a visitor: check each product claim against the code (what the CLI writes today is available, the rest is arriving), leave out internal milestones and planning, and date and link every research figure you cite. A claim the code does not back does not go out: make the code true only when the task asks for it; otherwise write what the code does and say so in the report.
- [ ] Once the pull request has its number, write `content/changelog/<number>.<locale>.mdx` in all nine locales as one-line bullets without a date.
- [ ] A change to what the landing page or the features page shows records the README media again with `bun run readme:media`, and the README states only values the code defines.
- [ ] Check that changed labels fit a 360 px window in all nine locales, starting with de-DE and pl-PL.

## Done when

- `bun run check:content` exits 0.
- `bun run check:i18n` exits 0.
- `bun run check:glossary` exits 0.
- `bun run check` exits 0.

## Not covered by checks

- Whether the copy is true to the code and useful to a visitor.
- Whether a translation reads as native copy rather than a calque.
