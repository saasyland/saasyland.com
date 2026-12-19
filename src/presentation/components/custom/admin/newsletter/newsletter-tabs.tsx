import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { NEWSLETTER_TABS } from "~/src/data/newsletter"

import { TabsList } from "~/src/presentation/components/shadcn/tabs"

import { TabsLink } from "~/src/presentation/components/custom/tabs-link"

export const NewsletterTabs = (): JSX.Element => {
  const t = useTranslations()

  return (
    <TabsList className="no-scrollbar justify-start gap-6 overflow-x-auto" variant="line">
      {NEWSLETTER_TABS.map((tab) => (
        <TabsLink className="flex-none px-0 text-sm" href={{ to: tab.to }} id={tab.to} key={tab.to}>
          {t(tab.label)}
        </TabsLink>
      ))}
    </TabsList>
  )
}
