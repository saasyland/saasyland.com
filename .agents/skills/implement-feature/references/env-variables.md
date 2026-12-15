# Environment variables

Prepare a new secret or Worker variable in `cloudflare.config.ts`, the environment files, the types, the docs and the deploy checks, for a person to approve and set.

## Read first

- `content/docs/tooling/environment.en-US.mdx` for the modes, the file each one reads its secrets from, and how server code reads them.
- `content/docs/getting-started/environment-variables.en-US.mdx` for every key, what it is for, and the settings that are code instead of variables.
- `cloudflare.config.ts` for the secrets, bindings and text values of each mode's Worker.
- `src/__test__/cloudflare-config.test.ts` for what keeps `cloudflare.config.ts`, `.env.example` and `.env.test` equal.
- `src/integrations/resend/resend.config.ts` as the server code to copy that reads a secret.
- The vendor skills `cf-cli` and `workers-best-practices` for the `cf` CLI and the Worker.

## Steps

- Check that the task gives a person's go-ahead. `cloudflare.config.ts`, `.env*` and anything that reads a secret are under human review; without the go-ahead, prepare the code, the tests and the docs, write down the lines those files need, and ask before you change them.
- Decide what the value is. A value that must stay private is a secret, `bindings.secret()`; a public value that only some modes set, such as `AFFONSO_PROGRAM_ID`, is a text value; a value that is the same everywhere is code, in `src/presentation/branding/index.ts` or `src/data/`, not a variable.
- Add a secret to `applicationSecrets` in `cloudflare.config.ts`, which the Worker of every mode spreads, the same key with an empty value to `.env.example`, and a dummy value to `.env.test`, which is committed and must hold every secret of the test Worker; a real value never goes there.
- Run `bun run typegen`, which writes the Worker's types to `.cloudflare/types/` (ignored by Git), so `env` knows the new key.
- Read the value only in server code, with `import { env } from "cloudflare:workers"` in a file that imports `@tanstack/react-start/server-only`, as `resend.config.ts` does. Give it no `VITE_` prefix: Vite ships those values to the browser.
- Add the key to the table of `content/docs/getting-started/environment-variables.<locale>.mdx` when it is a secret, and to the table of `content/docs/reference/environment.<locale>.mdx` in any case, in every locale, and to the README's "Environment files" table.
- When a wrong value would only fail after a deploy, such as a provider's ID in another format, add a deploy check as a `<name>:verify:<environment>` script in `package.json`, as `auth:verify:production` and `polar:verify:production` are; `bun run deploy:<environment>` runs every such script before it builds.
- Leave the real values to a person. Agents read no `.env*` file but `.env.test`, and never run `cf workers secrets`, `--secrets-file`, a deploy or `cf d1 migrations apply` without `--local`. Write in the pull request which value each environment needs and where it comes from, so a person sets it before the merge that deploys it.
- Say in the commit message and the pull request that the change touches a path under human review.

## Done when

- `bun run test` exits 0, with `src/__test__/cloudflare-config.test.ts` finding the same keys in `cloudflare.config.ts`, `.env.example` and `.env.test`.
- `bun run check:content` exits 0 with the key in the docs tables of every locale.
- `bun run check:types` exits 0 after `bun run typegen`.
- The pull request names the value each environment needs, and a person has added the `human-review-approved` label.

## Mistakes these steps prevent

- The placeholder `[UPDATE]` reached production as `AUTH_GOOGLE_CLIENT_ID`; a deploy now refuses a missing, bracketed or placeholder secret before it builds (#223).
- A placeholder in braces left in the French environment variables page stopped it rendering; `bun run check:content` now fails a brace outside code (#541).

## Not covered by checks

- Whether a value belongs in a secret, a text value or the code.
- Whether the deployed Workers hold the value: a person sets it in Cloudflare, or uploads it from `.env.<environment>` with `bun run deploy:<environment>`.
- Whether the value needs a deploy check before the first deploy that uses it.
