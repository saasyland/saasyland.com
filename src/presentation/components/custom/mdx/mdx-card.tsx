import type { ComponentProps, JSX } from "react"

import { Card } from "@fumadocs/base-ui/components/card"

import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

export const MdxCard = ({ href = "", ...props }: ComponentProps<typeof Card>): JSX.Element => {
  if (href.length === 0) {
    return <Card {...props} />
  }

  return <Card {...props} href={localizeHref({ href, locale: getCurrentLocale() })} />
}
