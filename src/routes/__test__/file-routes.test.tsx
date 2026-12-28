import { describe, expect, it } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import { serveBusinessLogo } from "~/src/modules/business-profile/business-profile.delivery"
import { serveCourseSitemap, serveCover } from "~/src/modules/course/course.delivery"
import { serveAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.delivery"
import { serveBundle } from "~/src/modules/license/license.delivery"
import { serveMedia } from "~/src/modules/video/video.delivery"

import { Route as CourseSitemapRoute } from "~/src/routes/(sitemaps)/sitemap-courses[.]xml"
import { Route as SitemapIndexRoute } from "~/src/routes/(sitemaps)/sitemap[.]xml"
import { Route as BundleRoute } from "~/src/routes/bundles/$"
import { Route as MediaRoute } from "~/src/routes/media/$"
import { Route as CoverRoute } from "~/src/routes/media/covers.$"
import { Route as DownloadRoute } from "~/src/routes/media/downloads.$"
import { Route as LogoRoute } from "~/src/routes/media/logos.$"

import { methodNotAllowed } from "~/src/lib/http/http"
import { serveSitemapIndex } from "~/src/lib/seo/sitemap-index"

describe("routes that answer with a file", () => {
  it.each([
    { file: "a template bundle", route: BundleRoute, serve: serveBundle },
    { file: "a video", route: MediaRoute, serve: serveMedia },
    { file: "a course cover", route: CoverRoute, serve: serveCover },
    { file: "a lesson download", route: DownloadRoute, serve: serveAttachment },
    { file: "the business logo", route: LogoRoute, serve: serveBusinessLogo },
    { file: "the course sitemap", route: CourseSitemapRoute, serve: serveCourseSitemap },
    { file: "the sitemap index", route: SitemapIndexRoute, serve: serveSitemapIndex },
  ])("serve $file to a read, and refuse every other method", ({ route, serve }) => {
    expect(route.options.server?.handlers).toStrictEqual({ ANY: methodNotAllowed, GET: serve })
  })

  it("name the methods they accept when they refuse one", () => {
    const response = methodNotAllowed()

    expect(response.status).toBe(HTTP.STATUS.METHOD_NOT_ALLOWED)
    expect(response.headers.get("allow")).toBe("GET, HEAD")
  })
})
