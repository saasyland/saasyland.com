import { ROUTES } from "~/src/routes"

const WORKER_DIRECTORY = ".cloudflare/output/v1/workers/default"

export const BUILD = {
  CLIENT_DIRECTORY: `${WORKER_DIRECTORY}/assets`,
  IMPORT_KIND: { DYNAMIC: "dynamic-import", STATIC: "import-statement" },
  LOCALIZED_PAGES: [
    ROUTES.HOME,
    ROUTES.PRIVACY,
    ROUTES.TERMS,
    ROUTES.REFUNDS,
    ROUTES.LICENCE,
    ROUTES.AFFILIATES,
    ROUTES.OPEN_SOURCE,
    ROUTES.TANSTACK_START,
  ],
  REPOSITORY_FACTS_DIRECTORY: ".source/repository-facts",
  SERVER_DIRECTORY: `${WORKER_DIRECTORY}/bundle`,
} as const
