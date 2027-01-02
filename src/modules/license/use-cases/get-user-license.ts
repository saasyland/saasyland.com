import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LICENSE } from "~/src/modules/license/license.constants"
import { refundEligibility } from "~/src/modules/license/license.refunds"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

export const getUserLicense = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ user: ["get"] })])
  .validator((input: User["userIdInput"]) => userZodSchemas.userIdInput.parse(input))
  .handler(async ({ data: { userId } }) => {
    const row = await getLicense(userId)

    if (row) {
      const { activatedAt, deliveredAt, lessonOpenedAt, openedLessonId, purchaseCreatedAt, status, tier, withdrawalConsentAt } = row

      return {
        license: {
          activatedAt,
          deliveredAt,
          lessonOpenedAt,
          openedLessonId,
          purchaseCreatedAt,
          status,
          tier,
          withdrawalConsentAt,
          ...(status === LICENSE.STATUS.ACTIVE && { refund: refundEligibility({ ...row, now: new Date() }) }),
        },
      }
    }

    return { license: undefined }
  })

export const userLicenseQuery = (input: User["userIdInput"]) =>
  queryOptions({
    queryFn: () => getUserLicense({ data: input }),
    queryKey: [...LICENSE.QUERY_KEYS.USER, input],
  })
