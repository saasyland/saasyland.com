import { createFileRoute } from "@tanstack/react-router"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { AdminCourseSectionPending } from "~/src/presentation/components/custom/admin/courses/admin-course-section-pending"

export const Route = createFileRoute("/admin/courses")({
  beforeLoad: requirePermission({ course: ["read"] }),
  pendingComponent: AdminCourseSectionPending,
  staticData: { sharedNamespaces: [NAMESPACES.COURSE.VALIDATIONS, NAMESPACES.PAGES.ADMIN.COURSES.INDEX] },
})
