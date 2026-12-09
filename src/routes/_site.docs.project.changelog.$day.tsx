import { createFileRoute, redirect } from "@tanstack/react-router"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { ROUTES } from "~/src/routes"

const CHANGELOG_SPLAT = ROUTES.DOCS.PROJECT.CHANGELOG.slice(`${ROUTES.DOCS.INDEX}/`.length)

export const Route = createFileRoute("/_site/docs/project/changelog/$day")({
  beforeLoad: ({ params }) => {
    throw redirect({ hash: params.day, params: { _splat: CHANGELOG_SPLAT }, statusCode: HTTP_STATUS.MOVED_PERMANENTLY, to: "/docs/$" })
  },
})
