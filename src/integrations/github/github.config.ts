import { env } from "cloudflare:workers"

import type { Github } from "~/src/integrations/github/github.types"
import { githubZodSchemas } from "~/src/integrations/github/github.zod"

export const githubAppCredentials = (): Github["appCredentials"] | undefined => githubZodSchemas.credentials.safeParse(env).data
