import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

export const docsMarkdownPath = ({ locale, pathname }: { readonly locale: I18n["locale"]; readonly pathname: string }): string =>
  `${localizePathname({ locale, pathname })}${FUMADOCS.DOCS.MARKDOWN_EXTENSION}`
