import {
  BUNDLE_PATH_PREFIX,
  BUSINESS_LOGO_PATH_PREFIX,
  COURSE_COVER_PATH_PREFIX,
  LESSON_ATTACHMENT_PATH_PREFIX,
  MEDIA_PATH_PREFIX,
} from "~/src/platform/static-files"

import { ROUTES } from "~/src/routes"

export interface RequestHandler {
  readonly fetch: (request: Request) => Promise<Response>
  readonly pathPrefix: string
}

export const REQUEST_HANDLERS: readonly RequestHandler[] = [
  {
    fetch: (request) =>
      import("~/src/modules/business-profile/business-profile.delivery").then(({ serveBusinessLogo }) => serveBusinessLogo(request)),

    pathPrefix: `${BUSINESS_LOGO_PATH_PREFIX}/`,
  },
  {
    fetch: (request) => import("~/src/modules/course/course.delivery").then(({ serveCover }) => serveCover(request)),
    pathPrefix: `${COURSE_COVER_PATH_PREFIX}/`,
  },
  {
    fetch: (request) => import("~/src/modules/course/course.delivery").then(({ serveCourseSitemap }) => serveCourseSitemap(request)),
    pathPrefix: ROUTES.SITEMAPS.COURSES,
  },
  {
    fetch: (request) => import("~/src/lib/sitemap-index").then(({ serveSitemapIndex }) => serveSitemapIndex(request)),
    pathPrefix: ROUTES.SITEMAPS.INDEX,
  },
  {
    fetch: (request) =>
      import("~/src/modules/lesson-attachment/lesson-attachment.delivery").then(({ serveAttachment }) => serveAttachment(request)),

    pathPrefix: `${LESSON_ATTACHMENT_PATH_PREFIX}/`,
  },
  {
    fetch: (request) => import("~/src/modules/video/video.delivery").then(({ serveMedia }) => serveMedia(request)),
    pathPrefix: `${MEDIA_PATH_PREFIX}/`,
  },
  {
    fetch: (request) => import("~/src/modules/license/license.delivery").then(({ serveBundle }) => serveBundle(request)),
    pathPrefix: `${BUNDLE_PATH_PREFIX}/`,
  },
]
