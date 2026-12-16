import type { JSX, ReactNode } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { docsPageLink } from "~/src/lib/docs-link"

import { FaqItem } from "~/src/presentation/components/custom/landing-page/components/faq-item"
import { TEXT_LINK_CLASSNAME } from "~/src/presentation/components/custom/product-pages/product-page"
import { RouterLink } from "~/src/presentation/components/custom/router-link"

import { ROUTES } from "~/src/routes"

const QUESTIONS = ["free", "nextjs"] as const

const TAGS = {
  ...REPOSITORY_FACTS,

  open: (chunks: ReactNode) => (
    <Link className={TEXT_LINK_CLASSNAME} to={ROUTES.OPEN_SOURCE}>
      {chunks}
    </Link>
  ),

  product: (chunks: ReactNode) => (
    <Link className={TEXT_LINK_CLASSNAME} to={ROUTES.TANSTACK_START}>
      {chunks}
    </Link>
  ),

  roadmap: (chunks: ReactNode) => (
    <RouterLink className={TEXT_LINK_CLASSNAME} {...docsPageLink(ROUTES.DOCS.PROJECT.ROADMAP)}>
      {chunks}
    </RouterLink>
  ),
}

export const ProductFaqItems = (): JSX.Element => {
  const t = useTranslations("pages.landing.faq.license.items")

  return (
    <>
      {QUESTIONS.map((id) => (
        <FaqItem answer={t.rich(`${id}.answer`, TAGS)} id={id} key={id} question={t(`${id}.question`)} />
      ))}
    </>
  )
}
