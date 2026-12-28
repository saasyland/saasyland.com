import { act, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COURSE } from "~/src/modules/course/course.constants"
import { saveLessonProgressMutation } from "~/src/modules/lesson-progress/use-cases/save-lesson-progress"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lessonQuery } from "~/src/modules/lesson/use-cases/get-lesson"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"

import { COURSE_PATH, COURSE_SLUG, GUEST_PAGE, LEARNER_PAGE, PLAYBACK, lessonPageOf } from "~/src/routes/__test__/data/course-pages"
import { renderCourses } from "~/src/routes/__test__/fixtures/courses"

import { attemptAsync } from "~/src/lib/errors/result"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import { RecordingPlayer } from "~/src/presentation/components/custom/courses/recording-player"

import meta from "~/messages/en-US/components.custom.lesson-meta.json"
import messages from "~/messages/en-US/pages.courses.json"

vi.mock(import("~/src/presentation/components/custom/courses/recording-player"), () => ({
  RecordingPlayer: vi.fn<typeof RecordingPlayer>(({ startAt }) => <div data-start={startAt} data-testid="video-player" />),
}))

const player = () => {
  const [props] = present(vi.mocked(RecordingPlayer).mock.lastCall)

  return props
}

const save = vi.fn<NonNullable<typeof saveLessonProgressMutation.mutationFn>>(({ completed, lessonId }) =>
  Promise.resolve({ completed, lessonId }),
)

const saved = () => save.mock.calls.map(([input]) => input)

const openAsLearner = (slug: string) => renderCourses({ account: {}, data: LEARNER_PAGE, path: `${COURSE_PATH}/${slug}` })

beforeEach(() => {
  vi.spyOn(saveLessonProgressMutation, "mutationFn").mockImplementation(save)
})

describe("playing a lesson", () => {
  it("plays a free lesson for a visitor without saving progress", async () => {
    await renderCourses({ path: `${COURSE_PATH}/boundaries` })

    await expect(screen.findByTestId("video-player")).resolves.toHaveAttribute("data-start", "0")
    expect(player().playback).toStrictEqual(PLAYBACK)
    expect(screen.getByRole("heading", { level: 1, name: "Boundaries" })).toBeVisible()
    expect(screen.getByRole("heading", { level: 1 }).nextElementSibling).toHaveTextContent(`${meta.access.preview} 2:05`)
    expect(screen.queryByRole("button", { name: messages.lesson.markComplete })).toBeNull()

    player().onProgress?.(30)
    player().onPause?.(31)
    player().onEnded?.()

    expect(save).not.toHaveBeenCalled()

    const neighbours = within(screen.getByRole("navigation", { name: messages.lesson.neighbours }))

    expect(neighbours.getByRole("link", { name: /Sessions/u })).toHaveAttribute("href", "/courses/the-walkthrough/sessions")
    expect(neighbours.queryByText(messages.lesson.previous)).toBeNull()
  })

  it("resumes a learner, saves the position at most every fifteen seconds and completes on the end", async () => {
    const { queryClient } = await openAsLearner("sessions")
    const invalidate = vi.spyOn(queryClient, "invalidateQueries")

    await expect(screen.findByTestId("video-player")).resolves.toHaveAttribute("data-start", "42.5")

    player().onProgress?.(50.4)
    player().onProgress?.(55)
    await waitFor(() => {
      expect(invalidate.mock.calls).toStrictEqual([[{ queryKey: COURSE.QUERY_KEYS.CURRENT }]])
    })

    expect(saved()).toStrictEqual([{ completed: false, lessonId: "lesson-sessions", positionMs: 50_400 }])

    player().onEnded?.()
    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.DETAIL })
    })

    expect(invalidate).toHaveBeenCalledWith({ queryKey: LESSON.QUERY_KEYS.DETAIL })
    expect(saved()).toContainEqual({ completed: true, lessonId: "lesson-sessions", positionMs: 0 })
  })

  it("says the lesson is completed once the course's data says so", async () => {
    const { queryClient } = await openAsLearner("sessions")
    const { queryKey } = lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug: "sessions", locale: I18N.SUPPORTED_LOCALE.EN_US })
    const page = lessonPageOf({ slug: "sessions", source: LEARNER_PAGE })

    expect(screen.getByRole("button", { name: messages.lesson.markComplete })).toBeVisible()

    act(() => {
      queryClient.setQueryData(queryKey, { ...page, lesson: { ...page.lesson, completed: true } })
    })

    await expect(screen.findByText(messages.lesson.completed, { selector: "p" })).resolves.toBeVisible()
    expect(screen.queryByRole("button", { name: messages.lesson.markComplete })).toBeNull()
  })

  it("saves the position at once when a learner pauses, between the saves made while the lesson plays", async () => {
    await openAsLearner("sessions")
    await screen.findByTestId("video-player")

    player().onProgress?.(43)
    player().onPause?.(44.2)
    player().onProgress?.(45)
    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(2)
    })

    expect(saved()).toStrictEqual([
      { completed: false, lessonId: "lesson-sessions", positionMs: 43_000 },
      { completed: false, lessonId: "lesson-sessions", positionMs: 44_200 },
    ])
  })

  it("opens the next lesson in a player of its own, at that lesson's position and with its own interval between saves", async () => {
    const { user } = await openAsLearner("boundaries")
    const first = await screen.findByTestId("video-player")
    player().onProgress?.(30)

    await user.click(screen.getByRole("link", { name: `${messages.lesson.upNext} Sessions` }))

    await expect(screen.findByRole("heading", { level: 1, name: "Sessions" })).resolves.toBeVisible()
    expect(screen.getByTestId("video-player")).not.toBe(first)
    expect(screen.getByTestId("video-player")).toHaveAttribute("data-start", "42.5")

    player().onProgress?.(43)
    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(2)
    })

    expect(saved()).toStrictEqual([
      { completed: false, lessonId: "lesson-boundaries", positionMs: 30_000 },
      { completed: false, lessonId: "lesson-sessions", positionMs: 43_000 },
    ])
  })

  it("marks a lesson complete from the button", async () => {
    const { user } = await openAsLearner("sessions")

    await user.click(screen.getByRole("button", { name: messages.lesson.markComplete }))

    await waitFor(() => {
      expect(saved()).toStrictEqual([{ completed: true, lessonId: "lesson-sessions", positionMs: 0 }])
    })
  })

  it("says a lesson is already completed", async () => {
    await openAsLearner("boundaries")

    expect(screen.getByText(messages.lesson.completed, { selector: "p" })).toBeVisible()
    expect(screen.queryByRole("button", { name: messages.lesson.markComplete })).toBeNull()
  })

  it("holds the player's place while the signed stream loads", async () => {
    const { playback, ...page } = lessonPageOf({ slug: "boundaries", source: GUEST_PAGE })
    const lessonInput = { courseSlug: COURSE_SLUG, lessonSlug: "boundaries" }
    await renderPage({
      path: `${COURSE_PATH}/boundaries`,

      seed: (queryClient) => {
        const { queryKey } = lessonPlaybackQuery(lessonInput)
        queryClient.setQueryData(lessonQuery({ ...lessonInput, locale: I18N.SUPPORTED_LOCALE.EN_US }).queryKey, page)
        void attemptAsync(() => queryClient.query({ queryFn: () => Promise.withResolvers<never>().promise, queryKey }))
      },
    })

    expect(playback).toStrictEqual(PLAYBACK)
    expect(screen.queryByTestId("video-player")).toBeNull()
    expect(document.querySelector(".aspect-video[data-slot='skeleton']")).toBeVisible()
  })
})
