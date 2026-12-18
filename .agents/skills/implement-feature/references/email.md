# Emails

Send a transactional email with a React Email template, its messages in every locale, a purpose in the module's constants, a rate-limited send through Resend and its tests, when a use case sends an email.

## Read first

- `content/docs/guides/email-templates.en-US.mdx` for the template, the messages, the sending use case and who sends what.
- `src/presentation/emails/verify-email.tsx` as the template to copy, and `src/modules/verification/use-cases/send-verify-email.ts` as the use case that sends it.
- `src/modules/verification/use-cases/__test__/send-reset-password-email.test.ts` as the test of a sending use case.
- The vendor skills `react-email` and `resend`.

## Steps

- Add the template as `src/presentation/emails/<name>.tsx`, rendered inside `EmailLayout`. It exports `<NAME>_NAMESPACE`, takes `locale` and `messages` as props, translates with `createTranslator` in the `locale` it is given and holds markup only.
- Add `messages/<locale>/emails.<name>.json` in all nine locales with a `subject` key, ICU arguments for every value the code defines and each locale's form of address.
- Name the email's purpose in the `<MODULE>_EMAIL_PURPOSE` object of the sending module's `<module>.constants.ts`.
- Send it from the use case that owns the action: load the messages with `loadNamespace`, build absolute links with `localizePathname`, and call `sendEmail` from `src/integrations/resend/resend.utils.ts` with `idempotency: { purpose, token }`.
- Take the token from the record or the link that triggered the email, so a retry never sends twice, and use `crypto.randomUUID()` where two sends can carry the same token.
- Pass the recipient's locale from the callback URL, the page or the stored record; an email to the site owner goes in the default locale.
- Rate-limit the send: a server function that sends email runs `withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind })`, and an email a visitor can trigger without an account also calls `withinRecipientRateLimit` from `src/modules/rate-limit/rate-limit.limiter.ts`.
- For an email that Better Auth triggers, change the hook in `src/integrations/better-auth/auth.server.ts` only with a person's go-ahead in the task, because that folder is under human review. Without it, write nothing there and list in the report the lines the hook needs.
- Add the template, its namespace and its use case to the template table of `content/docs/features/email.<locale>.mdx` in every locale.
- When the email belongs to an optional feature, name the template and its test in `src/platform/features/features.ts`.
- Test the template in `src/presentation/emails/__test__/` in every locale, and the use case against the Resend double with `getSentEmails` from `src/platform/testing/mocks/resend.ts`; tests never contact Resend.

## Done when

- `bun run check:i18n` and `bun run check:types` exit 0.
- `bun run test:coverage` exits 0 at 100%, `src/integrations/resend/__test__/email-purposes.test.ts` included.
- The use case's test finds the email in `getSentEmails()` with the recipient, the subject and the links in the recipient's locale.

## Mistakes these steps prevent

- Raw tokens in Resend idempotency keys passed its 256-character limit for long addresses; `sendEmail` now hashes the token into `<purpose>/<SHA-256>` (#95).
- Verification, password reset and newsletter emails had no limit per address until `withinRecipientRateLimit` capped each kind per hour (#101).
- A link requested in the same second as the previous one carried the same Better Auth token and was dropped as a retry, so those emails key each send with `crypto.randomUUID()` (#261).
- Email purposes sat in one shared list until each module named its own in `<MODULE>_EMAIL_PURPOSE`, which a test keeps unique across modules (#361).
- The owner's newsletter notification fixed the default locale inside the template instead of rendering in the `locale` its sender passed (#439).

## Not covered by checks

- Whether a server function that sends email runs `withRateLimit`, and whether an email a visitor triggers calls `withinRecipientRateLimit`; no test ties them.
- Whether the email reaches each recipient in their own locale.
- Whether the email features page, `content/docs/features/email.<locale>.mdx`, lists the new template.
