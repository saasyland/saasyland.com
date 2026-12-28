import type * as zod from "zod"

import type { INVITATION } from "~/src/modules/invitation/invitation.constants"
import type { invitation } from "~/src/modules/invitation/invitation.schema"
import type { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"
import type { getInvitation } from "~/src/modules/invitation/use-cases/get-invitation"
import type { listInvitations } from "~/src/modules/invitation/use-cases/list-invitations"

export interface Invitation {
  select: typeof invitation.$inferSelect
  insert: typeof invitation.$inferInsert
  open: Awaited<ReturnType<typeof listInvitations>>[number]
  link: Awaited<ReturnType<typeof getInvitation>>
  status: (typeof INVITATION.STATUS)[keyof typeof INVITATION.STATUS]
  acceptInvitation: zod.input<typeof invitationZodSchemas.acceptInvitation>
  acceptInvitationForm: zod.input<typeof invitationZodSchemas.acceptInvitationForm>
  createInvitation: zod.input<typeof invitationZodSchemas.createInvitation>
  invitationIdInput: zod.input<typeof invitationZodSchemas.invitationIdInput>
  tokenInput: zod.input<typeof invitationZodSchemas.tokenInput>
}
