import { type JSX, Suspense } from "react"

import { WithdrawalCardPending } from "~/src/presentation/components/custom/app/withdrawal-card-pending"
import { WithdrawalContract } from "~/src/presentation/components/custom/app/withdrawal-contract"

export const WithdrawalCard = (): JSX.Element => (
  <Suspense fallback={<WithdrawalCardPending />}>
    <WithdrawalContract />
  </Suspense>
)
