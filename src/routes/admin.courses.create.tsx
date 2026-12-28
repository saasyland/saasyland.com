import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { pageHead } from "~/src/lib/seo/page-head"

import { AdminCourseCreatePending } from "~/src/presentation/components/custom/admin/courses/admin-course-create-pending"
import { CourseForm } from "~/src/presentation/components/custom/admin/courses/course-form"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

const CourseCreatePage = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.create")

  return (
    <div className="flex w-full max-w-3xl animate-in flex-col space-y-8 duration-500 fade-in-50">
      <PageHeader description={t("description")} title={t("title")} />
      <CourseForm />
    </div>
  )
}

export const Route = createFileRoute("/admin/courses/create")({
  beforeLoad: requirePermission({ course: ["create"] }),
  component: CourseCreatePage,

  head: pageHead,
  pendingComponent: AdminCourseCreatePending,
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.COURSES.CREATE },
})
