import { act, cleanup, render, screen } from "@testing-library/react"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { LESSON_SAVED_TOAST_ID } from "~/src/modules/lesson/lesson.constants"

import { Toaster } from "~/src/presentation/components/shadcn/sonner"

import sonnerMessages from "~/messages/en-US/components.shadcn.sonner.json"
import coursesMessages from "~/messages/en-US/pages.admin.courses.json"

const renderToaster = (): void => {
  render(
    <IntlProvider locale="en-US" messages={{ components: { shadcn: { sonner: sonnerMessages } } }}>
      <Toaster />
    </IntlProvider>,
  )
}

const toastsReading = async (text: string): Promise<HTMLElement[]> => {
  await screen.findAllByText(text)

  return screen.getAllByRole("listitem").filter((item) => item.textContent === text)
}

afterEach(() => {
  act(() => {
    toast.dismiss()
  })
  cleanup()
})

describe("Toaster", () => {
  it("stacks two toasts without an id, even when they say the same", async () => {
    renderToaster()

    act(() => {
      toast.success(coursesMessages.lesson.saved)
      toast.success(coursesMessages.lessonEditor.saved)
    })

    await expect(toastsReading(coursesMessages.lessonEditor.saved)).resolves.toHaveLength(2)
  })

  it("replaces the new lesson's toast with the lesson editor's, because both pass the lesson's toast id", async () => {
    renderToaster()

    act(() => {
      toast.success(coursesMessages.lesson.savedUploading, { id: LESSON_SAVED_TOAST_ID })
      toast.success(coursesMessages.lessonEditor.saved, { id: LESSON_SAVED_TOAST_ID })
    })

    await expect(toastsReading(coursesMessages.lessonEditor.saved)).resolves.toHaveLength(1)
    expect(screen.queryByText(coursesMessages.lesson.savedUploading)).toBeNull()
  })
})
