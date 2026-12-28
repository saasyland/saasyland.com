import { screen, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { getCoursesPageQuery } from "~/src/modules/course/use-cases/get-courses"
import { videoPlaybackQuery } from "~/src/modules/video/use-cases/get-video-playback"

import { renderPage } from "~/src/lib/testing/render/page"

import {
  COURSE_ROWS,
  CREATED_COURSE_ID,
  EDITED_COURSE,
  EDITOR,
  PLAYBACK,
  RECORDING,
} from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-editor"

import locales from "~/messages/en-US/locales.json"
import adminLabels from "~/messages/en-US/pages.admin.json"

interface FormUser {
  readonly user: ReturnType<typeof userEvent.setup>
}

const { formLanguages } = adminLabels.components

export const renderAdminCourses = async ({ editor = EDITOR, path }: { readonly editor?: typeof EDITOR; readonly path: string }) => {
  const page = await renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path,

    seed: (queryClient) => {
      const courses = { rows: COURSE_ROWS, total: COURSE_ROWS.length }
      queryClient.setQueryData(getCoursesPageQuery().queryKey, courses)
      queryClient.setQueryData(getCoursesPageQuery({ pageSize: PAGINATION.PAGE_SIZE.MAX }).queryKey, courses)
      queryClient.setQueryData(courseEditorQuery({ courseId: EDITED_COURSE.id }).queryKey, editor)
      queryClient.setQueryData(courseEditorQuery({ courseId: CREATED_COURSE_ID }).queryKey, editor)
      queryClient.setQueryData(videoPlaybackQuery({ videoId: RECORDING.id }).queryKey, PLAYBACK)
    },
  })
  const invalidateQueries = vi.spyOn(page.queryClient, "invalidateQueries").mockResolvedValue()

  return { ...page, invalidateQueries }
}

export const chooseLanguage = async ({ locale, user }: FormUser & { readonly locale: I18n["locale"] }): Promise<void> => {
  await user.click(screen.getByRole("button", { name: new RegExp(formLanguages.label, "u") }))
  await user.click(await screen.findByRole("option", { name: new RegExp(locale, "u") }))
}

export const chooseOption = async ({
  label,
  option,
  user,
}: FormUser & { readonly label: string; readonly option: string }): Promise<void> => {
  await user.click(screen.getByRole("button", { name: new RegExp(label, "u") }))
  await user.click(await screen.findByRole("option", { name: option }))
}

export const fillPolishInPanel = async ({
  entries,
  user,
}: FormUser & { readonly entries: readonly (readonly [string, string])[] }): Promise<void> => {
  await user.click(screen.getByRole("button", { name: formLanguages.panel.open }))
  const panel = within(await screen.findByRole("dialog", { name: formLanguages.panel.title }))
  await Array.fromAsync(entries, async ([tab, text]) => {
    await user.click(panel.getByRole("tab", { name: new RegExp(`^${tab}`, "u") }))
    await user.click(panel.getByLabelText(locales[I18N.SUPPORTED_LOCALE.PL_PL]))
    await user.paste(text)
  })

  await user.click(panel.getByRole("button", { name: formLanguages.panel.done }))
}
