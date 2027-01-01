import { createFileRoute } from "@tanstack/react-router"

import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { AdminCourseSectionPending } from "~/src/presentation/components/custom/admin/courses/admin-course-section-pending"

export const Route = createFileRoute("/admin/courses")({
  pendingComponent: AdminCourseSectionPending,
  staticData: { permission: { course: ["read"] }, sharedNamespaces: [NAMESPACES.COURSE.VALIDATIONS, NAMESPACES.PAGES.ADMIN.COURSES.INDEX] },
})
