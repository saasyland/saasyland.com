import { env } from "cloudflare:workers"

import * as zod from "zod"

const NUMERIC_ID = /^\d+$/u

const PEM_ARMOR = /-----(?:BEGIN|END) PRIVATE KEY-----|\s/gu

const PKCS1_ARMOR = "RSA PRIVATE KEY"

const credentialsSchema = zod
  .object({
    GITHUB_APP_ID: zod.string().regex(NUMERIC_ID),
    GITHUB_APP_INSTALLATION_ID: zod.string().regex(NUMERIC_ID),
    GITHUB_APP_PRIVATE_KEY: zod
      .string()
      .refine((key) => !key.includes(PKCS1_ARMOR))
      .transform((key) => key.replaceAll(PEM_ARMOR, ""))
      .pipe(zod.base64().min(1)),
  })
  .transform((secrets) => ({
    appId: secrets.GITHUB_APP_ID,
    installationId: secrets.GITHUB_APP_INSTALLATION_ID,
    privateKey: secrets.GITHUB_APP_PRIVATE_KEY,
  }))

export type GitHubAppCredentials = zod.output<typeof credentialsSchema>

export const githubAppCredentials = (): GitHubAppCredentials | undefined => credentialsSchema.safeParse(env).data
