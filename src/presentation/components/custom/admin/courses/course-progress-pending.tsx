import type { JSX } from "react"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/utils/pagination"

import { PanelCardPending } from "~/src/presentation/components/custom/admin/dashboard/panel-card-pending"

export const CourseProgressPending = (): JSX.Element => <PanelCardPending rows={PREVIEW_PAGE_SIZE} />
