import type { ComponentProps, JSX } from "react"

import { Card } from "fumadocs-ui/components/card"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"

export const MdxCard = ({ href, ...props }: ComponentProps<typeof Card>): JSX.Element => {
  if (href) {
    return <Card {...props} href={localizeHref({ href, locale: getCurrentLocale() })} />
  }

  return <Card {...props} />
}
