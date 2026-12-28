import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vite-plus/test"

import { lessonTitleQuery } from "~/src/modules/lesson/use-cases/get-lesson-title"
import { userLicenseQuery } from "~/src/modules/license/use-cases/get-user-license"
import { loadUserLicense } from "~/src/modules/license/use-cases/load-user-license"

const LESSON_ID = "lesson-billing"
const USER_ID = "user-profile"

const loadedKeys = async (license?: { readonly openedLessonId: string }) => {
  const queryClient = new QueryClient()
  const query = vi.spyOn(queryClient, "query").mockResolvedValue({ license })

  await loadUserLicense({ queryClient, userId: USER_ID })

  return query.mock.calls.map(([options]) => options.queryKey)
}

describe(loadUserLicense, () => {
  it("loads the licence of a user, and the title of the first paid lesson it opened", async () => {
    await expect(loadedKeys()).resolves.toStrictEqual([userLicenseQuery({ userId: USER_ID }).queryKey])
    await expect(loadedKeys({ openedLessonId: LESSON_ID })).resolves.toStrictEqual([
      userLicenseQuery({ userId: USER_ID }).queryKey,
      lessonTitleQuery({ lessonId: LESSON_ID }).queryKey,
    ])
  })
})
