import type { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

declare module "use-intl" {
  interface AppConfig {
    Formats: typeof I18N.FORMATS
    Locale: I18n["locale"]
  }
}
