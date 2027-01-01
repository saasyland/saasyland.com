import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin } from "better-auth"

import { requestCountry } from "~/src/modules/_core/utils/country"
import { capSessionExpiry } from "~/src/modules/session/session.server"

export const sessionRecordPlugin = () =>
  ({
    id: "session-record",

    init: () => ({
      options: {
        databaseHooks: {
          session: {
            create: {
              before: (session, context) => Promise.resolve({ data: { ...session, country: requestCountry(context?.headers) } }),
            },
            update: {
              before: (data, context) => Promise.resolve({ data: capSessionExpiry({ data, session: context?.context.session?.session }) }),
            },
          },
        },
      },
    }),
  }) satisfies BetterAuthPlugin
