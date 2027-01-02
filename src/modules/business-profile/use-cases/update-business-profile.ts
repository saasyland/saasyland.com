import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { BUSINESS_PROFILE } from "~/src/modules/business-profile/business-profile.constants"
import { businessProfile } from "~/src/modules/business-profile/business-profile.schema"
import type { BusinessProfile } from "~/src/modules/business-profile/business-profile.types"
import { businessProfileZodSchemas } from "~/src/modules/business-profile/business-profile.zod"

export const updateBusinessProfile = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ settings: ["manage"] })])
  .validator((input: BusinessProfile["updateBusinessProfile"]) => businessProfileZodSchemas.updateBusinessProfile.parse(input))
  .handler(async ({ context, data }) => {
    const updated = foundRow(
      await db
        .update(businessProfile)
        .set(data)
        .where(eq(businessProfile.id, BUSINESS_PROFILE.ID))
        .returning({ address: businessProfile.address, name: businessProfile.name, supportEmail: businessProfile.supportEmail }),
    )

    await recordRequestAuditEvent({
      action: AUDIT_LOG.ACTION.UPDATE_BUSINESS_PROFILE,
      actorId: context.auth.user.id,
      targetId: BUSINESS_PROFILE.ID,
    })

    return updated
  })

export const updateBusinessProfileMutation = mutationOptions({
  mutationFn: (data: BusinessProfile["updateBusinessProfile"]) => updateBusinessProfile({ data }),
  mutationKey: BUSINESS_PROFILE.MUTATION_KEYS.UPDATE,
})
