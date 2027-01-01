import { vi } from "vite-plus/test"

import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { present } from "~/src/lib/testing/lib/present"

export const sessionRequest = vi.mocked(present(currentSessionQuery.queryFn))
