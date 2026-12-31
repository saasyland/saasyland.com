import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { COURSE } from "~/src/modules/course/course.constants"
import { createCourseMutation } from "~/src/modules/course/use-cases/create-course"

import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"

import { chooseLanguage } from "~/src/presentation/components/custom/admin/__test__/fixtures/form-languages"
import { CREATED_COURSE_ID, EDITED_COURSE } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-editor"
import {
  chooseOption,
  fillPolishInPanel,
  renderAdminCourses,
} from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-pages"

import validations from "~/messages/en-US/course.validations.json"
import createLabels from "~/messages/en-US/pages.admin.courses.create.json"
import labels from "~/messages/en-US/pages.admin.courses.json"
import { ROUTES } from "~/src/routes"

const renderCourseCreation = () => renderAdminCourses({ path: ROUTES.ADMIN.COURSES.CREATE })

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(createCourseMutation, "mutationFn").mockResolvedValue({ id: CREATED_COURSE_ID })
})

describe("admin course creation", () => {
  it("explains what is missing before creating anything", async () => {
    const { user } = await renderCourseCreation()

    expect(screen.getByRole("heading", { level: 1, name: createLabels.title })).toBeVisible()

    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await expect(screen.findAllByText(validations.defaultLocaleRequired)).resolves.toHaveLength(2)
    expect(screen.getByText(validations.slugInvalid)).toBeVisible()
    expect(createCourseMutation.mutationFn).not.toHaveBeenCalled()
  })

  it("creates the course and opens its editor", async () => {
    const { router, user } = await renderCourseCreation()

    await fill({ field: screen.getByLabelText(labels.form.courseTitle), text: "Build a SaaS", user })
    await fill({ field: screen.getByLabelText(labels.form.summary), text: "From zero.", user })
    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, user })

    expect(screen.getByText("Build a SaaS")).toHaveAttribute("lang", I18N.SUPPORTED_LOCALE.EN_US)

    await fill({ field: screen.getByLabelText(labels.form.courseTitle), text: "Zbuduj SaaS", user })

    expect(screen.getByLabelText(labels.form.summary)).toHaveValue("")

    await fillPolishInPanel({ entries: [[labels.form.summary, "Od zera."]], user })
    await fill({ field: screen.getByLabelText(labels.form.slug), text: "build-a-saas", user })
    await chooseOption({ label: labels.form.kind, option: labels.form.kinds.project, user })
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(`${ROUTES.ADMIN.COURSES.INDEX}/${CREATED_COURSE_ID}`)
    })

    expect(createCourseMutation.mutationFn).toHaveBeenCalledWith(
      {
        icon: COURSE.ICON.BOOK_OPEN,
        kind: COURSE.KIND.PROJECT,
        level: COURSE.LEVEL.BEGINNER,
        outcomes: {},
        prerequisites: {},
        slug: "build-a-saas",
        status: COURSE.STATUS.DRAFT,
        summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "From zero.", [I18N.SUPPORTED_LOCALE.PL_PL]: "Od zera." },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Build a SaaS", [I18N.SUPPORTED_LOCALE.PL_PL]: "Zbuduj SaaS" },
      },
      expect.anything(),
    )
    expect(toast.success).toHaveBeenCalledWith(labels.form.created)
  })

  it("sets the level, the icon, the outcomes and the prerequisites in each language", async () => {
    const { user } = await renderCourseCreation()

    await fill({ field: screen.getByLabelText(labels.form.courseTitle), text: "Build a SaaS", user })
    await fill({ field: screen.getByLabelText(labels.form.summary), text: "From zero.", user })
    await fill({ field: screen.getByLabelText(labels.form.slug), text: "build-a-saas", user })
    await chooseOption({ label: labels.form.level, option: labels.form.levels.advanced, user })
    await chooseOption({ label: labels.form.icon, option: labels.form.icons.rocket, user })
    await user.click(screen.getByRole("button", { name: labels.form.outcomes.add }))
    await user.click(screen.getByRole("button", { name: labels.form.outcomes.add }))
    await fill({ field: screen.getByLabelText("Outcome 1"), text: "Deploy", user })
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await expect(screen.findByText(validations.itemRequired)).resolves.toBeVisible()

    await user.click(screen.getByRole("button", { name: "Remove outcome 2" }))
    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, user })
    await user.click(screen.getByRole("button", { name: labels.form.outcomes.add }))
    await fill({ field: screen.getByLabelText("Outcome 1"), text: "Wdróż", user })
    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.EN_US, user })
    await user.click(screen.getByRole("button", { name: labels.form.prerequisites.add }))
    await fill({ field: screen.getByLabelText("Prerequisite 1"), text: "TypeScript", user })
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await waitFor(() => {
      expect(createCourseMutation.mutationFn).toHaveBeenCalledWith(
        expect.objectContaining({
          icon: COURSE.ICON.ROCKET,
          level: COURSE.LEVEL.ADVANCED,
          outcomes: { [I18N.SUPPORTED_LOCALE.EN_US]: ["Deploy"], [I18N.SUPPORTED_LOCALE.PL_PL]: ["Wdróż"] },
          prerequisites: { [I18N.SUPPORTED_LOCALE.EN_US]: ["TypeScript"] },
        }),
        expect.anything(),
      )
    })
  })

  it("keeps each outcome's text when one is removed, and moves focus to the next outcome, the previous one, then the add button", async () => {
    const { user } = await renderCourseCreation()

    await Array.fromAsync(["Deploy", "Bill", "Ship"].entries(), async ([index, text]) => {
      await user.click(screen.getByRole("button", { name: labels.form.outcomes.add }))
      await fill({ field: screen.getByLabelText(`Outcome ${index + 1}`), text, user })
    })

    await user.click(screen.getByRole("button", { name: "Remove outcome 1" }))

    expect(screen.getByLabelText("Outcome 1")).toHaveValue("Bill")
    expect(screen.getByLabelText("Outcome 2")).toHaveValue("Ship")
    expect(screen.getByLabelText("Outcome 1")).toHaveFocus()

    await user.click(screen.getByRole("button", { name: "Remove outcome 2" }))

    expect(screen.getByLabelText("Outcome 1")).toHaveFocus()

    await user.click(screen.getByRole("button", { name: "Remove outcome 1" }))

    expect(screen.getByRole("button", { name: labels.form.outcomes.add })).toHaveFocus()
  })

  it("ignores an empty selection from the native select", async () => {
    const { user } = await renderCourseCreation()

    const kindField = present(screen.getByText(labels.form.kind).closest("div"))
    fireEvent.change(within(kindField).getByRole("combobox", { hidden: true }), { target: { value: "" } })
    await fill({ field: screen.getByLabelText(labels.form.courseTitle), text: "Build a SaaS", user })
    await fill({ field: screen.getByLabelText(labels.form.summary), text: "From zero.", user })
    await fill({ field: screen.getByLabelText(labels.form.slug), text: "build-a-saas", user })
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await waitFor(() => {
      expect(createCourseMutation.mutationFn).toHaveBeenCalledWith(expect.objectContaining({ kind: COURSE.KIND.COURSE }), expect.anything())
    })
  })

  it("explains a slug that is already taken", async () => {
    vi.spyOn(createCourseMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.CONFLICT.code))
    const { user } = await renderCourseCreation()

    await fill({ field: screen.getByLabelText(labels.form.courseTitle), text: "Again", user })
    await fill({ field: screen.getByLabelText(labels.form.summary), text: "Twice.", user })
    await fill({ field: screen.getByLabelText(labels.form.slug), text: EDITED_COURSE.slug, user })
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await expect(screen.findByText(validations.courseSlugTaken)).resolves.toBeVisible()
    expect(screen.getByLabelText(labels.form.slug)).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByLabelText(labels.form.slug)).toHaveFocus()
    expect(toast.error).not.toHaveBeenCalled()
  })
})
