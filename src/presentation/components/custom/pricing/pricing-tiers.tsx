import type { JSX, PropsWithChildren } from "react"

import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"

export const PricingTiers = ({ children }: PropsWithChildren): JSX.Element => (
  <HighlightGroup className="grid overflow-hidden rounded-lg border border-border @2xl:grid-cols-3" name="pricing-highlight">
    {children}
  </HighlightGroup>
)
