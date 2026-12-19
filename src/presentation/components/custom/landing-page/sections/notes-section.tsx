import type { JSX } from "react"

import { queryOptions, useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"
import { loadBlogIndex } from "virtual:content-indexes"

import { type BlogPostSummary, blogNotes, toBlogPostSummary } from "~/src/integrations/fumadocs/fumadocs.blog"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { SECTION_CLASSES } from "~/src/presentation/theme/layout"

import { HighlightGroup, HighlightItem } from "~/src/presentation/components/custom/highlight"
import { LeadNote } from "~/src/presentation/components/custom/landing-page/components/lead-note"
import { NoteFacts } from "~/src/presentation/components/custom/landing-page/components/note-facts"
import { NoteTitleLink } from "~/src/presentation/components/custom/landing-page/components/note-title-link"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"

import { ROUTES } from "~/src/routes"

interface LandingNotes {
  readonly latest: BlogPostSummary[]
  readonly lead: BlogPostSummary | undefined
}

export const loadLandingNotes = async (locale: SupportedLocale): Promise<LandingNotes> => {
  const { latest, lead } = blogNotes(await loadBlogIndex(locale))

  return { latest: latest.map((post) => toBlogPostSummary({ locale, post })), lead: lead && toBlogPostSummary({ locale, post: lead }) }
}

export const landingNotesQuery = (locale: SupportedLocale) =>
  queryOptions({
    meta: { public: true },
    queryFn: () => loadLandingNotes(locale),
    queryKey: ["blog", "notes", locale],
    staleTime: Infinity,
  })

const GRID_DELAY_MS = 100

export const NotesSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.notes")

  const { data: notes } = useSuspenseQuery(landingNotesQuery(getCurrentLocale()))

  return (
    <section className="relative border-t border-border">
      <div className={SECTION_CLASSES.CONTAINER}>
        <Reveal variant="heading">
          <h2 className="max-w-[18ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className={SECTION_CLASSES.LEAD}>{t("repository-facts.description", REPOSITORY_FACTS)}</p>
        </Reveal>

        <Reveal className="mt-14 grid gap-12 md:mt-20 lg:grid-cols-[1.3fr_1fr] lg:gap-14" delay={GRID_DELAY_MS}>
          {notes.lead && <LeadNote post={notes.lead} />}

          <div className="flex flex-col">
            <h3 className="text-label text-muted-foreground uppercase lg:px-5">{t("latest")}</h3>
            <HighlightGroup className="-mx-4 mt-4 divide-y divide-border border-y border-border lg:mx-0" name="notes-highlight">
              {notes.latest.map((post) => (
                <HighlightItem className="group" contentClassName="px-4 py-6 lg:px-5" id={post.url} key={post.url}>
                  <NoteFacts post={post} />
                  <h4 className="mt-2 text-title text-balance text-foreground">
                    <NoteTitleLink post={post} />
                  </h4>
                  {typeof post.summary === "string" && (
                    <p className="mt-2 line-clamp-2 text-body-sm text-pretty text-muted-foreground transition-colors duration-400 ease-exp group-hover:text-foreground">
                      {post.summary}
                    </p>
                  )}
                </HighlightItem>
              ))}
            </HighlightGroup>

            <Link
              className="group mt-8 inline-flex items-center gap-2 self-start rounded-sm text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:ml-5"
              to={ROUTES.BLOG.INDEX}
            >
              {t("cta")}
              <ArrowRight
                aria-hidden
                className="size-3.5 transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
                strokeWidth={2}
              />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
