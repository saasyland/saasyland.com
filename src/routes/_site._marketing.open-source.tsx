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

import { docsPageLink } from "~/src/lib/docs/docs-link"
import { buildWebPageStructuredData, pageHead } from "~/src/lib/seo/seo"

import { ButtonGroup, ButtonGroupSeparator } from "~/src/presentation/components/shadcn/button-group"
import { AnchorButton } from "~/src/presentation/components/shadcn/button/anchor-button"

import { CopyButton } from "~/src/presentation/components/custom/copy-button/copy-button"
import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"
import { Github } from "~/src/presentation/components/custom/icons/github"
import { RepositoryStarsButton } from "~/src/presentation/components/custom/landing-page/repository-stars-button"
import { CtaLink, ctaVariants } from "~/src/presentation/components/custom/navigation/cta-link"
import { RouterLink } from "~/src/presentation/components/custom/navigation/router-link"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"
import { TierPrice } from "~/src/presentation/components/custom/pricing/tier-price"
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

import { PRODUCT_PAGE_LINK_CLASS } from "~/src/presentation/styles/classes/links"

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
  const t = useTranslations()
  const locale = getCurrentLocale()
  const format = useFormatter()
  const cli = useSectionLink({ hash: CLI_SECTION_ID, to: ROUTES.OPEN_SOURCE })

  const sections = format.list(ADMIN_NAVIGATION.flatMap(({ items }) => items).map(({ label }) => t(label)))

  const values = { ...REPOSITORY_FACTS, sections }
  const structuredData = buildWebPageStructuredData({
    about: [SOURCE_CODE],
    breadcrumb: t("pages.open-source.breadcrumb"),
    description: t("pages.open-source.metadata.description", METADATA_VALUES),
    locale,
    pathname: ROUTES.OPEN_SOURCE,
    title: t("pages.open-source.metadata.title"),
  })

  return (
    <>
      <StructuredData data={structuredData} />
      <ContentPage lead={t("pages.open-source.lead", REPOSITORY_FACTS)} title={t("pages.open-source.title")}>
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
              {t("pages.open-source.ctaPrimary")}
            </AnchorButton>
            <ButtonGroupSeparator className="bg-primary-foreground/20" />
            <RepositoryStarsButton className={ctaVariants({ variant: "primary" })} variant="default" />
          </ButtonGroup>
          <a {...cli} className={ctaVariants({ variant: "secondary" })}>
            {t("pages.open-source.ctaSecondary")}
            <ArrowGlyph />
          </a>
        </ProductActions>
        <CommandCard
          command={CLONE_COMMAND}
          label={t("pages.open-source.command.label")}
          note={t.rich("pages.open-source.command.note", TAGS)}
        >
          <CopyButton
            copiedLabel={t("pages.open-source.command.copied")}
            copyLabel={t("pages.open-source.command.copy")}
            value={CLONE_COMMAND}
          />
        </CommandCard>
      </ContentPage>

      <ProductSection title={t("pages.open-source.includes.title")}>
        <ProductSectionLead>{t("pages.open-source.includes.lead")}</ProductSectionLead>
        <ProductSectionContent>
          <ProductItems
            items={INCLUDED.map((id) => ({
              body: t(`pages.open-source.includes.items.${id}.body`, values),
              id,
              label: t(`pages.open-source.includes.items.${id}.label`),
            }))}
          />
        </ProductSectionContent>
      </ProductSection>

      <ProductSection id={CLI_SECTION_ID} title={t("pages.open-source.cli.title")}>
        <ProductSectionLead>{t("pages.open-source.cli.lead")}</ProductSectionLead>
        <ProductSectionContent>
          <CloneOrGenerate />
        </ProductSectionContent>
      </ProductSection>

      <ProductSection title={t("pages.open-source.licence.title")}>
        <ProductSectionLead>{t.rich("pages.open-source.licence.body", TAGS)}</ProductSectionLead>
      </ProductSection>

      <ProductSection title={t("pages.open-source.faq.title")}>
        <ProductSectionContent>
          <ProductFaqList
            entries={QUESTIONS.map((id) => ({
              answer: t.rich(`pages.open-source.faq.items.${id}.answer`, TAGS),
              id,
              question: t(`pages.open-source.faq.items.${id}.question`),
            }))}
          />
        </ProductSectionContent>
      </ProductSection>

      <ProductCallToAction lead={t.rich("pages.open-source.cta.lead", TAGS)} title={t("pages.open-source.cta.title")}>
        <CtaLink variant="primary" hash={MARKETING_SECTION_IDS.PRICING} to={ROUTES.HOME}>
          {t("pages.open-source.cta.primary")}
        </CtaLink>
        <CtaLink variant="secondary" to={ROUTES.TANSTACK_START}>
          {t("pages.open-source.cta.secondary")}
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
