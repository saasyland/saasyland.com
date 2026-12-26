import type { JSX, ReactNode } from "react"

import { CHOICE, DEPLOYMENT, NONE, stackArguments } from "@saasyland/stack"
import { Link, createFileRoute } from "@tanstack/react-router"
import { useFormatter, useTranslations } from "use-intl/react"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { CLI_COMMAND, CLI_DRY_RUN_FLAG, CLI_INIT_COMMAND, SCAFFOLD_DIR } from "~/src/data/cli"
import { KITS_CHECKED_DATE_FORMAT, KITS_CHECKED_ON } from "~/src/data/compared-kits"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { REFUND_TERMS } from "~/src/data/refunds"

import { docsPageLink } from "~/src/lib/docs/docs-link"
import { buildWebPageStructuredData, pageHead } from "~/src/lib/seo/seo"

import { CliRoadmapLater } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-later"
import { CliRoadmapNotes } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-notes"
import { CliRoadmapToday } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-today"
import { CopyButton } from "~/src/presentation/components/custom/copy-button/copy-button"
import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"
import { CtaLink, ctaVariants } from "~/src/presentation/components/custom/navigation/cta-link"
import { RouterLink } from "~/src/presentation/components/custom/navigation/router-link"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"
import { TierPrice } from "~/src/presentation/components/custom/pricing/tier-price"
import { ArrowGlyph } from "~/src/presentation/components/custom/product-pages/arrow-glyph"
import { CommandCard } from "~/src/presentation/components/custom/product-pages/command-card"
import { GeneratedTree } from "~/src/presentation/components/custom/product-pages/generated-tree"
import { KitComparison } from "~/src/presentation/components/custom/product-pages/kit-comparison"
import { ProductActions } from "~/src/presentation/components/custom/product-pages/product-actions"
import { ProductCallToAction } from "~/src/presentation/components/custom/product-pages/product-call-to-action"
import { ProductFaqList } from "~/src/presentation/components/custom/product-pages/product-faq-list"
import { ProductItems } from "~/src/presentation/components/custom/product-pages/product-items"
import { ProductPagePending } from "~/src/presentation/components/custom/product-pages/product-page-pending"
import { ProductSection } from "~/src/presentation/components/custom/product-pages/product-section"
import { ProductSectionContent } from "~/src/presentation/components/custom/product-pages/product-section-content"
import { ProductSectionLead } from "~/src/presentation/components/custom/product-pages/product-section-lead"

import { PRODUCT_PAGE_LINK_CLASS } from "~/src/presentation/styles/classes/links"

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

const CODE_TAGS = {
  code: (chunks: ReactNode) => <code className="font-mono text-code whitespace-nowrap text-foreground">{chunks}</code>,
}

const TAGS = {
  ...CODE_TAGS,

  link: (chunks: ReactNode) => (
    <Link className={PRODUCT_PAGE_LINK_CLASS} to={ROUTES.OPEN_SOURCE}>
      {chunks}
    </Link>
  ),

  price: () => <TierPrice tier={LICENSE_TIER.CORE} />,

  roadmap: (chunks: ReactNode) => (
    <RouterLink className={PRODUCT_PAGE_LINK_CLASS} {...docsPageLink(ROUTES.DOCS.PROJECT.ROADMAP)}>
      {chunks}
    </RouterLink>
  ),
}

const TanstackStartPage = (): JSX.Element => {
  const t = useTranslations(NAMESPACE)
  const format = useFormatter()
  const locale = getCurrentLocale()

  const structuredData = buildWebPageStructuredData({
    breadcrumb: t("breadcrumb"),
    description: t("metadata.description", METADATA_VALUES),
    locale,
    pathname: ROUTES.TANSTACK_START,
    title: t("metadata.title"),
  })

  return (
    <>
      <StructuredData data={structuredData} />
      <ContentPage lead={t("lead", VALUES)} title={t("title")}>
        <ProductActions>
          <CtaLink variant="primary" hash={MARKETING_SECTION_IDS.PRICING} to={ROUTES.HOME}>
            {t("ctaPrimary")}
          </CtaLink>
          <RouterLink className={ctaVariants({ variant: "secondary" })} {...docsPageLink(ROUTES.DOCS.CLI)}>
            {t("ctaSecondary")}
            <ArrowGlyph />
          </RouterLink>
        </ProductActions>
        <CommandCard command={CLI_INIT_COMMAND} label={t("command.label")} note={t.rich("command.note", { ...VALUES, ...CODE_TAGS })}>
          <CopyButton copiedLabel={t("command.copied")} copyLabel={t("command.copy")} value={CLI_INIT_COMMAND} />
        </CommandCard>
      </ContentPage>

      <ProductSection title={t("tree.title")}>
        <ProductSectionLead>{t.rich("tree.lead", { ...VALUES, ...CODE_TAGS })}</ProductSectionLead>
        <ProductSectionContent>
          <div className="max-w-3xl">
            <GeneratedTree />
            <p className="mt-4 text-spec text-pretty text-muted-foreground">{t.rich("tree.note", { ...VALUES, ...CODE_TAGS })}</p>
          </div>
        </ProductSectionContent>
      </ProductSection>

      <ProductSection title={t("modules.title")}>
        <ProductSectionLead>{t("modules.lead")}</ProductSectionLead>
        <ProductSectionContent>
          <ProductItems
            items={MODULES.map((id) => ({
              body: t.rich(`modules.items.${id}.body`, { ...VALUES, ...CODE_TAGS }),
              id,
              label: t(`modules.items.${id}.label`),
            }))}
          />
        </ProductSectionContent>
      </ProductSection>

      <ProductSection title={t("today.title")}>
        <ProductSectionLead>{t("today.lead")}</ProductSectionLead>
        <ProductSectionContent>
          <div className="max-w-2xl text-body text-pretty text-muted-foreground [&_li]:pl-1 [&_p]:mt-5 [&_strong]:font-medium [&_strong]:text-foreground [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5">
            <CliRoadmapToday />
            <CliRoadmapNotes />
            <CliRoadmapLater />
            <p>{t.rich("today.roadmap", TAGS)}</p>
          </div>
        </ProductSectionContent>
      </ProductSection>

      <ProductSection title={t("compare.title")}>
        <ProductSectionLead>{t("compare.lead", { date: format.dateTime(KITS_CHECKED_ON, KITS_CHECKED_DATE_FORMAT) })}</ProductSectionLead>
        <ProductSectionContent>
          <KitComparison />
        </ProductSectionContent>
      </ProductSection>

      <ProductSection title={t("faq.title")}>
        <ProductSectionContent>
          <ProductFaqList
            entries={QUESTIONS.map((id) => ({
              answer: t.rich(`faq.items.${id}.answer`, { ...VALUES, ...TAGS }),
              id,
              question: t(`faq.items.${id}.question`),
            }))}
          />
        </ProductSectionContent>
      </ProductSection>

      <ProductCallToAction lead={t.rich("cta.lead", TAGS)} title={t("cta.title")}>
        <CtaLink variant="primary" hash={MARKETING_SECTION_IDS.PRICING} to={ROUTES.HOME}>
          {t("cta.primary")}
        </CtaLink>
        <CtaLink variant="secondary" to={ROUTES.OPEN_SOURCE}>
          {t("cta.secondary")}
          <ArrowGlyph />
        </CtaLink>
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
