import { type JSX, Suspense } from "react"

import { WithdrawalCardPending } from "~/src/presentation/components/custom/app/license/withdrawal-card-pending"
import { WithdrawalContract } from "~/src/presentation/components/custom/app/license/withdrawal-contract"

export const WithdrawalCard = (): JSX.Element => (
  <Suspense fallback={<WithdrawalCardPending />}>
    <WithdrawalContract />
  </Suspense>
)
