import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin } from "better-auth"

import { revokeAccountLicense } from "~/src/modules/license/use-cases/revoke-account-license"

export const licenseRetentionPlugin = () =>
  ({
    id: "license-retention",
    init: () => ({ options: { databaseHooks: { user: { delete: { before: ({ id }) => revokeAccountLicense(id) } } } } }),
  }) satisfies BetterAuthPlugin
