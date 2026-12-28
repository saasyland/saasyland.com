import type { JSX } from "react"

import { ArrowRight, Check } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { TERMINAL } from "~/src/modules/_core/constants/terminal"
import type { Terminal } from "~/src/modules/_core/types/terminal"

import { useSectionLink } from "~/src/hooks/site/use-section-link"

import { docsPageLink } from "~/src/lib/docs/docs-link"

import { ConceptLoop } from "~/src/presentation/components/custom/landing-page/concept-loop"
import { Reveal } from "~/src/presentation/components/custom/landing-page/reveal"
import { TerminalRow } from "~/src/presentation/components/custom/landing-page/terminal-row"
import { RouterLink } from "~/src/presentation/components/custom/navigation/router-link"

import { ROUTES } from "~/src/routes"

const SPEC_KEYS = ["vitest", "playwright", "typescript"] as const

const TERMINAL_LINES: readonly Terminal["line"][] = [
  { kind: TERMINAL.LINE_KIND.COMMAND, text: REPOSITORY_FACTS.coverageCommand },
  {
    kind: TERMINAL.LINE_KIND.OUTPUT,
    text: `Test Files  ${REPOSITORY_FACTS.testFiles} passed (${REPOSITORY_FACTS.testFiles})`,
  },
  { kind: TERMINAL.LINE_KIND.BLANK, text: "" },
  { kind: TERMINAL.LINE_KIND.PASS, text: "% Stmts     100" },
  { kind: TERMINAL.LINE_KIND.PASS, text: "% Branch    100" },
  { kind: TERMINAL.LINE_KIND.PASS, text: "% Funcs     100" },
  { kind: TERMINAL.LINE_KIND.PASS, text: "% Lines     100" },
]

const TERMINAL_IMAGE_SIZES =
  "(min-width: 80rem) calc((80rem - 9rem) * 1.05 / 2.05 - 2px), (min-width: 64rem) calc((100vw - 9rem) * 1.05 / 2.05 - 2px), (min-width: 48rem) calc(100vw - 5rem - 2px), calc(100vw - 3rem - 2px)"

export const QualitySection = (): JSX.Element => {
  const t = useTranslations("pages.landing.quality")
  const pricing = useSectionLink({ hash: ELEMENT_IDS.MARKETING_SECTION.PRICING, to: ROUTES.HOME })

  return (
    <section className="relative border-t border-border" id={ELEMENT_IDS.MARKETING_SECTION.QUALITY}>
      <div className="mx-auto grid w-full max-w-site gap-x-16 gap-y-14 px-6 py-section md:px-10 md:py-32 lg:grid-cols-[1fr_1.05fr] lg:items-start">
        <Reveal variant="heading">
          <h2 className="max-w-[14ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className="mt-5 max-w-xl text-statement text-pretty text-foreground">{t("lead")}</p>
          <p className="mt-5 max-w-xl text-body text-pretty text-muted-foreground">{t("repository-facts.body", REPOSITORY_FACTS)}</p>
          <p className="mt-4 max-w-xl text-body text-pretty text-muted-foreground">{t("consequence")}</p>

          <ul className="mt-8 space-y-2.5 border-t border-border pt-8">
            {SPEC_KEYS.map((key) => (
              <li className="flex items-start gap-3" key={key}>
                <Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-ring" strokeWidth={2.25} />
                <span className="text-spec text-pretty text-muted-foreground">{t(`repository-facts.specs.${key}`, REPOSITORY_FACTS)}</span>
              </li>
            ))}
          </ul>

          <RouterLink
            className="mt-4 flex w-fit rounded-sm text-spec text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-4 data-focus-visible:outline-ring data-focus-visible:outline-solid"
            {...docsPageLink(ROUTES.DOCS.TESTING.COVERAGE)}
          >
            {t("content.coverageLink")}
          </RouterLink>

          <a
            {...pricing}
            className="group mt-10 inline-flex items-center gap-2 rounded-sm text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            {t("cta")}
            <ArrowRight
              aria-hidden
              className="size-3.5 transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
              strokeWidth={2}
            />
          </a>
        </Reveal>

        <Reveal className="min-w-0 [--rise-delay:120ms] lg:sticky lg:top-24">
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="flex items-center gap-2.5 border-b border-border bg-background/40 px-4 py-2.5">
              <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-ring" />
              <span className="text-spec text-muted-foreground">{t("terminalTitle")}</span>
            </div>

            <ConceptLoop
              className="motion-reduce:hidden max-sm:hidden"
              isDecorative
              label={t("terminalTitle")}
              name="coverage-run"
              sizes={TERMINAL_IMAGE_SIZES}
            />

            <div className="sr-only motion-reduce:not-sr-only max-sm:not-sr-only">
              <pre className="p-5 font-mono text-spec leading-[1.9] wrap-break-word whitespace-pre-wrap md:p-7">
                {TERMINAL_LINES.map((line) => (
                  <TerminalRow {...line} key={`${line.kind}:${line.text}`} />
                ))}
              </pre>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
