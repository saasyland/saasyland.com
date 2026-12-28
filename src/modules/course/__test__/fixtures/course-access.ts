import { USERS } from "~/src/modules/course/__test__/fixtures/catalogue"
import type { resolveStoredViewer, resolveViewer } from "~/src/modules/lesson/lesson.server"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

interface LessonServer {
  readonly resolveStoredViewer: typeof resolveStoredViewer
  readonly resolveViewer: typeof resolveViewer
}

const withPurchase = (viewer: Lesson["viewer"] | undefined): Lesson["viewer"] | undefined =>
  viewer?.userId === USERS.ENTITLED ? { ...viewer, emailVerified: true, ownsCourses: true } : viewer

export const withTestCourseAccess = async (importOriginal: () => Promise<LessonServer>): Promise<LessonServer> => {
  const actual = await importOriginal()

  return {
    ...actual,
    resolveStoredViewer: async () => withPurchase(await actual.resolveStoredViewer()),
    resolveViewer: async () => withPurchase(await actual.resolveViewer()),
  }
}
