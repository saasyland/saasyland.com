import { DOCS_PAGE } from "~/e2e/data/content"
import { TEST_PREVIEW_LESSON, testLessonPath } from "~/e2e/data/courses"
import { ROUTES } from "~/src/routes"

export const PUBLIC_PAGES = [
  ROUTES.HOME,
  ROUTES.BLOG.INDEX,
  `${ROUTES.BLOG.INDEX}/ai-coding-agents-repository-readiness`,
  ROUTES.COURSES.INDEX,
  testLessonPath(TEST_PREVIEW_LESSON.slug),
  ROUTES.DOCS.INDEX,
  DOCS_PAGE,
  ROUTES.LICENCE,
  "/this-page-does-not-exist",
]
