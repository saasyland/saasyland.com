import type { JSX } from "react"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

import { PanelCardPending } from "~/src/presentation/components/custom/admin/dashboard/panel-card-pending"

export const CourseProgressPending = (): JSX.Element => <PanelCardPending rows={PAGINATION.PAGE_SIZE.PREVIEW} />
