import type { JSX, ReactNode } from "react"

import { CHOICE, DEPLOYMENT, NONE, stackArguments } from "@saasyland/stack"
import { Link, createFileRoute } from "@tanstack/react-router"
import { Link as AriaLink } from "react-aria-components"
import { useFormatter, useTranslations } from "use-intl/react"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { CLI_COMMAND, CLI_DRY_RUN_FLAG, CLI_INIT_COMMAND, SCAFFOLD_DIR } from "~/src/data/cli"
import { CTA_CLASSES } from "~/src/data/cta"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { REFUND_TERMS } from "~/src/data/refunds"

import { buildProductPageStructuredDataHtml } from "~/src/lib/product-seo"
import { REPOSITORY_FACTS } from "~/src/lib/repository-facts"
import { pageHead } from "~/src/lib/seo"

import { CliRoadmapLater, CliRoadmapNotes, CliRoadmapToday } from "~/src/presentation/components/custom/cli-roadmap"
import { ContentPage } from "~/src/presentation/components/custom/content-page"
import { GeneratedTree } from "~/src/presentation/components/custom/product-pages/generated-tree"
import { CHECKED_DATE_FORMAT, KITS_CHECKED_ON, KitComparison } from "~/src/presentation/components/custom/product-pages/kit-comparison"
import {
  ArrowGlyph,
  CODE_TAGS,
  CommandCard,
  FaqList,
  ProductActions,
  ProductCallToAction,
  ProductItems,
  ProductSection,
  TEXT_LINK_CLASSNAME,
} from "~/src/presentation/components/custom/product-pages/product-page"
import { ProductPagePending } from "~/src/presentation/components/custom/product-pages/product-page-pending"
import { TierPrice } from "~/src/presentation/components/custom/tier-price"

import { ROUTES } from "~/src/routes"

const MODULES = ["auth", "billing", "email", "admin", "data", "i18n", "content", "tests", "tooling"] as const

const QUESTIONS = ["boilerplate", "source", "nextjs", "cloudflare", "teams", "purchase"] as const

const FLAG_SEPARATOR = " "

const VALUES = {
  ...REPOSITORY_FACTS,
  command: CLI_COMMAND.INIT,
  days: REFUND_TERMS.WITHDRAWAL_DAYS,
  deploySelf: stackArguments({ [CHOICE.DEPLOYMENT]: DEPLOYMENT.SELF }).join(FLAG_SEPARATOR),
  directory: SCAFFOLD_DIR,
  dryRun: CLI_DRY_RUN_FLAG,
  noBilling: stackArguments({ [CHOICE.BILLING]: NONE }).join(FLAG_SEPARATOR),
}

const METADATA_VALUES = { coverageThreshold: REPOSITORY_FACTS.coverageThreshold, languages: REPOSITORY_FACTS.languages }

const TAGS = {
  ...CODE_TAGS,
  link: (chunks: ReactNode) => (
    <Link className={TEXT_LINK_CLASSNAME} to={ROUTES.OPEN_SOURCE}>
      {chunks}
    </Link>
  ),
  price: () => <TierPrice tier={LICENSE_TIER.CORE} />,
  roadmap: (chunks: ReactNode) => (
    <AriaLink className={TEXT_LINK_CLASSNAME} href={ROUTES.DOCS.PROJECT.ROADMAP}>
      {chunks}
    </AriaLink>
  ),
}

const ROADMAP_CLASSNAME =
  "max-w-2xl text-body text-pretty text-muted-foreground [&_li]:pl-1 [&_p]:mt-5 [&_strong]:font-medium [&_strong]:text-foreground [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5"

