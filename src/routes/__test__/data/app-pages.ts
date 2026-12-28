import type { QueryClient } from "@tanstack/react-query"
import { vi } from "vite-plus/test"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { COURSES_READ_AT } from "~/src/modules/course/__test__/fixtures/current-course"
import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"
import { completedLessonsQuery } from "~/src/modules/lesson-progress/use-cases/get-completed-lessons"
import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { hasIssuedKey } from "~/src/modules/license/license.utils"
import { currentLicenseQuery, licenseSetupQuery } from "~/src/modules/license/use-cases/get-current-license"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"
import { currentLicenseKeyQuery, licenseKeySetupQuery } from "~/src/modules/license/use-cases/get-current-license-key"
import { upgradePriceQuery } from "~/src/modules/license/use-cases/get-upgrade-price"
import { getNewsletterSubscriptionQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscription"
import { currentOrdersQuery, recentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"
import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"
import { currentSubscriptionsQuery } from "~/src/modules/subscription/use-cases/get-current-subscriptions"
import { withdrawalContractQuery } from "~/src/modules/withdrawal/use-cases/get-withdrawal-contract"

export const LICENSE_KEY = "private-purchased-license-key"

export const AGENCY_LICENSE = licenseRow({ key: LICENSE_KEY, tier: LICENSE.TIER.AGENCY })

export const CORE_LICENSE = licenseRow({ key: LICENSE_KEY, tier: LICENSE.TIER.CORE })

export const answerLicense = (license?: License["select"]): void => {
  vi.spyOn(currentLicenseQuery, "queryFn").mockResolvedValue({ license })
  vi.spyOn(licenseSetupQuery, "queryFn").mockResolvedValue({ license })
}

export const answerLicenseKey = (answer: License["currentKey"]): void => {
  vi.spyOn(currentLicenseKeyQuery, "queryFn").mockResolvedValue(answer)
  vi.spyOn(licenseKeySetupQuery, "queryFn").mockResolvedValue(answer)
}

export const seedApp = (queryClient: QueryClient): void => {
  const locale = getCurrentLocale()

  answerLicense()
  answerLicenseKey({ isPending: false, key: LICENSE_KEY })
  queryClient.setQueryData(catalogueQuery({ locale }).queryKey, {
    courses: [],
    viewer: { mustConfirmEmail: false, signedIn: true, unlocked: false },
  })
  queryClient.setQueryData(completedLessonsQuery.queryKey, { completed: 0, total: 0 })
  queryClient.setQueryData(currentCoursesQuery({ locale }).queryKey, { courses: [], readAt: COURSES_READ_AT })
  queryClient.setQueryData(currentOrdersQuery.queryKey, { orders: [] })
  queryClient.setQueryData(currentSubscriptionsQuery.queryKey, { subscriptions: [] })
  queryClient.setQueryData(getActiveSessionsQuery.queryKey, [])
  queryClient.setQueryData(getNewsletterSubscriptionQuery.queryKey, { isSubscribed: false })
  queryClient.setQueryData(listAccountsQuery.queryKey, [])
  queryClient.setQueryData(recentOrdersQuery.queryKey, { orders: [] })
  queryClient.setQueryData(withdrawalContractQuery.queryKey, { contract: undefined })

  for (const tier of Object.values(LICENSE.TIER)) {
    queryClient.setQueryData(upgradePriceQuery({ tier }).queryKey, { outcome: READ_OUTCOME.NONE })
  }
}

export const seedLicense = ({ license, queryClient }: { readonly license: License["select"]; readonly queryClient: QueryClient }): void => {
  seedApp(queryClient)
  answerLicense(license)

  if (hasIssuedKey(license)) {
    queryClient.setQueryData(licenseActivationsQuery(license).queryKey, {
      activations: [],
      limitActivations: LICENSE.ACTIVATION_LIMITS[license.tier],
      outcome: READ_OUTCOME.READY,
    })
  }
}
