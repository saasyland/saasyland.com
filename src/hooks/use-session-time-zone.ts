import { useQuery } from "@tanstack/react-query"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

export const useSessionTimeZone = (): string =>
  useQuery({ ...getCurrentSessionQuery, enabled: false, select: (session) => session?.user.timezone }).data ?? I18N.DEFAULT_TIMEZONE