const TanstackStartPage = (): JSX.Element => {
  const t = useTranslations(NAMESPACE)
  const format = useFormatter()
  const locale = getCurrentLocale()

  const structuredData = buildProductPageStructuredDataHtml({
    breadcrumb: t("breadcrumb"),
    description: t("metadata.description", METADATA_VALUES),
    locale,
    pathname: ROUTES.TANSTACK_START,
    title: t("metadata.title"),
  })

  return (
    <>
      <script dangerouslySetInnerHTML={structuredData} type="application/ld+json" />
      <ContentPage lead={t("lead", VALUES)} title={t("title")}>
        <ProductActions>
          <Link className={CTA_CLASSES.PRIMARY} hash={MARKETING_SECTION_IDS.PRICING} to={ROUTES.HOME}>
            {t("ctaPrimary")}
          </Link>
          <AriaLink className={CTA_CLASSES.SECONDARY} href={ROUTES.DOCS.CLI}>
            {t("ctaSecondary")}
            <ArrowGlyph />
          </AriaLink>
        </ProductActions>
        <CommandCard
          command={CLI_INIT_COMMAND}
          copiedLabel={t("command.copied")}
          copyLabel={t("command.copy")}
          label={t("command.label")}
          note={t.rich("command.note", { ...VALUES, ...CODE_TAGS })}
        />
      </ContentPage>

      <ProductSection lead={t.rich("tree.lead", { ...VALUES, ...CODE_TAGS })} title={t("tree.title")}>
        <div className="max-w-3xl">
          <GeneratedTree />
          <p className="mt-4 text-spec text-pretty text-muted-foreground">{t.rich("tree.note", { ...VALUES, ...CODE_TAGS })}</p>
        </div>
      </ProductSection>

      <ProductSection lead={t("modules.lead")} title={t("modules.title")}>
        <ProductItems
          items={MODULES.map((id) => ({
            body: t.rich(`modules.items.${id}.body`, { ...VALUES, ...CODE_TAGS }),
            id,
            label: t(`modules.items.${id}.label`),
          }))}
        />
      </ProductSection>

      <ProductSection lead={t("today.lead")} title={t("today.title")}>
        <div className={ROADMAP_CLASSNAME}>
          <CliRoadmapToday />
          <CliRoadmapNotes />
          <CliRoadmapLater />
          <p>{t.rich("today.roadmap", TAGS)}</p>
        </div>
      </ProductSection>

      <ProductSection
        lead={t("compare.lead", { date: format.dateTime(new Date(KITS_CHECKED_ON), CHECKED_DATE_FORMAT) })}
        title={t("compare.title")}
      >
        <KitComparison />
      </ProductSection>

      <ProductSection title={t("faq.title")}>
        <FaqList
          entries={QUESTIONS.map((id) => ({
            answer: t.rich(`faq.items.${id}.answer`, { ...VALUES, ...TAGS }),
            id,
            question: t(`faq.items.${id}.question`),
          }))}
        />
      </ProductSection>

      <ProductCallToAction lead={t.rich("cta.lead", TAGS)} title={t("cta.title")}>
        <Link className={CTA_CLASSES.PRIMARY} hash={MARKETING_SECTION_IDS.PRICING} to={ROUTES.HOME}>
          {t("cta.primary")}
        </Link>
        <Link className={CTA_CLASSES.SECONDARY} to={ROUTES.OPEN_SOURCE}>
          {t("cta.secondary")}
          <ArrowGlyph />
        </Link>
      </ProductCallToAction>
    </>
  )
}

const NAMESPACE = "pages.tanstack-start"
const NAMESPACES = [NAMESPACE, "stack", "stack.repository-facts"] as const

export const Route = createFileRoute("/_site/_marketing/tanstack-start")({
  component: TanstackStartPage,
  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE, values: METADATA_VALUES }),
      preloadNamespaces({ locale, namespaces: NAMESPACES, queryClient: context.queryClient }),
    ])
    return { locale, metadata }
  },
  head: pageHead(ROUTES.TANSTACK_START),
  pendingComponent: ProductPagePending,
  staticData: { namespaces: NAMESPACES },
})
