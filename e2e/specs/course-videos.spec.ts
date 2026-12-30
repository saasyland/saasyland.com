import type { Locator, Page, Request as PlaywrightRequest } from "@playwright/test"
import { writeFile } from "node:fs/promises"

import { HTTP } from "~/src/modules/_core/constants/http"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"

import { TEST_CUSTOMER } from "~/e2e/data/accounts"
import { TEST_VIDEO } from "~/e2e/data/videos"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { signInAsAdmin } from "~/e2e/fixtures/auth"
import { boxOf } from "~/e2e/fixtures/box"
import { cardTitled } from "~/e2e/fixtures/cards"
import { CHROMIUM_TAG } from "~/e2e/fixtures/chromium"
import { expect, test } from "~/e2e/fixtures/course"
import { addChapter, addLesson, createCourse } from "~/e2e/fixtures/course-admin"
import { chooseRowAction } from "~/e2e/fixtures/data-grid"
import { SERVER_FUNCTION_PATH } from "~/e2e/fixtures/server-functions"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

test.describe.configure({ mode: "default" })

const SIGNED_PATH = /^\/media\/[\da-z]+\.[\da-f]{64}\//u
const FORGED_SIGNATURE = "0".repeat(64)
const RECORDING = { name: "first-look.mp4", text: "a small recording for the encoder double" } as const
const PARTS_IN_RECORDING = 3
const FIRST_PART = 1
const LAST_PART = PARTS_IN_RECORDING
const LAST_PART_BYTES = 1
const STORED_PARTS = Array.from({ length: LAST_PART - FIRST_PART }, (_, index) => index + FIRST_PART)
const PART_NUMBER_FIELD = new RegExp(`name="${VIDEO_UPLOAD.PART.FIELDS.PART_NUMBER}"\\r\\n\\r\\n(?<part>\\d+)\\r\\n`, "u")
const MULTIPART_HEAD_BYTES = 1024

const isServerFunction = (url: URL): boolean => url.pathname.startsWith(SERVER_FUNCTION_PATH)

const partNumberOf = (request: PlaywrightRequest): number =>
  Number(
    PART_NUMBER_FIELD.exec(request.postDataBuffer()?.subarray(0, MULTIPART_HEAD_BYTES).toString("latin1") ?? "")?.groups?.["part"] ?? 0,
  )

const createCourseWithLesson = async ({
  appPage,
  lessonType,
  page,
  slug,
}: {
  readonly appPage: BasePage
  readonly lessonType: string
  readonly page: Page
  readonly slug: string
}): Promise<void> => {
  await createCourse({ appPage, course: { slug, title: "Recorded in the browser" }, page })
  await addChapter({ page, title: "Getting started" })
  const dialog = await addLesson({
    chapter: "Getting started",
    draftLesson: { slug: "first-look", title: "A first look", type: lessonType },
    page,
  })
  await expect(dialog).toBeHidden()
}

const editLesson = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await chooseRowAction({ item: "Edit", menu: "Actions for A first look", row: page.getByRole("row", { name: "A first look" }) })
  await appPage.waitForAppReady()
}

const recordParts = async ({ isCutOff, page }: { readonly isCutOff: boolean; readonly page: Page }): Promise<readonly number[]> => {
  const sent: number[] = []
  await page.route(isServerFunction, async (route) => {
    const part = partNumberOf(route.request())
    if (part > 0) {
      sent.push(part)
    }

    if (isCutOff && part === LAST_PART) {
      await route.abort("connectionreset")

      return
    }

    await route.continue()
  })

  return sent
}

const DRAG_COPY = 1

const recordingFile = async (): Promise<string> => {
  const recording = test.info().outputPath(RECORDING.name)
  await writeFile(recording, RECORDING.text)

  return recording
}

const dropRecording = async (zone: Locator): Promise<void> => {
  await zone.scrollIntoViewIfNeeded()
  const { height, width, x, y } = await boxOf(zone)
  const centre = { x: x + width / 2, y: y + height / 2 }
  const devtools = await zone.page().context().newCDPSession(zone.page())
  const data = { dragOperationsMask: DRAG_COPY, files: [await recordingFile()], items: [] }
  await devtools.send("Input.dispatchDragEvent", { ...centre, data, type: "dragEnter" })
  await devtools.send("Input.dispatchDragEvent", { ...centre, data, type: "dragOver" })
  await expect(zone.getByText("Release to upload")).toBeVisible()
  await devtools.send("Input.dispatchDragEvent", { ...centre, data, type: "drop" })
  await devtools.detach()
}

