import { env } from "cloudflare:workers"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq, sql } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { BUSINESS_PROFILE } from "~/src/modules/business-profile/business-profile.constants"
import { businessProfile } from "~/src/modules/business-profile/business-profile.schema"

export const removeBusinessLogo = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ settings: ["manage"] })])
  .handler(async ({ context }) => {
    const profile = foundRow(
      await db.select({ logo: businessProfile.logo }).from(businessProfile).where(eq(businessProfile.id, BUSINESS_PROFILE.ID)).limit(1),
    )

    if (profile.logo) {
      await db
        .update(businessProfile)
        .set({ logo: sql`null` })
        .where(eq(businessProfile.id, BUSINESS_PROFILE.ID))
      await env.MEDIA.delete(profile.logo)
      await recordRequestAuditEvent({
        action: AUDIT_LOG.ACTION.UPDATE_BUSINESS_PROFILE,
        actorId: context.auth.user.id,
        targetId: BUSINESS_PROFILE.ID,
      })
    }

    return { id: BUSINESS_PROFILE.ID }
  })

export const removeBusinessLogoMutation = mutationOptions({
  mutationFn: () => removeBusinessLogo(),
  mutationKey: BUSINESS_PROFILE.MUTATION_KEYS.REMOVE_LOGO,
})
