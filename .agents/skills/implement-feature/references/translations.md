# Translations

Write or change user-facing strings in every locale, with ICU arguments, one form of address per locale, no-break spaces and the German and Polish glossaries, when a message or any non-English copy changes.

## Read first

- `content/docs/conventions/translations.en-US.mdx` for namespaces, one translator per component, ICU messages, the form of address, no-break spaces, headings and numbers that are measured.
- `content/docs/conventions/german-style.en-US.mdx` for German copy and its glossary.
- `content/docs/conventions/polish-style.en-US.mdx` for Polish copy and its glossary.
- `src/modules/_core/constants/german-glossary.ts`, which decides every German term.
- `src/modules/_core/constants/polish-glossary.ts`, which decides every Polish term.

## Steps

- Write the English message first in `messages/en-US/<namespace>.json`, then the same key in every other locale in the same commit. A shared component's copy goes in its own `components.custom.<file>` namespace, never in a page namespace.
- Call `useTranslations` once per component, with its namespace, and name the result `t`; a component that needs two namespaces calls it without one and uses full keys.
- Write each key as a plain string and choose between two messages, `isPending ? t("submitting") : t("submit")`, never between two keys inside one call, so the editor shows the text; `code-style/no-conditional-message-key` checks it.
- Write plurals, numbers and dates in ICU syntax inside the message, never by joining strings in code, and declare a numeric argument as one, as in `{count, number}`.
- Pass counts, prices, file paths and commands as arguments from `REPOSITORY_FACTS`, a constants file or the branding, never typed into a message, so no locale can translate or misquote them.
- Format dates, numbers, prices and lists with `useFormat` (`src/hooks/intl/use-format.ts`) and a named format from `I18N.FORMATS`; `format.date` without a format prints a date with its time.
- Write each locale as a native speaker would: read the English, write its meaning, and take the terms the locale's messages already use. Keep code identifiers, file paths, commands and product names as they are, and leave Markdown backticks out of messages, which do not render them.
- Address the reader in the one form that `FORMS_OF_ADDRESS` in `src/modules/_core/constants/forms-of-address.ts` gives the locale, as [One form of address](../../../../content/docs/conventions/translations.en-US.mdx#one-form-of-address) describes.
- Write U+00A0 wherever `TRANSLATIONS.NO_BREAK_SPACES` in `src/modules/_core/constants/translations.ts` asks for one, as [No-break spaces](../../../../content/docs/conventions/translations.en-US.mdx#no-break-spaces) describes. Join the words of a name in `PRODUCT_NAMES` with it too, and never write U+202F, which the site's typeface lacks.
- Put a number before its word instead of joining them with a hyphen, and write the longer form of two abbreviations that a hyphen would join, such as `Umsatzsteuer-ID`.
- End every heading and card title of a marketing page with its locale's full stop, question mark or exclamation mark, and end no label, button, browser title or docs heading with a full stop.
- Take every German and Polish term from its glossary; add a term the glossary does not decide yet to `src/modules/_core/constants/german-glossary.ts` or `src/modules/_core/constants/polish-glossary.ts` first, in the same pull request.
- In a translated docs page, copy code blocks byte for byte and keep the English page's inline code, components, links and table rows.
- When a label gets longer in any locale, check that the page still fits a 360 px window without sideways scrolling (`content/docs/conventions/components.en-US.mdx`).

## Done when

- `bun run check:i18n` exits 0.
- `bun run check:glossary` exits 0.
- `bun run check:content` exits 0 when a docs page, a post or a changelog entry changed.
- `bun run test` exits 0, with `src/integrations/use-intl/__test__/enum-labels.test.ts` labelling every constant the site shows in every locale.

## Mistakes these steps prevent

- German pages switched between du and Sie, even on one screen, until the checks failed a form of address the locale does not use (#220).
- The landing page's list of claims showed translated file paths and a command that does not exist in five locales, until paths and commands became arguments from `REPOSITORY_FACTS` (#169).
- Safari joins a date and its time with "at", so one format for both rendered other text than the server and broke hydration; a date with its time is the `common.dateTime` message (#147).
- A percent sign could start a line until German, Spanish and French put U+00A0 before it and the other locales no space at all (#472).
- The Ukrainian toast after signing in was a calque of "Signed in successfully!" until it read «Вхід виконано.» (#439).
- The German glossary check missed a forbidden English term at the end of a hyphenated compound (#610).

## Not covered by checks

- Whether a translation reads as native copy: the checks find listed terms, forms of address and marks, not calques.
- Terms in Spanish, French, Italian, Japanese, Brazilian Portuguese and Ukrainian, which have no glossary yet.
- A verb form that only the meaning of the sentence tells apart, such as Spanish `ejecute`.
- Whether the changed copy still fits a 360 px window.
