import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { COMPARED_KITS } from "~/src/modules/_core/constants/compared-kits"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { LICENSE } from "~/src/modules/license/license.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

import { blogPostLink } from "~/src/lib/blog/blog-link"

import { TierPrice } from "~/src/presentation/components/custom/pricing/tier-price"
import { ArrowGlyph } from "~/src/presentation/components/custom/product-pages/arrow-glyph"

import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const ROWS = ["price", "delivery", "data", "hosting", "billing", "teams", "languages", "tests", "source"] as const

const TIER_TAGS = {
  agency: () => <TierPrice tier={LICENSE.TIER.AGENCY} />,
  complete: () => <TierPrice tier={LICENSE.TIER.COMPLETE} />,
  core: () => <TierPrice tier={LICENSE.TIER.CORE} />,
}

const CELL_CLASSNAME = "border-t border-border px-4 py-4 align-top text-body-sm text-pretty"

export const KitComparison = (): JSX.Element => {
  const t = useTranslations("pages.tanstack-start.compare")
  const format = useFormat()

  const prices = Object.fromEntries(
    Object.values(COMPARED_KITS.LIST_PRICES).flatMap((tiers) =>
      Object.entries(tiers).map(([tier, amount]) => [tier, format.currency({ amount, format: I18N.FORMATS.number.price })]),
    ),
  )
  const values = { ...REPOSITORY_FACTS, ...prices }

  return (
    <>
      <div className="-mx-6 overflow-x-auto px-6 md:mx-0 md:px-0">
        <table className="w-full min-w-232 border-collapse text-left">
          <caption className="sr-only">{t("label")}</caption>
          <thead>
            <tr>
              <th className="w-[16%] px-4 pb-3 align-bottom text-label font-normal text-muted-foreground uppercase" scope="col">
                {t("feature")}
              </th>
              <th className="w-[21%] px-4 pb-3 align-bottom text-body-sm font-semibold text-foreground" scope="col">
                {APP_NAME}
              </th>
              {COMPARED_KITS.LIST.map(({ id, name, url }) => (
                <th className="w-[21%] px-4 pb-3 align-bottom text-body-sm font-semibold text-foreground" key={id} scope="col">
                  <a
                    className="rounded-sm underline decoration-border underline-offset-4 transition-colors duration-200 ease-exp hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    href={url}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {name}
                  </a>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row}>
                <th className="border-t border-border px-4 py-4 align-top text-body-sm font-medium text-foreground" scope="row">
                  {t(`rows.${row}.label`)}
                </th>
                <td className={cn(CELL_CLASSNAME, "bg-card text-foreground")}>
                  {t.rich(`rows.${row}.${COMPARED_KITS.KIT.SAASYLAND}`, { ...values, ...TIER_TAGS })}
                </td>
                {COMPARED_KITS.LIST.map(({ id }) => (
                  <td className={cn(CELL_CLASSNAME, "text-muted-foreground")} key={id}>
                    {t(`rows.${row}.${id}`, values)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-spec text-pretty text-muted-foreground">
        {t("note", { date: format.date({ format: I18N.FORMATS.dateTime.calendarDateLong, value: COMPARED_KITS.CHECKED_ON }) })}
      </p>
      <p className="mt-10 max-w-2xl text-body text-pretty text-foreground">{t("verdict")}</p>
      <Link
        className="group mt-6 inline-flex items-center gap-2 rounded-sm text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        {...blogPostLink(`${ROUTES.BLOG.INDEX}/${BLOG.COMPARISON_FAQ_POSTS.kits}`)}
      >
        {t("more")}
        <ArrowGlyph />
      </Link>
    </>
  )
}
