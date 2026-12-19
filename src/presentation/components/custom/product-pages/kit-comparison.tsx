import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useFormatter, useTranslations } from "use-intl/react"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { blogPostLink } from "~/src/lib/blog-link"
import { cn } from "~/src/lib/cn"

import { COMPARISON_FAQ_POSTS } from "~/src/presentation/components/custom/blog/comparisons-faq-item"
import { ArrowGlyph } from "~/src/presentation/components/custom/product-pages/product-page"
import { TierPrice } from "~/src/presentation/components/custom/tier-price"

import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const KITS_CHECKED_ON = "2026-12-07T00:00:00Z"

export const CHECKED_DATE_FORMAT = { dateStyle: "long", timeZone: "UTC" } as const

const LIST_PRICE_FORMAT = { currency: "USD", maximumFractionDigits: 0, style: "currency" } as const

const KIT = {
  MAKERKIT: "makerkit",
  SAASYLAND: "saasyland",
  SUPASTARTER: "supastarter",
  TANSTARTER: "tanstarter",
} as const

export const LIST_PRICES = {
  [KIT.MAKERKIT]: { pro: 349, teams: 649 },
  [KIT.SUPASTARTER]: { agency: 1499, solo: 349, startup: 799 },
  [KIT.TANSTARTER]: { lifetime: 199 },
} as const

const COMPARED_KITS = [
  { id: KIT.SUPASTARTER, name: "supastarter", url: "https://supastarter.dev/tanstack-start-saas-boilerplate" },
  { id: KIT.MAKERKIT, name: "MakerKit", url: "https://makerkit.dev/tanstack-start" },
  { id: KIT.TANSTARTER, name: "TanStarter", url: "https://tanstarter.dev" },
] as const

const ROWS = ["price", "delivery", "data", "hosting", "billing", "teams", "languages", "tests", "source"] as const

const TIER_TAGS = {
  agency: () => <TierPrice tier={LICENSE_TIER.AGENCY} />,
  complete: () => <TierPrice tier={LICENSE_TIER.COMPLETE} />,
  core: () => <TierPrice tier={LICENSE_TIER.CORE} />,
}

const CELL_CLASSNAME = "border-t border-border px-4 py-4 align-top text-body-sm text-pretty"

const EXTERNAL_LINK_CLASSNAME =
  "rounded-sm underline decoration-border underline-offset-4 transition-colors duration-200 ease-exp hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

export const KitComparison = (): JSX.Element => {
  const t = useTranslations("pages.tanstack-start.compare")
  const format = useFormatter()

  const prices = Object.fromEntries(
    Object.values(LIST_PRICES).flatMap((tiers) =>
      Object.entries(tiers).map(([tier, amount]) => [tier, format.number(amount, LIST_PRICE_FORMAT)]),
    ),
  )
  const values = { ...REPOSITORY_FACTS, ...prices }

  return (
    <>
      <div className="-mx-6 overflow-x-auto px-6 md:mx-0 md:px-0">
        <table className="w-full min-w-[58rem] border-collapse text-left">
          <caption className="sr-only">{t("label")}</caption>
          <thead>
            <tr>
              <th className="w-[16%] px-4 pb-3 align-bottom text-label font-normal text-muted-foreground uppercase" scope="col">
                {t("feature")}
              </th>
              <th className="w-[21%] px-4 pb-3 align-bottom text-body-sm font-semibold text-foreground" scope="col">
                {APP_NAME}
              </th>
              {COMPARED_KITS.map(({ id, name, url }) => (
                <th className="w-[21%] px-4 pb-3 align-bottom text-body-sm font-semibold text-foreground" key={id} scope="col">
                  <a className={EXTERNAL_LINK_CLASSNAME} href={url} rel="noopener noreferrer" target="_blank">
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
                  {t.rich(`rows.${row}.${KIT.SAASYLAND}`, { ...values, ...TIER_TAGS })}
                </td>
                {COMPARED_KITS.map(({ id }) => (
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
        {t("note", { date: format.dateTime(new Date(KITS_CHECKED_ON), CHECKED_DATE_FORMAT) })}
      </p>
      <p className="mt-10 max-w-2xl text-body text-pretty text-foreground">{t("verdict")}</p>
      <Link
        className="group mt-6 inline-flex items-center gap-2 rounded-sm text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        {...blogPostLink(`${ROUTES.BLOG.INDEX}/${COMPARISON_FAQ_POSTS.kits}`)}
      >
        {t("more")}
        <ArrowGlyph />
      </Link>
    </>
  )
}
