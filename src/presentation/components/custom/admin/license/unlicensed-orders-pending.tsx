import type { JSX } from "react"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"

import { PanelCardPending } from "~/src/presentation/components/custom/admin/dashboard/panel-card-pending"

export const UnlicensedOrdersPending = (): JSX.Element => <PanelCardPending hasAction={false} rows={PREVIEW_PAGE_SIZE} />
