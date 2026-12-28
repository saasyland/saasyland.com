import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { SiteNavigation } from "~/src/modules/_core/types/site-navigation"

export const SiteEntryLabel = ({ entry }: { readonly entry: SiteNavigation["link"] }): JSX.Element => {
  const t = useTranslations()

  if (entry.signedIn) {
    return (
      <>
        <span className="signed-in:hidden">{t(entry.label)}</span>
        <span className="hidden signed-in:inline">{t(entry.signedIn.label)}</span>
      </>
    )
  }

  return <>{t(entry.label)}</>
}
