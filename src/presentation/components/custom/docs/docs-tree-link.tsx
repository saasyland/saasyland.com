import type { JSX } from "react"

import type { Item } from "fumadocs-core/page-tree"

import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

export const DocsTreeLink = ({ page }: { readonly page: Item }): JSX.Element => (
  <a href={localizeHref({ href: page.url, locale: getCurrentLocale() })}>{page.name}</a>
)
