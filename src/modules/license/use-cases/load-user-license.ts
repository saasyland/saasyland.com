import type { QueryClient } from "@tanstack/react-query"

import { lessonTitleQuery } from "~/src/modules/lesson/use-cases/get-lesson-title"
import { userLicenseQuery } from "~/src/modules/license/use-cases/get-user-license"
import type { User } from "~/src/modules/user/user.types"

export const loadUserLicense = async ({
  queryClient,
  userId,
}: User["userIdInput"] & { readonly queryClient: QueryClient }): Promise<void> => {
  const { license } = await queryClient.query({ ...userLicenseQuery({ userId }), staleTime: "static" })
  const lessonId = license?.openedLessonId

  if (lessonId) {
    await queryClient.query({ ...lessonTitleQuery({ lessonId }), staleTime: "static" })
  }
}
