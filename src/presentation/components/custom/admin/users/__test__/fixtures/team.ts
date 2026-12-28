import type { QueryClient } from "@tanstack/react-query"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import { invitationExpiry } from "~/src/modules/invitation/invitation.utils"
import { listInvitationsQuery } from "~/src/modules/invitation/use-cases/list-invitations"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"

export const adminInvitation = (overrides: Partial<Invitation["open"]> = {}): Invitation["open"] => ({
  email: "grace@example.com",
  expiresAt: invitationExpiry(fixtureDate),
  id: "invitation-grace",
  invitedAt: fixtureDate,
  invitedBy: "Ada Lovelace",
  role: AUTH.ROLE.CUSTOMER,
  sentAt: fixtureDate,
  status: INVITATION.STATUS.PENDING,
  ...overrides,
})

export const seedTeamQueries = (queryClient: QueryClient): void => {
  queryClient.setQueryData(listInvitationsQuery.queryKey, [])
}
