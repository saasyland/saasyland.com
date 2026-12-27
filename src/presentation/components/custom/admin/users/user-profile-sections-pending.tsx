import type { JSX } from "react"

import type { QueryClient } from "@tanstack/react-query"

import { lessonTitleQuery } from "~/src/modules/lesson/use-cases/get-lesson-title"
import { userActivationsQuery } from "~/src/modules/license/use-cases/get-user-activations"
import { userLicenseQuery } from "~/src/modules/license/use-cases/get-user-license"
import { userOrdersQuery } from "~/src/modules/order/use-cases/get-user-orders"
import type { User } from "~/src/modules/user/user.types"
import { userWithdrawalsQuery } from "~/src/modules/withdrawal/use-cases/get-user-withdrawals"

import { UserOrdersPending } from "~/src/presentation/components/custom/admin/payments/user-orders-pending"
import { UserLicensePending } from "~/src/presentation/components/custom/admin/users/user-license-pending"
import { UserWithdrawalsPending } from "~/src/presentation/components/custom/admin/users/user-withdrawals-pending"

interface UserProfileSectionOption {
  readonly key: string
  readonly load: (context: { readonly queryClient: QueryClient; readonly userId: User["select"]["id"] }) => Promise<unknown>
  readonly Pending: () => JSX.Element
}

export const USER_PROFILE_SECTIONS = [
  {
    Pending: UserLicensePending,
    key: "license",

    load: async ({ queryClient, userId }) => {
      const [{ license }] = await Promise.all([
        queryClient.query(userLicenseQuery({ userId })),
        queryClient.query(userActivationsQuery({ userIds: [userId] })),
      ])
      const lessonId = license?.openedLessonId

      if (lessonId) {
        await queryClient.query(lessonTitleQuery({ lessonId }))
      }
    },
  },
  {
    Pending: UserWithdrawalsPending,
    key: "withdrawals",
    load: ({ queryClient, userId }) => queryClient.query(userWithdrawalsQuery({ userId })),
  },
  {
    Pending: UserOrdersPending,
    key: "orders",
    load: ({ queryClient, userId }) => queryClient.query(userOrdersQuery({ userId })),
  },
] as const satisfies readonly UserProfileSectionOption[]

export type UserProfileSectionKey = (typeof USER_PROFILE_SECTIONS)[number]["key"]

export interface UserProfileSection extends UserProfileSectionOption {
  readonly key: UserProfileSectionKey
}

export const UserProfileSectionsPending = (): JSX.Element => (
  <>
    {USER_PROFILE_SECTIONS.map((section: UserProfileSection) => (
      <section.Pending key={section.key} />
    ))}
  </>
)
