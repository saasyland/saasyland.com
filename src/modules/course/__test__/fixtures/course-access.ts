import { USERS } from "~/src/modules/course/__test__/fixtures/catalogue"
import type { Viewer } from "~/src/modules/lesson/lesson.access"

interface ViewerModule {
  readonly resolveStoredViewer: () => Promise<Viewer | undefined>
  readonly resolveViewer: () => Promise<Viewer | undefined>
}

const withPurchase = (viewer: Viewer | undefined): Viewer | undefined =>
  viewer?.userId === USERS.ENTITLED ? { ...viewer, emailVerified: true, ownsCourses: true } : viewer

export const withTestCourseAccess = async (importOriginal: () => Promise<ViewerModule>): Promise<ViewerModule> => {
  const { resolveStoredViewer, resolveViewer } = await importOriginal()

  return {
    resolveStoredViewer: async () => withPurchase(await resolveStoredViewer()),
    resolveViewer: async () => withPurchase(await resolveViewer()),
  }
}
