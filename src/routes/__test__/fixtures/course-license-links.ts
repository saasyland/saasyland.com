import { OFFERED_COURSE_TIER } from "~/src/modules/license/license.constants"

import { withRedirect } from "~/src/routes/__test__/fixtures/course-pages"

import { ROUTES } from "~/src/routes"

export const signedInUnlock = (path: string): string =>
  `${ROUTES.APP.LICENSE}?${new URLSearchParams({ redirect: path, tier: OFFERED_COURSE_TIER }).toString()}`

export const signedOutUnlock = (path: string): string => withRedirect({ page: ROUTES.AUTH.SIGN_UP, path: signedInUnlock(path) })
