# Emails

Send a transactional email with a React Email template, its messages in every locale, a purpose in the module's constants, a rate-limited send through Resend and its tests, when a use case sends an email.

## Read first

- `content/docs/guides/email-templates.en-US.mdx` for the template, the messages, the sending use case and who sends what.
- `src/presentation/emails/verify-email.tsx` as the template to copy, and `src/modules/verification/use-cases/send-verify-email.ts` as the use case that sends it.
- `src/modules/verification/use-cases/__test__/send-reset-password-email.test.ts` as the test of a sending use case.
- The vendor skills `react-email` and `resend`.

## Steps

- Add the template as `src/presentation/emails/<name>.tsx`, rendered inside `EmailLayout`. It reads its texts with `useTranslations`, takes as props only the data it shows and holds markup only; `sendEmail` gives it the locale and the messages.
- Add `messages/<locale>/emails.<name>.json` in all nine locales with a `subject` key, ICU arguments for every value the code defines and each locale's form of address, and its name to `NAMESPACES.EMAILS`.
- Name the email's purpose in `EMAIL_PURPOSE` of the sending module's object in `<module>.constants.ts`.
- Send it from the use case that owns the action: load the subject with `loadTranslator`, build absolute links with `localizePathname`, and call `sendEmail` from `src/integrations/resend/resend.utils.ts` with the `namespace` of its texts and `idempotency: { purpose, token }`.
- Take the token from the record or the link that triggered the email, so a retry never sends twice, and use `crypto.randomUUID()` where two sends can carry the same token.
- Pass the recipient's locale from the callback URL, the page or the stored record; an email to the site owner goes in the default locale.
- Rate-limit the send: a server function that sends email runs `withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey })`, and an email a visitor can trigger without an account also calls `withinRecipientRateLimit` from `src/modules/rate-limit/rate-limit.server.ts`.
- For an email that Better Auth triggers, set the option in `src/integrations/better-auth/auth.server.ts`, or change the plugin that sends it. That folder is under human review: name it, with the reason, in the commit message and the pull request, because a person reads it before the merge.
- Add the template, its namespace and its use case to the template table of `content/docs/features/email.<locale>.mdx` in every locale.
- When the email belongs to an optional feature, name the template and its test in `src/modules/_core/constants/optional-feature.ts`.
- Test the template in `src/presentation/emails/__test__/` in every locale, and the use case against the Resend double with `getSentEmails` from `src/lib/testing/mocks/resend.ts`; tests never contact Resend.

## Done when

- `bun run check:i18n` and `bun run check:types` exit 0.
- `bun run test:coverage` exits 0 at 100%, `src/integrations/resend/__test__/email-purposes.test.ts` included.
- The use case's test finds the email in `getSentEmails()` with the recipient, the subject and the links in the recipient's locale.

## Mistakes these steps prevent

- Raw tokens in Resend idempotency keys passed its 256-character limit for long addresses; `sendEmail` now hashes the token into `<purpose>/<SHA-256>` (#95).
- Verification, password reset and newsletter emails had no limit per address until `withinRecipientRateLimit` capped each kind per hour (#101).
- A link requested in the same second as the previous one carried the same Better Auth token and was dropped as a retry, so those emails key each send with `crypto.randomUUID()` (#261).
- Email purposes sat in one shared list until each module named its own in its constants, which a test keeps unique across modules (#361).
- The owner's newsletter notification fixed the default locale inside the template instead of rendering in the `locale` its sender passed (#439).

## Not covered by checks

- Whether a server function that sends email runs `withRateLimit`, and whether an email a visitor triggers calls `withinRecipientRateLimit`; no test ties them.
- Whether the email reaches each recipient in their own locale.
- Whether the email features page, `content/docs/features/email.<locale>.mdx`, lists the new template.
