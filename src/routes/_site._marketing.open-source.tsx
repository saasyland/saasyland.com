import type { JSX, ReactNode } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useFormatter, useTranslations } from "use-intl/react"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { ORGANIZATION_ID } from "~/src/modules/_core/constants/seo"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { useSectionLink } from "~/src/hooks/use-section-link"

import { ADMIN_NAVIGATION } from "~/src/data/navigation"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { PRODUCT_PAGE_LINK_CLASS } from "~/src/presentation/theme/typography"

import { docsPageLink } from "~/src/lib/docs-link"
import { buildWebPageStructuredData, pageHead } from "~/src/lib/seo"

import { AnchorButton } from "~/src/presentation/components/shadcn/button"
import { ButtonGroup, ButtonGroupSeparator } from "~/src/presentation/components/shadcn/button-group"

import { ContentPage } from "~/src/presentation/components/custom/content-page"
import { CopyButton } from "~/src/presentation/components/custom/copy-button"
import { CtaLink, ctaVariants } from "~/src/presentation/components/custom/cta-link"
import { Github } from "~/src/presentation/components/custom/icons"
import { RepositoryStarsButton } from "~/src/presentation/components/custom/landing-page/components/repository-stars-button"
import { ArrowGlyph } from "~/src/presentation/components/custom/product-pages/arrow-glyph"
import { CloneOrGenerate } from "~/src/presentation/components/custom/product-pages/clone-or-generate"
import { CommandCard } from "~/src/presentation/components/custom/product-pages/command-card"
import { ProductActions } from "~/src/presentation/components/custom/product-pages/product-actions"
import { ProductCallToAction } from "~/src/presentation/components/custom/product-pages/product-call-to-action"
import { ProductFaqList } from "~/src/presentation/components/custom/product-pages/product-faq-list"
import { ProductItems } from "~/src/presentation/components/custom/product-pages/product-items"
import { ProductPagePending } from "~/src/presentation/components/custom/product-pages/product-page-pending"
import { ProductSection } from "~/src/presentation/components/custom/product-pages/product-section"
import { ProductSectionContent } from "~/src/presentation/components/custom/product-pages/product-section-content"
import { ProductSectionLead } from "~/src/presentation/components/custom/product-pages/product-section-lead"
import { RouterLink } from "~/src/presentation/components/custom/router-link"
import { StructuredData } from "~/src/presentation/components/custom/structured-data"
import { TierPrice } from "~/src/presentation/components/custom/tier-price"

import { APP_GITHUB_URL, APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const INCLUDED = ["auth", "billing", "license", "admin", "courses", "content", "i18n", "tests", "platform", "tooling"] as const

const QUESTIONS = ["free", "commercial", "cli", "updates"] as const

const CLI_SECTION_ID = "cli"

const CLONE_COMMAND = `git clone ${APP_GITHUB_URL}.git`

const LICENSING_URL = `${APP_GITHUB_URL}#licensing`

const MIT_LICENSE_URL = "https://opensource.org/license/mit"

const METADATA_VALUES = { coverageThreshold: REPOSITORY_FACTS.coverageThreshold, languages: REPOSITORY_FACTS.languages }

const SOURCE_CODE = {
  "@type": "SoftwareSourceCode",
  codeRepository: APP_GITHUB_URL,
  license: MIT_LICENSE_URL,
  name: APP_NAME,
  programmingLanguage: "TypeScript",
  publisher: { "@id": ORGANIZATION_ID },
  runtimePlatform: "Cloudflare Workers",
}

const TAGS = {
  docs: (chunks: ReactNode) => (
    <RouterLink className={PRODUCT_PAGE_LINK_CLASS} {...docsPageLink(ROUTES.DOCS.GETTING_STARTED)}>
      {chunks}
    </RouterLink>
  ),

  licensing: (chunks: ReactNode) => (
    <a className={PRODUCT_PAGE_LINK_CLASS} href={LICENSING_URL} rel="noopener noreferrer" target="_blank">
      {chunks}
    </a>
  ),

  price: () => <TierPrice tier={LICENSE_TIER.CORE} />,
}

const OpenSourcePage = (): JSX.Element => {
  const t = useTranslations(NAMESPACE)
  const locale = getCurrentLocale()
  const format = useFormatter()
  const tNavigation = useTranslations()
  const cli = useSectionLink({ hash: CLI_SECTION_ID, to: ROUTES.OPEN_SOURCE })
  const sections = format.list(ADMIN_NAVIGATION.flatMap(({ items }) => items).map(({ label }) => tNavigation(label)))

  const values = { ...REPOSITORY_FACTS, sections }
  const structuredData = buildWebPageStructuredData({
    about: [SOURCE_CODE],
    breadcrumb: t("breadcrumb"),
    description: t("metadata.description", METADATA_VALUES),
    locale,
    pathname: ROUTES.OPEN_SOURCE,
    title: t("metadata.title"),
  })

  return (
    <>
      <StructuredData data={structuredData} />
      <ContentPage lead={t("lead", REPOSITORY_FACTS)} title={t("title")}>
        <ProductActions>
          <ButtonGroup>
            <AnchorButton
              className={ctaVariants({ variant: "primary" })}
              href={APP_GITHUB_URL}
              rel="noopener noreferrer"
              target="_blank"
              variant="default"
            >
              <Github className="size-3.5 shrink-0" />
              {t("ctaPrimary")}
            </AnchorButton>
            <ButtonGroupSeparator className="bg-primary-foreground/20" />
            <RepositoryStarsButton className={ctaVariants({ variant: "primary" })} variant="default" />
          </ButtonGroup>
          <a {...cli} className={ctaVariants({ variant: "secondary" })}>
            {t("ctaSecondary")}
            <ArrowGlyph />
          </a>
        </ProductActions>
        <CommandCard command={CLONE_COMMAND} label={t("command.label")} note={t.rich("command.note", TAGS)}>
          <CopyButton copiedLabel={t("command.copied")} copyLabel={t("command.copy")} value={CLONE_COMMAND} />
        </CommandCard>
      </ContentPage>

      <ProductSection title={t("includes.title")}>
        <ProductSectionLead>{t("includes.lead")}</ProductSectionLead>
        <ProductSectionContent>
          <ProductItems
            items={INCLUDED.map((id) => ({ body: t(`includes.items.${id}.body`, values), id, label: t(`includes.items.${id}.label`) }))}
          />
        </ProductSectionContent>
      </ProductSection>

      <ProductSection id={CLI_SECTION_ID} title={t("cli.title")}>
        <ProductSectionLead>{t("cli.lead")}</ProductSectionLead>
        <ProductSectionContent>
          <CloneOrGenerate />
        </ProductSectionContent>
      </ProductSection>

      <ProductSection title={t("licence.title")}>
        <ProductSectionLead>{t.rich("licence.body", TAGS)}</ProductSectionLead>
      </ProductSection>

      <ProductSection title={t("faq.title")}>
        <ProductSectionContent>
          <ProductFaqList
            entries={QUESTIONS.map((id) => ({
              answer: t.rich(`faq.items.${id}.answer`, TAGS),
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
        <CtaLink variant="secondary" to={ROUTES.TANSTACK_START}>
          {t("cta.secondary")}
          <ArrowGlyph />
        </CtaLink>
      </ProductCallToAction>
    </>
  )
}

const NAMESPACE = "pages.open-source"

export const Route = createFileRoute("/_site/_marketing/open-source")({
  component: OpenSourcePage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE, values: METADATA_VALUES }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.OPEN_SOURCE),
  pendingComponent: ProductPagePending,
  staticData: { namespaces: [NAMESPACE] },
})
