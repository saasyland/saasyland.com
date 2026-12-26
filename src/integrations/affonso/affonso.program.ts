import { env } from "cloudflare:workers"

import { createServerFn } from "@tanstack/react-start"

import { withRequest } from "~/src/lib/http/with-request"

export const getAffonsoProgramId = createServerFn({ method: "GET" })
  .middleware([withRequest])
  .handler(() => env.AFFONSO_PROGRAM_ID)
