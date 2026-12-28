import { useSuspenseQuery } from "@tanstack/react-query"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"

export const useHasPassword = (): boolean =>
  useSuspenseQuery(listAccountsQuery).data.some(({ providerId }) => providerId === AUTH.PROVIDER.CREDENTIAL)
