import * as zod from "zod"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import type { invitation } from "~/src/modules/invitation/invitation.schema"

const tokenInput = zod.object({ token: zod.string().length(INVITATION.TOKEN_LENGTH) })

const invitationIdInput = zod.object({ id: fieldsZodSchemas.id } satisfies ColumnFields<typeof invitation>)

const acceptInvitationForm = zod.object({ name: authZodSchemas.name, password: authZodSchemas.strictPassword })

const acceptInvitation = acceptInvitationForm.extend(tokenInput.shape)

const createInvitation = zod.object({
  email: authZodSchemas.email,
  locale: fieldsZodSchemas.locale,
  role: authZodSchemas.role,
} satisfies ColumnFields<typeof invitation>)

export const invitationZodSchemas = {
  acceptInvitation,
  acceptInvitationForm,
  createInvitation,
  invitationIdInput,
  tokenInput,
}
