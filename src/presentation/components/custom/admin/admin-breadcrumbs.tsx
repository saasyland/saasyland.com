import type { JSX } from "react"

import { Link, useLocation } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"

import { AdminBreadcrumbsCurrentPage } from "~/src/presentation/components/custom/admin/admin-breadcrumbs-current-page"
import { AdminBreadcrumbsDivider } from "~/src/presentation/components/custom/admin/admin-breadcrumbs-divider"

import { ROUTES } from "~/src/routes"

const SIDEBAR_ITEMS = ADMIN_NAVIGATION.GROUPS.flatMap((group) => group.items)

const LINK_CLASSNAME =
  "shrink-0 rounded-sm whitespace-nowrap transition-colors duration-200 ease-exp hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

export const AdminBreadcrumbs = (): JSX.Element | undefined => {
  const pathname = useLocation({ select: (location) => location.pathname })
  const t = useTranslations()

  const [area, section] = pathname.split("/").filter(Boolean)

  if (area === "admin") {
    const sectionUrl = section ? `${ROUTES.ADMIN.INDEX}/${section}` : ROUTES.ADMIN.INDEX
    const item = SIDEBAR_ITEMS.find((candidate) => candidate.to === sectionUrl)
    const page = [...ADMIN_NAVIGATION.USER_TABS, ...(item?.breadcrumbs ?? [])].find(({ to }) => to === pathname)

    return (
      <nav
        aria-label={t("pages.admin.components.breadcrumbs.home")}
        className="hidden min-w-0 items-center gap-1.5 text-body-sm text-muted-foreground sm:flex"
      >
        <Link activeOptions={{ exact: true, includeSearch: false }} className={LINK_CLASSNAME} to={ROUTES.ADMIN.INDEX}>
          {t("pages.admin.components.breadcrumbs.home")}
        </Link>
        {item && (
          <>
            <AdminBreadcrumbsDivider className="shrink-0" />
            <Link
              activeOptions={{ exact: true, includeSearch: false }}
              className={cn(LINK_CLASSNAME, "data-[status=active]:font-medium data-[status=active]:text-foreground")}
              to={item.to}
            >
              {t(item.label)}
            </Link>
          </>
        )}
        {page && <AdminBreadcrumbsCurrentPage label={t(page.label)} />}
      </nav>
    )
  }
}
