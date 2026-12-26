import { createStart } from "@tanstack/react-start"

import { keepResponsesPrivate, refuseOtherOrigins } from "~/src/integrations/cloudflare-workers/workers.request-middleware"

export const startInstance = createStart(() => ({ requestMiddleware: [refuseOtherOrigins, keepResponsesPrivate] }))
