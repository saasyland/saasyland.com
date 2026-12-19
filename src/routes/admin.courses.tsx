import { createFileRoute } from "@tanstack/react-router"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { AdminCourseSectionPending } from "~/src/presentation/components/custom/admin/courses/admin-course-section-pending"

const NAMESPACES = ["course.validations", "pages.admin.courses"] as const

const PERMISSION: Permission = { course: ["read"] }

export const Route = createFileRoute("/admin/courses")({
  beforeLoad: requirePermission(PERMISSION),
  loader: ({ context }) => preloadNamespaces({ locale: getCurrentLocale(), namespaces: NAMESPACES, queryClient: context.queryClient }),
  pendingComponent: AdminCourseSectionPending,
  staticData: { namespaces: NAMESPACES, permission: PERMISSION },
})
