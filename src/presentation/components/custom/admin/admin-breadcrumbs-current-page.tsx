import type { JSX } from "react"

import { AdminBreadcrumbsDivider } from "~/src/presentation/components/custom/admin/admin-breadcrumbs-divider"

export const AdminBreadcrumbsCurrentPage = ({ label }: { readonly label: string }): JSX.Element => (
  <>
    <AdminBreadcrumbsDivider className="shrink-0" />
    <span aria-current="page" className="min-w-0 truncate font-medium text-foreground" title={label}>
      {label}
    </span>
  </>
)
