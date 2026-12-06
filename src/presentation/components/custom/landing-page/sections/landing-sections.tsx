import type { JSX } from "react"

import { ComparedPosts } from "~/src/presentation/components/custom/blog/compared-posts"
import { ComparisonsFaqItem } from "~/src/presentation/components/custom/blog/comparisons-faq-item"
import { CasesSection } from "~/src/presentation/components/custom/landing-page/sections/cases-section"
import { CliSection } from "~/src/presentation/components/custom/landing-page/sections/cli-section"
import { CompareSection } from "~/src/presentation/components/custom/landing-page/sections/compare-section"
import { FaqSection } from "~/src/presentation/components/custom/landing-page/sections/faq-section"
import { FeaturesSection } from "~/src/presentation/components/custom/landing-page/sections/features-section"
import { GateSection } from "~/src/presentation/components/custom/landing-page/sections/gate-section"
import { HeroSection } from "~/src/presentation/components/custom/landing-page/sections/hero-section"
import { LineSection } from "~/src/presentation/components/custom/landing-page/sections/line-section"
import { ManifestoSection } from "~/src/presentation/components/custom/landing-page/sections/manifesto-section"
import { NotesSection } from "~/src/presentation/components/custom/landing-page/sections/notes-section"
import { PricingSection } from "~/src/presentation/components/custom/landing-page/sections/pricing-section"
import { ProofSection } from "~/src/presentation/components/custom/landing-page/sections/proof-section"
import { QualitySection } from "~/src/presentation/components/custom/landing-page/sections/quality-section"
import { RallySection } from "~/src/presentation/components/custom/landing-page/sections/rally-section"
import { RecordSection } from "~/src/presentation/components/custom/landing-page/sections/record-section"
import { StackSection } from "~/src/presentation/components/custom/landing-page/sections/stack-section"
import { StudioSection } from "~/src/presentation/components/custom/landing-page/sections/studio-section"
import { ProductFaqItems } from "~/src/presentation/components/custom/product-pages/product-faq-items"

import LANDING_PAGE from "~/content/pages/landing.json"

const ComparisonSection = (): JSX.Element => (
  <CompareSection>
    <ComparedPosts />
  </CompareSection>
)

const QuestionsSection = (): JSX.Element => (
  <FaqSection>
    <ProductFaqItems />
    <ComparisonsFaqItem />
  </FaqSection>
)

export const LANDING_SECTIONS: Readonly<Record<string, () => JSX.Element>> = {
  cases: CasesSection,
  cli: CliSection,
  compare: ComparisonSection,
  faq: QuestionsSection,
  features: FeaturesSection,
  gate: GateSection,
  hero: HeroSection,
  line: LineSection,
  manifesto: ManifestoSection,
  notes: NotesSection,
  pricing: PricingSection,
  proof: ProofSection,
  quality: QualitySection,
  rally: RallySection,
  record: RecordSection,
  stack: StackSection,
  studio: StudioSection,
}

const PAGE_SECTIONS = LANDING_PAGE.sections.flatMap(({ kind }) => Object.entries(LANDING_SECTIONS).filter(([key]) => key === kind))

export const LandingSections = (): JSX.Element => (
  <>
    {PAGE_SECTIONS.map(([kind, Section]) => (
      <Section key={kind} />
    ))}
  </>
)
