import type { JSX } from "react"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"

import { PanelCardPending } from "~/src/presentation/components/custom/admin/dashboard/panel-card-pending"

export const NewestUsersPending = (): JSX.Element => <PanelCardPending rows={PREVIEW_PAGE_SIZE} />

export const RecentActivityPending = (): JSX.Element => <PanelCardPending rows={PREVIEW_PAGE_SIZE} />
