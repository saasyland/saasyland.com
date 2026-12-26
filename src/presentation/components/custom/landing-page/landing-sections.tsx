import { Fragment, type JSX } from "react"

import { ComparedPosts } from "~/src/presentation/components/custom/blog/compared-posts"
import { ComparisonsFaqItem } from "~/src/presentation/components/custom/blog/comparisons-faq-item"
import { CasesSection } from "~/src/presentation/components/custom/landing-page/cases-section"
import { CliSection } from "~/src/presentation/components/custom/landing-page/cli-section"
import { CompareSection } from "~/src/presentation/components/custom/landing-page/compare-section"
import { FaqSection } from "~/src/presentation/components/custom/landing-page/faq-section"
import { FeaturesSection } from "~/src/presentation/components/custom/landing-page/features-section"
import { GateSection } from "~/src/presentation/components/custom/landing-page/gate-section"
import { HeroSection } from "~/src/presentation/components/custom/landing-page/hero-section"
import { LineSection } from "~/src/presentation/components/custom/landing-page/line-section"
import { ManifestoSection } from "~/src/presentation/components/custom/landing-page/manifesto-section"
import { NotesSection } from "~/src/presentation/components/custom/landing-page/notes-section"
import { PricingSection } from "~/src/presentation/components/custom/landing-page/pricing-section"
import { ProofSection } from "~/src/presentation/components/custom/landing-page/proof-section"
import { QualitySection } from "~/src/presentation/components/custom/landing-page/quality-section"
import { RallySection } from "~/src/presentation/components/custom/landing-page/rally-section"
import { RecordSection } from "~/src/presentation/components/custom/landing-page/record-section"
import { StackSection } from "~/src/presentation/components/custom/landing-page/stack-section"
import { StudioSection } from "~/src/presentation/components/custom/landing-page/studio-section"
import { ProductFaqItems } from "~/src/presentation/components/custom/product-pages/product-faq-items"

import LANDING_PAGE from "~/content/pages/landing.json"

export const LANDING_SECTIONS: Readonly<Record<string, JSX.Element>> = {
  cases: <CasesSection />,
  cli: <CliSection />,
  compare: (
    <CompareSection>
      <ComparedPosts />
    </CompareSection>
  ),
  faq: (
    <FaqSection>
      <ProductFaqItems />
      <ComparisonsFaqItem />
    </FaqSection>
  ),
  features: <FeaturesSection />,
  gate: <GateSection />,
  hero: <HeroSection />,
  line: <LineSection />,
  manifesto: <ManifestoSection />,
  notes: <NotesSection />,
  pricing: <PricingSection />,
  proof: <ProofSection />,
  quality: <QualitySection />,
  rally: <RallySection />,
  record: <RecordSection />,
  stack: <StackSection />,
  studio: <StudioSection />,
}

interface LandingSection {
  readonly kind: string
}

export const LandingSections = ({ sections = LANDING_PAGE.sections }: { readonly sections?: readonly LandingSection[] }): JSX.Element => (
  <>
    {sections
      .flatMap(({ kind }) => Object.entries(LANDING_SECTIONS).filter(([key]) => key === kind))
      .map(([kind, section]) => (
        <Fragment key={kind}>{section}</Fragment>
      ))}
  </>
)
