import type { JSX, ReactNode } from "react"

import { CHOICE, DEPLOYMENT, NONE, stackArguments } from "@saasyland/stack"
import { Link, createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { CLI } from "~/src/modules/_core/constants/cli"
import { COMPARED_KITS } from "~/src/modules/_core/constants/compared-kits"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { LICENSE } from "~/src/modules/license/license.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

import { docsPageLink } from "~/src/lib/docs/docs-link"
import { pageHead } from "~/src/lib/seo/page-head"

import { CliRoadmapLater } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-later"
import { CliRoadmapNotes } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-notes"
import { CliRoadmapToday } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-today"
import { CopyButton } from "~/src/presentation/components/custom/copy-button/copy-button"
import { WebPageStructuredData } from "~/src/presentation/components/custom/document/web-page-structured-data"
import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"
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

import { ctaVariants } from "~/src/presentation/styles/classes/cta"
import { PRODUCT_PAGE_LINK_CLASS } from "~/src/presentation/styles/classes/links"

import { ROUTES } from "~/src/routes"

const MODULES = ["auth", "billing", "email", "admin", "data", "i18n", "content", "tests", "tooling"] as const

const QUESTIONS = ["boilerplate", "source", "nextjs", "cloudflare", "teams", "purchase"] as const

const FLAG_SEPARATOR = " "

const VALUES = {
  ...REPOSITORY_FACTS,
  command: CLI.COMMAND.INIT,
  days: REFUND_TERMS.WITHDRAWAL_DAYS,
  deploySelf: stackArguments({ [CHOICE.DEPLOYMENT]: DEPLOYMENT.SELF }).join(FLAG_SEPARATOR),
  directory: CLI.SCAFFOLD.DIR,
  dryRun: CLI.FLAG.DRY_RUN,
  noBilling: stackArguments({ [CHOICE.BILLING]: NONE }).join(FLAG_SEPARATOR),
}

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

  price: () => <TierPrice tier={LICENSE.TIER.CORE} />,

  roadmap: (chunks: ReactNode) => (
    <RouterLink className={PRODUCT_PAGE_LINK_CLASS} {...docsPageLink(ROUTES.DOCS.PROJECT.ROADMAP)}>
      {chunks}
    </RouterLink>
  ),
}

const TanstackStartPage = (): JSX.Element => {
  const t = useTranslations("pages.tanstack-start")
  const format = useFormat()

  return (
    <>
      <WebPageStructuredData breadcrumb={t("breadcrumb")} description={t("metadata.description")} title={t("metadata.title")} />
      <ContentPage lead={t("lead", VALUES)} title={t("title")}>
        <ProductActions>
          <CtaLink variant="primary" hash={ELEMENT_IDS.MARKETING_SECTION.PRICING} to={ROUTES.HOME}>
            {t("ctaPrimary")}
          </CtaLink>
          <RouterLink className={ctaVariants({ variant: "secondary" })} {...docsPageLink(ROUTES.DOCS.CLI)}>
            {t("ctaSecondary")}
            <ArrowGlyph />
          </RouterLink>
        </ProductActions>
        <CommandCard command={CLI.LINE.INIT.command} label={t("command.label")} note={t.rich("command.note", { ...VALUES, ...CODE_TAGS })}>
          <CopyButton copiedLabel={t("command.copied")} copyLabel={t("command.copy")} value={CLI.LINE.INIT.command} />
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
        <ProductSectionLead>
          {t("compare.lead", { date: format.date({ format: I18N.FORMATS.dateTime.calendarDateLong, value: COMPARED_KITS.CHECKED_ON }) })}
        </ProductSectionLead>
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
        <CtaLink variant="primary" hash={ELEMENT_IDS.MARKETING_SECTION.PRICING} to={ROUTES.HOME}>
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

export const Route = createFileRoute("/_site/_marketing/tanstack-start")({
  component: TanstackStartPage,

  head: pageHead,
  pendingComponent: ProductPagePending,
  staticData: { namespace: NAMESPACES.PAGES.TANSTACK_START, sharedNamespaces: [NAMESPACES.STACK.INDEX, NAMESPACES.STACK.REPOSITORY_FACTS] },
})
