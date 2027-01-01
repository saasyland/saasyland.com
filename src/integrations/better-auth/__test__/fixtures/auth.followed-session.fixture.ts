import { QueryClient } from "@tanstack/react-query"
import type { RegisteredRouter } from "@tanstack/react-router"
import { vi } from "vite-plus/test"

import { followSession } from "~/src/integrations/better-auth/auth.session"

export const createFollowedSession = (queryClient = new QueryClient()) => {
  const router = {
    clearCache: vi.fn<RegisteredRouter["clearCache"]>(),
    invalidate: vi.fn<RegisteredRouter["invalidate"]>().mockResolvedValue(undefined),
  }
  followSession({ queryClient, router })

  return { queryClient, router }
}
