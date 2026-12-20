import * as zod from "zod"

export const GITHUB_AUTHORIZE_TEST_PATH = "/__test/github/authorize"

const githubIdentitySchema = zod.object({
  email: zod.email(),
  id: zod.coerce.number().int().positive(),
  name: zod.string().min(1),
  verified: zod.stringbool().default(true),
})

export interface GitHubIdentity extends Omit<zod.output<typeof githubIdentitySchema>, "verified"> {
  readonly verified?: boolean
}

export const githubTestCode = ({ email, id, name, verified = true }: GitHubIdentity): string =>
  new URLSearchParams({ email, id: String(id), name, verified: String(verified) }).toString()

export const githubTestIdentity = (code: string): zod.output<typeof githubIdentitySchema> | undefined =>
  githubIdentitySchema.safeParse(Object.fromEntries(new URLSearchParams(code))).data
