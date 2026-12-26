import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useHashScroll } from "~/src/hooks/use-hash-scroll"

import { FOOTER_SECTIONS } from "~/src/data/navigation"
import { FOOTER_COLUMN, type FooterNavigationColumn } from "~/src/data/navigation.constants"

import { followAttributes } from "~/src/lib/seo/seo"

import { SiteEntryLabel } from "~/src/presentation/components/custom/navigation/site-entry-label"

import { ROUTES } from "~/src/routes"

const LINK_CLASSNAME =
  "inline-block rounded-sm py-1.5 text-body-sm text-balance text-muted-foreground transition-colors duration-200 ease-exp hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

export const FooterColumn = ({ column }: { readonly column: FooterNavigationColumn }): JSX.Element => {
  const t = useTranslations("components.custom.footer")
  const hashScroll = useHashScroll()

  return (
    <div className={cn("flex-1", { "md:flex-[1.3]": column.key === FOOTER_COLUMN.PRODUCT })}>
      <h3 className="text-label text-muted-foreground uppercase">{t(`columns.${column.key}`)}</h3>
      <ul className={cn("mt-4", { "md:grid md:grid-cols-[1fr_1fr] md:gap-x-8": column.key === FOOTER_COLUMN.PRODUCT })}>
        {column.key === FOOTER_COLUMN.PRODUCT &&
          FOOTER_SECTIONS.map((section) => (
            <li key={section}>
              <Link
                {...hashScroll(ROUTES.HOME)}
                activeOptions={{ includeHash: true }}
                className={LINK_CLASSNAME}
                hash={section}
                to={ROUTES.HOME}
              >
                {t(`links.${section}`)}
              </Link>
            </li>
          ))}
        {column.links.map((link) => (
          <li key={link.label}>
            <Link {...followAttributes(link.to)} className={LINK_CLASSNAME} to={link.to}>
              <SiteEntryLabel entry={link} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
