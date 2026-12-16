import { DOCS_MARKDOWN_EXTENSION } from "~/src/integrations/fumadocs/fumadocs.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

export const docsMarkdownPath = ({ locale, pathname }: { readonly locale: SupportedLocale; readonly pathname: string }): string =>
  `${localizePathname({ locale, pathname })}${DOCS_MARKDOWN_EXTENSION}`
