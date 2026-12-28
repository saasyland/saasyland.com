import type { I18n } from "~/src/integrations/use-intl/i18n.types"

export interface Workers {
  renderedPage: { readonly locale: I18n["locale"]; readonly page: Response; readonly request: Request }
}
