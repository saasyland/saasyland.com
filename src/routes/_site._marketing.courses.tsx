import { createFileRoute } from "@tanstack/react-router"

import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { CataloguePending } from "~/src/presentation/components/custom/courses/catalogue-pending"

export const Route = createFileRoute("/_site/_marketing/courses")({
  pendingComponent: CataloguePending,
  staticData: { sharedNamespaces: [NAMESPACES.PAGES.COURSES.INDEX, NAMESPACES.PAGES.COURSES.LICENSE] },
})
