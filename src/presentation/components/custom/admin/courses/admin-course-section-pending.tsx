import type { JSX } from "react"

import { PagePending } from "~/src/presentation/components/custom/page/page-pending"

import { ROUTES } from "~/src/routes"

export const AdminCourseSectionPending = (): JSX.Element => <PagePending layout={ROUTES.ADMIN.COURSES.INDEX} />
