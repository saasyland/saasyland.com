import { Fragment, type JSX } from "react"

import { LANDING_SECTIONS } from "~/src/presentation/components/custom/landing-page/landing-section-registry"

import LANDING_PAGE from "~/content/pages/landing.json"

export const LandingSections = ({
  sections = LANDING_PAGE.sections,
}: {
  readonly sections?: readonly {
    readonly kind: string
  }[]
}): JSX.Element => (
  <>
    {sections
      .flatMap(({ kind }) => Object.entries(LANDING_SECTIONS).filter(([key]) => key === kind))
      .map(([kind, section]) => (
        <Fragment key={kind}>{section}</Fragment>
      ))}
  </>
)
