import "@tanstack/react-start/server-only"

import { eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { BUSINESS_PROFILE_ID } from "~/src/modules/business-profile/business-profile.constants"
import { businessProfile } from "~/src/modules/business-profile/business-profile.schema"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

export const getSupportEmail = async (): Promise<string> => {
  const [profile] = await db
    .select({ supportEmail: businessProfile.supportEmail })
    .from(businessProfile)
    .where(eq(businessProfile.id, BUSINESS_PROFILE_ID))
    .limit(1)

  return profile?.supportEmail ?? CONTACT_EMAIL
}
