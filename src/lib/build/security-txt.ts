import { SECURITY_TXT } from "~/src/modules/_core/constants/security-txt"

import { APP_URL, CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const securityTxt = (): string =>
  [
    `${SECURITY_TXT.FIELD.CONTACT}: mailto:${CONTACT_EMAIL}`,
    `${SECURITY_TXT.FIELD.EXPIRES}: ${SECURITY_TXT.EXPIRES}`,
    `${SECURITY_TXT.FIELD.PREFERRED_LANGUAGES}: ${SECURITY_TXT.LANGUAGES.join(", ")}`,
    `${SECURITY_TXT.FIELD.CANONICAL}: ${APP_URL}${ROUTES.WELL_KNOWN.SECURITY_TXT}`,
    `${SECURITY_TXT.FIELD.POLICY}: ${APP_URL}${ROUTES.DOCS.PROJECT.SECURITY_POLICY}`,
  ]
    .map((field) => `${field}\n`)
    .join("")
