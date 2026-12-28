import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { onlyDeclaredSearch } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/page-head"

import { AppDeleteAccountPending } from "~/src/presentation/components/custom/app/app-delete-account-pending"
import { AccountDeletionConfirmation } from "~/src/presentation/components/custom/settings/account-deletion-confirmation"
import { ACCOUNT_DELETION_NOTICES } from "~/src/presentation/components/custom/settings/account-deletion-consequences"

const DeleteAccountPage = (): JSX.Element => {
  const t = useTranslations("pages.app.delete-account")

  return (
    <div className="flex w-full flex-col gap-8 pb-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-statement font-semibold text-foreground">{t("metadata.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("metadata.description")}</p>
      </header>
      <AccountDeletionConfirmation />
    </div>
  )
}

export const Route = createFileRoute("/app/settings_/delete-account")({
  validateSearch: authZodSchemas.tokenSearch,
  search: { middlewares: [onlyDeclaredSearch(authZodSchemas.tokenSearch)] },
  component: DeleteAccountPage,

  loader: async ({ context }) => {
    await Promise.all(ACCOUNT_DELETION_NOTICES.map(({ load }) => load({ queryClient: context.queryClient })))
  },

  head: pageHead,
  pendingComponent: AppDeleteAccountPending,
  staticData: { namespace: NAMESPACES.PAGES.APP.DELETE_ACCOUNT },
})
