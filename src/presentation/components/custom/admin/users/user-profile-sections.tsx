import type { JSX } from "react"

import { UserOrders } from "~/src/presentation/components/custom/admin/payments/user-orders"
import { UserLicense } from "~/src/presentation/components/custom/admin/users/user-license"
import {
  USER_PROFILE_SECTIONS,
  type UserProfileSectionKey,
} from "~/src/presentation/components/custom/admin/users/user-profile-sections-pending"
import { UserWithdrawals } from "~/src/presentation/components/custom/admin/users/user-withdrawals"

const SECTIONS: Readonly<Record<UserProfileSectionKey, (props: { readonly userId: string }) => JSX.Element>> = {
  license: UserLicense,
  orders: UserOrders,
  withdrawals: UserWithdrawals,
}

export const UserProfileSections = ({ userId }: { readonly userId: string }): JSX.Element => (
  <>
    {USER_PROFILE_SECTIONS.map(({ key }) => {
      const Section = SECTIONS[key]

      return <Section key={key} userId={userId} />
    })}
  </>
)
