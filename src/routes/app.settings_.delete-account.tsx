import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"
import * as zod from "zod"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { onlyDeclaredSearch, searchText } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/seo"

import { AppDeleteAccountPending } from "~/src/presentation/components/custom/app/app-delete-account-pending"
import { AccountDeletionConfirmation } from "~/src/presentation/components/custom/settings/account-deletion-confirmation"
import { ACCOUNT_DELETION_NOTICES } from "~/src/presentation/components/custom/settings/account-deletion-consequences"

import { ROUTES } from "~/src/routes"

const deleteAccountSearchSchema = zod.object({ token: searchText() })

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

const NAMESPACE = "pages.app.delete-account"

export const Route = createFileRoute("/app/settings_/delete-account")({
  validateSearch: deleteAccountSearchSchema,
  search: { middlewares: [onlyDeclaredSearch(deleteAccountSearchSchema)] },
  component: DeleteAccountPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
      ...ACCOUNT_DELETION_NOTICES.map(({ load }) => load({ queryClient: context.queryClient })),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.APP.SETTINGS.DELETE_ACCOUNT),
  pendingComponent: AppDeleteAccountPending,
  staticData: { namespaces: [NAMESPACE] },
})
