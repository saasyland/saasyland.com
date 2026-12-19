import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { pageHead } from "~/src/lib/seo"

import { AdminCourseCreatePending } from "~/src/presentation/components/custom/admin/courses/admin-course-create-pending"
import { CourseForm } from "~/src/presentation/components/custom/admin/courses/course-form"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

const CourseCreatePage = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.create")

  return (
    <div className="flex w-full max-w-3xl animate-in flex-col space-y-8 duration-500 fade-in-50">
      <PageHeader description={t("description")} title={t("title")} />
      <CourseForm />
    </div>
  )
}

const NAMESPACE = "pages.admin.courses.create"

const PERMISSION: Permission = { course: ["create"] }

export const Route = createFileRoute("/admin/courses/create")({
  beforeLoad: requirePermission(PERMISSION),
  component: CourseCreatePage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.ADMIN.COURSES.CREATE),
  pendingComponent: AdminCourseCreatePending,
  staticData: { namespaces: [NAMESPACE], permission: PERMISSION },
})
