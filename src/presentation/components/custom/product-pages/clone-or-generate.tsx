import type { JSX, ReactNode } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { cn } from "~/src/lib/cn"

import { TEXT_LINK_CLASSNAME } from "~/src/presentation/components/custom/product-pages/product-page"
import { TierPrice } from "~/src/presentation/components/custom/tier-price"

import { ROUTES } from "~/src/routes"

const ROWS = ["price", "stack", "business", "updates", "licence"] as const

const COLUMNS = ["clone", "generate"] as const

const GENERATE_TAGS = {
  price: () => <TierPrice tier={LICENSE_TIER.CORE} />,

  today: (chunks: ReactNode) => (
    <Link className={TEXT_LINK_CLASSNAME} to={ROUTES.TANSTACK_START}>
      {chunks}
    </Link>
  ),
}

const CELL_CLASSNAME = "border-t border-border px-4 py-4 align-top text-body-sm text-pretty"

export const CloneOrGenerate = (): JSX.Element => {
  const t = useTranslations("pages.open-source.cli")

  return (
    <div className="-mx-6 overflow-x-auto px-6 md:mx-0 md:px-0">
      <table className="w-full min-w-[36rem] border-collapse text-left">
        <caption className="sr-only">{t("label")}</caption>
        <thead>
          <tr>
            <th className="w-[22%] px-4 pb-3 align-bottom text-label font-normal text-muted-foreground uppercase" scope="col">
              {t("feature")}
            </th>
            {COLUMNS.map((column) => (
              <th className="w-[39%] px-4 pb-3 align-bottom text-body-sm font-semibold text-foreground" key={column} scope="col">
                {t(`columns.${column}`)}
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
              <td className={cn(CELL_CLASSNAME, "text-muted-foreground")}>{t(`rows.${row}.clone`)}</td>
              <td className={cn(CELL_CLASSNAME, "bg-card text-foreground")}>{t.rich(`rows.${row}.generate`, GENERATE_TAGS)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
