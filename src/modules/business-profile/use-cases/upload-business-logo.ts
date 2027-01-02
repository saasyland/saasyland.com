import { env } from "cloudflare:workers"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { BUSINESS_PROFILE } from "~/src/modules/business-profile/business-profile.constants"
import { businessProfile } from "~/src/modules/business-profile/business-profile.schema"
import type { BusinessProfile } from "~/src/modules/business-profile/business-profile.types"
import { logoObjectKey } from "~/src/modules/business-profile/business-profile.utils"
import { businessProfileZodSchemas } from "~/src/modules/business-profile/business-profile.zod"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"

export const uploadBusinessLogo = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([
    withRateLimit({ ...BUSINESS_PROFILE.LOGO.UPLOAD_RATE_LIMIT, mutationKey: BUSINESS_PROFILE.MUTATION_KEYS.UPLOAD_LOGO }),
    authorized({ settings: ["manage"] }),
  ])
  .validator((input: BusinessProfile["uploadBusinessLogo"]) => businessProfileZodSchemas.uploadBusinessLogo.parse(input))
  .handler(async ({ context, data: { extension, image } }) => {
    const profile = foundRow(
      await db.select({ logo: businessProfile.logo }).from(businessProfile).where(eq(businessProfile.id, BUSINESS_PROFILE.ID)).limit(1),
    )

    const logo = logoObjectKey({ extension, logoId: v7() })
    await env.MEDIA.put(logo, image, { httpMetadata: { contentType: image.type } })

    const rows = await db
      .update(businessProfile)
      .set({ logo })
      .where(eq(businessProfile.id, BUSINESS_PROFILE.ID))
      .returning({ logo: businessProfile.logo })

    const [updated] = rows

    const unused = updated ? profile.logo : logo
    if (unused) {
      await env.MEDIA.delete(unused)
    }

    const saved = foundRow(rows)
    await recordRequestAuditEvent({
      action: AUDIT_LOG.ACTION.UPDATE_BUSINESS_PROFILE,
      actorId: context.auth.user.id,
      targetId: BUSINESS_PROFILE.ID,
    })

    return saved
  })

export const uploadBusinessLogoMutation = mutationOptions({
  mutationFn: (data: BusinessProfile["uploadBusinessLogo"]) => uploadBusinessLogo({ data }),
  mutationKey: BUSINESS_PROFILE.MUTATION_KEYS.UPLOAD_LOGO,
})
