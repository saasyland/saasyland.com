export const LANDING_NAMESPACE = "pages.landing"

export const LANDING_NAMESPACES = [
  LANDING_NAMESPACE,
  "pages.landing.compare.content",
  "pages.landing.faq.content",
  "pages.landing.faq.license",
  "pages.landing.faq.repository-facts",
  "pages.landing.features",
  "pages.landing.gate.content",
  "pages.landing.line.repository-facts",
  "pages.landing.manifesto.repository-facts",
  "pages.landing.notes",
  "pages.landing.notes.repository-facts",
  "pages.landing.pricing.license",
  "pages.landing.pricing.repository-facts",
  "pages.landing.proof",
  "pages.landing.quality.content",
  "pages.landing.quality.repository-facts",
  "pages.landing.record.repository-facts",
  "pages.landing.studio.masterclass",
  "stack",
  "feature-catalogue",
] as const

export const TERMINAL_LINE_KIND = {
  BLANK: "blank",
  COMMAND: "command",
  OUTPUT: "output",
  PASS: "pass",
} as const

export interface TerminalLine {
  readonly kind: (typeof TERMINAL_LINE_KIND)[keyof typeof TERMINAL_LINE_KIND]
  readonly text: string
}
