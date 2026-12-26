import type { ComponentProps, JSX } from "react"

import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { followAttributes } from "~/src/lib/seo/seo"

const INTERNAL_PREFIX = "/"

export const MdxLink = ({ children, href, ...props }: ComponentProps<"a">): JSX.Element => {
  if (href?.startsWith(INTERNAL_PREFIX) === true) {
    return (
      <a href={localizeHref({ href, locale: getCurrentLocale() })} {...followAttributes(href)} {...props}>
        {children}
      </a>
    )
  }

  return (
    <a href={href} {...props}>
      {children}
    </a>
  )
}
