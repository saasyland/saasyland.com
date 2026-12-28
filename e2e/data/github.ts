import type * as zod from "zod"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import type { E2e } from "~/e2e/e2e.types"

export const GITHUB_AUTHORIZE_TEST_PATH = "/__test/github/authorize"

export const githubTestCode = ({ email, id, name, verified = true }: E2e["githubIdentity"]): string =>
  new URLSearchParams({ email, id: String(id), name, verified: String(verified) }).toString()

export const githubTestIdentity = (code: string): zod.output<typeof testingZodSchemas.githubIdentity> | undefined =>
  testingZodSchemas.githubIdentity.safeParse(Object.fromEntries(new URLSearchParams(code))).data
