import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { USER } from "~/src/modules/user/user.constants"

export const AUTH_LABELS = [
  { keys: Object.values(AUTH.ERROR_MESSAGES), labels: NAMESPACES.AUTH.ERRORS },
  { keys: AUTH.ROLES, labels: "components.custom.settings.account.roles" },
  { keys: Object.values(SETTINGS.TAB).map((section) => `${section}.title`), labels: "components.custom.settings.sections" },
  { keys: Object.values(SETTINGS.TAB).map((section) => `${section}.description`), labels: "components.custom.settings.sections" },
  { keys: AUTH.ROLES, labels: "pages.admin.users.filters.role.options" },
  { keys: Object.values(USER.STATUS), labels: NAMESPACES.COMPONENTS.CUSTOM.USER_STATUS_BADGE },
]