test.describe("lesson videos", () => {
  test(
    "a recording that an administrator drops on a lesson uploads and waits for the encoder",
    { tag: CHROMIUM_TAG },
    async ({ appPage, courseSlug, page }) => {
      await signInAsAdmin(page)
      await createCourseWithLesson({ appPage, lessonType: "Video lesson", page, slug: courseSlug })
      await editLesson({ appPage, page })
      const card = cardTitled({ page, title: "Video" })
      await dropRecording(card.locator("[data-slot=video-drop-zone]"))
      await expect(card.getByText("Waiting for the encoder")).toBeVisible()
    },
  )

  test("an administrator chooses a recording for a lesson, the encoder publishes it, the lesson plays it through a signed path and the video can be deleted", async ({
    appPage,
    browser,
    courseSlug,
    page,
  }) => {
    await signInAsAdmin(page)
    await createCourseWithLesson({ appPage, lessonType: "Video lesson", page, slug: courseSlug })
    await expect(page.getByText("No video yet")).toBeVisible()

    await editLesson({ appPage, page })
    const card = cardTitled({ page, title: "Video" })

    await test.step("choose the recording, which then waits for the encoder", async () => {
      await card.locator("[data-slot=video-drop-zone] input[type=file]").setInputFiles(await recordingFile())
      await expect(card.getByText("Waiting for the encoder")).toBeVisible()
      await expect(card.getByText("bun run video:encode:test")).toBeVisible()
      await expect(card.getByRole("switch", { name: "This lesson has no video" })).toBeDisabled()
    })

    await test.step("the encoder publishes the recording, which plays only through its signed path", async () => {
      const playlist = page.waitForResponse(
        (response) => SIGNED_PATH.test(new URL(response.url()).pathname) && response.url().endsWith("/master.m3u8"),
      )
      const encoded = await page.request.get("/__test/videos/encode")
      expect(encoded.status()).toBe(HTTP.STATUS.OK)
      const videos = e2eZodSchemas.encodedVideos.parse(await encoded.json())
      expect(videos.encoded).not.toStrictEqual([])

      await expect(card.getByText("Plays for everyone who may open the lesson")).toBeVisible()
      await expect(card.getByRole("paragraph").filter({ hasText: /^first-look$/u })).toBeVisible()
      const response = await playlist
      expect(response.status()).toBe(HTTP.STATUS.OK)
      expect(response.headers()["content-type"]).toBe("application/vnd.apple.mpegurl")
      expect(await response.text()).toContain("#EXT-X-MEDIA:TYPE=AUDIO")
      const segment = await page.request.get(response.url().replace("master.m3u8", "180p/seg-00000.m4s"))
      expect(segment.status()).toBe(HTTP.STATUS.OK)
      expect(segment.headers()["cache-control"]).toBe("private, max-age=86400, immutable")
      const forged = await page.request.get(response.url().replace(/\.[\da-f]{64}\//u, `.${FORGED_SIGNATURE}/`))
      expect(forged.status()).toBe(HTTP.STATUS.FORBIDDEN)
    })

    await using visitor = await browser.newPage()

    await test.step("a visitor watches the lesson", async () => {
      const visitorPlaylist = visitor.waitForResponse((entry) => entry.url().endsWith("/master.m3u8"))
      await visitor.goto(`/courses/${courseSlug}/first-look`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      const visitorResponse = await visitorPlaylist
      expect(visitorResponse.status()).toBe(HTTP.STATUS.OK)
    })

    await test.step("delete the video, and the visitor reads that the recording is on its way", async () => {
      await card.getByRole("button", { name: "Delete video" }).click()
      await page.getByRole("alertdialog", { name: "Delete this video?" }).getByRole("button", { name: "Delete video" }).click()
      await expect(page.getByText("Video deleted")).toBeVisible()
      await expect(card.locator("[data-slot=video-drop-zone]")).toBeVisible()
      await visitor.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(visitor.getByText("The recording for this lesson is on its way.")).toBeVisible()
    })
  })

  test("an administrator puts a video from the library on a lesson and visitors watch it", async ({
    appPage,
    browser,
    courseSlug,
    page,
  }) => {
    await signInAsAdmin(page)
    await createCourseWithLesson({ appPage, lessonType: "Video lesson", page, slug: courseSlug })
    await editLesson({ appPage, page })

    await page.getByRole("button", { name: "Use an existing video" }).click()
    const picker = page.getByRole("dialog", { name: "Use an existing video" })
    await picker.getByRole("searchbox", { name: "Search videos" }).fill(TEST_VIDEO.title)
    await picker.getByRole("button", { name: `Use ${TEST_VIDEO.title}` }).click()
    await expect(page.getByText("Video added to the lesson")).toBeVisible()
    await expect(page.getByRole("button", { name: "Remove from this lesson" })).toBeVisible()

    await using visitor = await browser.newPage()
    const playlist = visitor.waitForResponse((response) => response.url().endsWith(`/${TEST_VIDEO.id}/master.m3u8`))
    await visitor.goto(`/courses/${courseSlug}/first-look`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const playlistResponse = await playlist
    expect(playlistResponse.status()).toBe(HTTP.STATUS.OK)
  })

  test("an administrator makes a text lesson that visitors read without a player or a recording notice", async ({
    appPage,
    browser,
    courseSlug,
    page,
  }) => {
    await signInAsAdmin(page)
    await createCourseWithLesson({ appPage, lessonType: "Text lesson, no video", page, slug: courseSlug })
    await expect(page.getByText("Text lesson", { exact: true })).toBeVisible()

    await using visitor = await browser.newPage()
    await visitor.goto(`/courses/${courseSlug}/first-look`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(visitor.getByRole("heading", { level: 1, name: "A first look" })).toBeVisible()
    await expect(visitor.getByRole("article").getByText("Text lesson", { exact: true })).toBeVisible()
    await expect(visitor.getByText("The recording for this lesson is on its way.")).toHaveCount(0)
    await expect(visitor.getByText("Coming soon")).toHaveCount(0)
    await expect(visitor.locator("video")).toHaveCount(0)
    await visitor.goto(`/courses/${courseSlug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(visitor.getByText("Recording now")).toHaveCount(0)
  })

  test("a customer cannot open the course admin or stream a video without a signed path", async ({ authPage, page }) => {
    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL(/\/app\/?$/u)
    await page.goto(ROUTES.ADMIN.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(/\/app\/?$/u)

    const unsigned = await page.request.get(`/media/zz.${FORGED_SIGNATURE}/${TEST_VIDEO.id}/master.m3u8`)
    expect(unsigned.status()).toBe(HTTP.STATUS.FORBIDDEN)
  })
})

test.describe("an interrupted upload", () => {
  test("an upload cut off midway continues from the parts already stored when the same file is chosen again", async ({
    appPage,
    courseSlug,
    page,
  }) => {
    const recording = test.info().outputPath("long-take.mp4")
    await writeFile(recording, Buffer.alloc(VIDEO_UPLOAD.PART.BYTES * STORED_PARTS.length + LAST_PART_BYTES))
    await signInAsAdmin(page)
    await createCourseWithLesson({ appPage, lessonType: "Video lesson", page, slug: courseSlug })
    await editLesson({ appPage, page })

    const card = cardTitled({ page, title: "Video" })
    await test.step("the last part fails until the upload stops", async () => {
      const cutOffParts = await recordParts({ isCutOff: true, page })
      await card.locator("[data-slot=video-drop-zone] input[type=file]").setInputFiles(recording)
      await expect(card.getByRole("alert")).toContainText("The upload stopped")
      expect(cutOffParts.toSorted((left, right) => left - right)).toStrictEqual([
        ...STORED_PARTS,
        ...Array.from({ length: VIDEO_UPLOAD.PART.ATTEMPTS }, () => LAST_PART),
      ])
    })

    const remainingParts = await test.step("choose the same file again after a reload", async () => {
      await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await page.unroute(isServerFunction)
      await appPage.waitForAppReady()
      await expect(
        card.getByText("The upload of long-take.mp4 stopped before it finished. Choose the same file to continue it."),
      ).toBeVisible()
      const parts = await recordParts({ isCutOff: false, page })
      const chooser = page.waitForEvent("filechooser")
      await card.getByRole("button", { name: "Choose the file again" }).click()
      const fileChooser = await chooser
      await fileChooser.setFiles(recording)

      return parts
    })

    await expect(card.getByText("Waiting for the encoder")).toBeVisible()
    expect(remainingParts).toStrictEqual([LAST_PART])
  })
})
