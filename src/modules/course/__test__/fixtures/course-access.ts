import { USERS } from "~/src/modules/course/__test__/fixtures/catalogue"
import type { resolveViewer, viewerOf } from "~/src/modules/lesson/lesson.server"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

interface LessonServer {
  readonly resolveViewer: typeof resolveViewer
  readonly viewerOf: typeof viewerOf
}

const withPurchase = (viewer: Lesson["viewer"]): Lesson["viewer"] =>
  viewer.userId === USERS.ENTITLED ? { ...viewer, emailVerified: true, ownsCourses: true } : viewer

export const withTestCourseAccess = async (importOriginal: () => Promise<LessonServer>): Promise<LessonServer> => {
  const actual = await importOriginal()

  return {
    ...actual,

    resolveViewer: async (request) => {
      const viewer = await actual.resolveViewer(request)

      return viewer && withPurchase(viewer)
    },

    viewerOf: async (user) => withPurchase(await actual.viewerOf(user)),
  }
}
