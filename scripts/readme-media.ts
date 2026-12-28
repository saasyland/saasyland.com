import { type Browser, type CDPSession, type Locator, type Page, chromium } from "@playwright/test"
import { mkdirSync, mkdtempDisposableSync, readdirSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, parse } from "node:path"
import process from "node:process"
import { parseArgs } from "node:util"
import sharp from "sharp"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { README } from "~/src/modules/_core/constants/readme"
import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { THEME } from "~/src/modules/_core/constants/theme"
import { TIME } from "~/src/modules/_core/constants/time"
import type { Readme } from "~/src/modules/_core/types/readme"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { attemptAsync } from "~/src/lib/errors/result"
import { runCommand, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"
import { gitHubStarCount, seedDemoData, wholeGridCookies } from "~/src/lib/readme/readme-staging"
import { between, cursorOverlay, easeInOutSine, halfOf, travelSeconds } from "~/src/lib/readme/readme-tour"
import { foldInSequence } from "~/src/lib/readme/sequence"

import { TEST_PASSWORD, TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { DEMO_ADMIN, DEMO_LEARNER } from "~/e2e/data/demo"
import { DEMO_LEARNER_ORDER_ID } from "~/e2e/data/license.demo"
import { totpCode } from "~/e2e/fixtures/totp"
import blogMessages from "~/messages/en-US/pages.admin.blog.json" with { type: "json" }
import ordersMessages from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }
import { scriptsZodSchemas } from "~/scripts/scripts.zod"
import { APP_GITHUB_STARGAZERS_URL, APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const WORK_PREFIX = `${APP_SLUG}-readme-media-`
const WARM_UP = { RENDERED_FRAMES: 2, STEP_PX: 700 } as const
const FRAME_NAME_DIGITS = 5
const SIZE_DECIMALS = 2
const PAGE_SCROLLER = "[data-page-scroller]"
const SIDEBAR_LINK = '[data-sidebar="menu-button"]'
const SIGN_IN_FORM = { EMAIL: "#sign-in-email", PASSWORD: "#sign-in-password", SUBMIT: "sign-in-form-submit-button" } as const
const TWO_FACTOR_FORM = { CODE: "#two-factor-code", SUBMIT: "two-factor-form-submit-button" } as const

const TOUR_ENCODING = ["-loop", "0", "-lossy", "-m", "4", "-kmin", "6", "-kmax", "10"] as const

const TOUR_STOPS = [
  { hold: 2, offset: 560, section: ELEMENT_IDS.MARKETING_SECTION.FLOOR },
  { hold: 0.8, offset: README.TOUR.SECTION_OFFSET_PX, section: ELEMENT_IDS.MARKETING_SECTION.MANIFESTO },
  { hold: 1.4, offset: README.TOUR.SECTION_OFFSET_PX, section: ELEMENT_IDS.MARKETING_SECTION.CLI },
  { hold: 0.8, offset: README.TOUR.SECTION_OFFSET_PX, section: ELEMENT_IDS.MARKETING_SECTION.FOUNDATION },
  { hold: 1.2, offset: README.TOUR.SECTION_OFFSET_PX, section: ELEMENT_IDS.MARKETING_SECTION.FEATURES },
  { hold: 1.2, offset: README.TOUR.SECTION_OFFSET_PX, section: ELEMENT_IDS.MARKETING_SECTION.QUALITY },
  { hold: 1.2, offset: README.TOUR.SECTION_OFFSET_PX, section: ELEMENT_IDS.MARKETING_SECTION.TOOLKIT },
  { hold: 2, offset: README.TOUR.SECTION_OFFSET_PX, section: ELEMENT_IDS.MARKETING_SECTION.PRICING },
  { hold: 1, offset: README.TOUR.SECTION_OFFSET_PX, section: ELEMENT_IDS.MARKETING_SECTION.GATE },
] as const

const FULL_PAGE = { QUALITY: 55, VIEWPORT: { height: 900, width: 1440 } } as const

const PAGE_SHOT = { EFFORT: 6, QUALITY: 82, SCALE: 2, VIEWPORT: { height: 800, width: 1280 }, WIDTH: 1600 } as const

const USAGE = "Usage: bun run readme:media [--base-url <url of a running test build>]"

const STAR_COUNT_VARIABLE = "VITE_GITHUB_TEST_STAR_COUNT"

const SHOWN_STAR_COUNT = `a[href="${APP_GITHUB_STARGAZERS_URL}"]`

interface Segment {
  readonly end: number
  readonly from: number
  readonly start: number
  readonly to: number
}

const BLOG_DRAFT = {
  BODY: "Until now, a refund meant leaving the admin for Polar's dashboard. Now the order's own page sends it, and the licence follows.",
  DESCRIPTION: "Refund all or part of an order in Polar without leaving the admin, and watch the licence follow.",
  EXCERPT: "An order's page now carries a Refund button. Here is what it sends to Polar and what changes afterwards.",
  SLUG: "refunds-from-the-admin",
  TITLE: "Refunds from the admin",
} as const

interface TourPlan {
  readonly duration: number
  readonly last: number
  readonly segments: readonly Segment[]
}

interface Reel {
  readonly clicked: number
  readonly clock: number
  readonly frame: number
  readonly pointer: Readme["point"]
  readonly top: number
}

interface Studio {
  readonly baseUrl: string
  readonly browser: Browser
}

interface Camera {
  readonly frames: string
  readonly page: Page
  readonly session: CDPSession
}

const inSidebar =
  (path: string): ((page: Page) => Locator) =>
  (page) =>
    page.locator(`${SIDEBAR_LINK}[href="${path}"]`)

const onPage =
  (path: string): ((page: Page) => Locator) =>
  (page) =>
    page.locator(`${PAGE_SCROLLER} [href="${path}"]`)

const firstOnPage =
  (parent: string): ((page: Page) => Locator) =>
  (page) =>
    page.locator(`${PAGE_SCROLLER} [href^="${parent}/"]`).first()

const LEARNER_SIGN_IN: Readme["signIn"] = {
  email: DEMO_LEARNER.email,
  from: ROUTES.AUTH.SIGN_IN,
  password: TEST_PASSWORD,
  to: ROUTES.APP.INDEX,
}

const ADMIN_SIGN_IN: Readme["signIn"] = {
  email: DEMO_ADMIN.email,
  from: ROUTES.AUTH.SIGN_IN,
  password: TEST_PASSWORD,
  secondStep: { at: ROUTES.AUTH.TWO_FACTOR, code: () => totpCode({ secret: TEST_TWO_FACTOR_SECRET }) },
  to: ROUTES.ADMIN.INDEX,
}

const openRefund = async (page: Page): Promise<void> => {
  const { refund } = ordersMessages.detail

  await page.getByRole("button", { exact: true, name: refund.open }).click()
  await page.getByRole("dialog", { name: refund.title }).waitFor()
}

const writeDraft = async (page: Page): Promise<void> => {
  const { fields } = blogMessages.editor

  await page.getByRole("textbox", { exact: true, name: fields.title }).fill(BLOG_DRAFT.TITLE)
  await page.getByRole("textbox", { exact: true, name: fields.description }).fill(BLOG_DRAFT.DESCRIPTION)
  await page.getByRole("textbox", { exact: true, name: fields.excerpt }).fill(BLOG_DRAFT.EXCERPT)

  const body = page.getByRole("group", { name: fields.body }).getByRole("textbox")

  await body.click()
  await body.pressSequentially(BLOG_DRAFT.BODY)
  await body.blur()
}

const SHOT_SESSIONS: readonly Readme["shotSession"][] = [
  {
    shots: [
      { file: README.MEDIA.FEATURES_PAGE, path: ROUTES.FEATURES },
      { file: README.MEDIA.DOCS_PAGE, path: ROUTES.DOCS.GETTING_STARTED },
      { file: README.MEDIA.BLOG, path: ROUTES.BLOG.INDEX },
    ],
  },
  {
    shots: [
      { file: README.MEDIA.WORKSPACE_OVERVIEW, path: ROUTES.APP.INDEX },
      { file: README.MEDIA.WORKSPACE_LICENSE, path: ROUTES.APP.LICENSE },
      { file: README.MEDIA.WORKSPACE_BILLING, path: ROUTES.APP.BILLING },
      { file: README.MEDIA.WORKSPACE_SETTINGS, path: ROUTES.APP.SETTINGS.INDEX },
    ],
    signIn: LEARNER_SIGN_IN,
  },
  {
    shots: [
      { file: README.MEDIA.ADMIN_DASHBOARD, path: ROUTES.ADMIN.INDEX },
      { file: README.MEDIA.ADMIN_DASHBOARD_CHARTS, height: 1010, path: ROUTES.ADMIN.INDEX, top: 356 },
      { file: README.MEDIA.ADMIN_USERS, path: ROUTES.ADMIN.USERS.INDEX },
      { file: README.MEDIA.ADMIN_ORDER_REFUND, path: `${ROUTES.ADMIN.ORDERS.INDEX}/${DEMO_LEARNER_ORDER_ID}`, ready: openRefund },
      { file: README.MEDIA.ADMIN_COURSES, path: ROUTES.ADMIN.COURSES.INDEX },
      { file: README.MEDIA.ADMIN_BLOG_EDITOR, path: `${ROUTES.ADMIN.BLOG.INDEX}/${BLOG_DRAFT.SLUG}`, ready: writeDraft },
    ],
    signIn: ADMIN_SIGN_IN,
  },
]

const WORKSPACE_TOURS: readonly Readme["workspaceTour"][] = [
  {
    file: README.MEDIA.WORKSPACE_TOUR,
    signIn: LEARNER_SIGN_IN,
    stops: [
      {
        views: [
          { hold: 2, top: 0 },
          { hold: 2, top: 330 },
        ],
      },
      {
        open: inSidebar(ROUTES.APP.LICENSE),
        views: [
          { hold: 2, top: 0 },
          { hold: 2, top: 260 },
        ],
      },
      { open: inSidebar(ROUTES.APP.SETTINGS.INDEX), views: [{ hold: 1.4, top: 0 }] },
      {
        open: onPage(`${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.SECURITY}`),
        views: [
          { hold: 1.4, top: 0 },
          { hold: 2, top: 440 },
        ],
      },
    ],
  },
  {
    file: README.MEDIA.ADMIN_CONSOLE_TOUR,
    signIn: ADMIN_SIGN_IN,
    stops: [
      {
        views: [
          { hold: 2, top: 0 },
          { hold: 1.4, top: 640 },
          { hold: 2, top: 1150 },
        ],
      },
      { open: inSidebar(ROUTES.ADMIN.ORDERS.INDEX), views: [{ hold: 2, top: 0 }] },
      { open: firstOnPage(ROUTES.ADMIN.ORDERS.INDEX), views: [{ hold: 2.4, top: 0 }] },
      { open: inSidebar(ROUTES.ADMIN.USERS.INDEX), views: [{ hold: 2, top: 0 }] },
      { open: inSidebar(ROUTES.ADMIN.COURSES.INDEX), views: [{ hold: 2, top: 0 }] },
    ],
  },
]

const range = (count: number): number[] => Array.from({ length: count }, (_, index) => index)

const scrollTo = async ({ page, top }: { readonly page: Page; readonly top: number }): Promise<void> => {
  await page.evaluate(
    ([selector, scrollTop]) => {
      const scroller = document.querySelector(selector) ?? document.documentElement
      scroller.scrollTo({ behavior: "instant", top: scrollTop })
    },
    [PAGE_SCROLLER, top] as const,
  )
}

const maxScroll = (page: Page): Promise<number> =>
  page.evaluate((selector) => {
    const scroller = document.querySelector(selector) ?? document.documentElement

    return scroller.scrollHeight - scroller.clientHeight
  }, PAGE_SCROLLER)

const renderedFrames = async ({ count, page }: { readonly count: number; readonly page: Page }): Promise<void> => {
  await page.evaluate(async (frames) => {
    const { promise, resolve } = Promise.withResolvers<void>()
    const tick = (remaining: number): void => {
      if (remaining === 0) {
        resolve()
      } else {
        requestAnimationFrame(() => {
          tick(remaining - 1)
        })
      }
    }

    tick(frames)
    await promise
  }, count)
}

const frameAt = async ({ deadline, page }: { readonly deadline: number; readonly page: Page }): Promise<void> => {
  await page.evaluate(async (at) => {
    const { promise, resolve } = Promise.withResolvers<void>()
    const tick = (now: number): void => {
      if (now >= at) {
        resolve()
      } else {
        requestAnimationFrame(tick)
      }
    }

    requestAnimationFrame(tick)
    await promise
  }, deadline)
}

const pageClock = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const { promise, resolve } = Promise.withResolvers<number>()
    requestAnimationFrame(resolve)

    return promise
  })

const finishedAnimations = async (page: Page): Promise<void> => {
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.playState === "running" &&
            animation.timeline === document.timeline &&
            Number.isFinite(animation.effect?.getComputedTiming().endTime),
        )
        .map((animation) => animation.finished),
    ),
  )
}

const settle = async (page: Page): Promise<void> => {
  await page.evaluate(() => document.fonts.ready.then(() => document.fonts.status))
  const height = await maxScroll(page)
  const tops = range(Math.ceil(height / WARM_UP.STEP_PX) + 1).map((index) => index * WARM_UP.STEP_PX)

  await Array.fromAsync(tops, async (top) => {
    await scrollTo({ page, top })
    await renderedFrames({ count: WARM_UP.RENDERED_FRAMES, page })
  })
  await scrollTo({ page, top: 0 })
  await page.waitForLoadState("networkidle")
  await finishedAnimations(page)
}

const framePath = ({ frame, frames }: { readonly frame: number; readonly frames: string }): string =>
  join(frames, `${String(frame).padStart(FRAME_NAME_DIGITS, "0")}.png`)

const saveFrame = async ({
  overlay,
  path,
  shot,
}: {
  readonly overlay: readonly Buffer[]
  readonly path: string
  readonly shot: Buffer
}): Promise<void> => {
  await sharp(shot)
    .resize({ kernel: "lanczos3", width: README.TOUR.WIDTH })
    .composite(overlay.map((input) => ({ input })))
    .png()
    .toFile(path)
}

const tourPlan = async (page: Page): Promise<TourPlan> => {
  const { bottom, tops } = await page.evaluate(
    (sections) => ({
      bottom: document.documentElement.scrollHeight - window.innerHeight,
      tops: Object.fromEntries(
        sections.flatMap((section) => {
          const element = document.querySelector(`#${section}`)

          if (element) {
            return [[section, element.getBoundingClientRect().top + window.scrollY]]
          }

          return []
        }),
      ),
    }),
    TOUR_STOPS.map(({ section }) => section),
  )
  const segments: Segment[] = [{ end: README.TOUR.HERO_HOLD_SECONDS, from: 0, start: 0, to: 0 }]
  let clock = README.TOUR.HERO_HOLD_SECONDS
  let at = 0

  for (const { hold, offset, section } of TOUR_STOPS.filter((stop) => stop.section in tops)) {
    const target = Math.min(Math.round((tops[section] ?? 0) + offset), bottom)
    const travel = travelSeconds(Math.abs(target - at))

    segments.push(
      { end: clock + travel, from: at, start: clock, to: target },
      { end: clock + travel + hold, from: target, start: clock + travel, to: target },
    )
    clock += travel + hold
    at = target
  }

  return { duration: clock, last: at, segments }
}

const scrollAt = ({ time, tourPlan: { last, segments } }: { readonly time: number; readonly tourPlan: TourPlan }): number => {
  const segment = segments.find(({ end, start }) => time >= start && time < end)

  if (segment) {
    const progress = Math.min(1, Math.max(0, (time - segment.start) / (segment.end - segment.start)))

    return between({ from: segment.from, progress: easeInOutSine(progress), to: segment.to })
  }

  return last
}

const slowDown = async (page: Page): Promise<void> => {
  const session = await page.context().newCDPSession(page)

  await session.send("Animation.enable")
  await session.send("Animation.setPlaybackRate", { playbackRate: 1 / README.TOUR.SLOW_MOTION })
  await page.evaluate((slowMotion) => {
    const slow = (video: HTMLVideoElement): void => {
      video.playbackRate = 1 / slowMotion
    }

    for (const animation of document.getAnimations()) {
      animation.cancel()
      animation.play()
    }

    for (const video of document.querySelectorAll("video")) {
      video.currentTime = 0
      slow(video)
      video.addEventListener("play", () => {
        slow(video)
      })
    }
  }, README.TOUR.SLOW_MOTION)
}

const recordTour = async ({
  baseUrl,
  browser,
  frames,
}: {
  readonly baseUrl: string
  readonly browser: Browser
  readonly frames: string
}): Promise<void> => {
  const page = await browser.newPage({ colorScheme: THEME.NAME.DARK, viewport: README.TOUR.VIEWPORT })

  await page.goto(new URL(ROUTES.HOME, baseUrl).href)
  await settle(page)
  const plan = await tourPlan(page)
  await slowDown(page)
  const started = await pageClock(page)

  await Array.fromAsync(range(Math.round(plan.duration * README.TOUR.FPS)), async (frame) => {
    const time = frame / README.TOUR.FPS
    await scrollTo({ page, top: scrollAt({ time, tourPlan: plan }) })
    await frameAt({ deadline: started + time * TIME.MILLISECONDS_PER_SECOND, page })
    await saveFrame({ overlay: [], path: framePath({ frame, frames }), shot: await page.screenshot() })
  })
  await page.close()
}

const film = async ({
  camera: { frames, page, session },
  reel,
  shot: { pressed, seconds, to },
}: {
  readonly camera: Camera
  readonly reel: Reel
  readonly shot: {
    readonly pressed: boolean
    readonly seconds: number
    readonly to: Pick<Reel, "pointer" | "top">
  }
}): Promise<Reel> => {
  const count = Math.round(seconds * README.TOUR.FPS)

  await session.send("Animation.setPlaybackRate", { playbackRate: 1 / README.TOUR.SLOW_MOTION })
  const started = await pageClock(page)

  await Array.fromAsync(range(count), async (index) => {
    const progress = easeInOutSine((index + 1) / count)
    const pointer = {
      x: between({ from: reel.pointer.x, progress, to: to.pointer.x }),
      y: between({ from: reel.pointer.y, progress, to: to.pointer.y }),
    }
    const time = index / README.TOUR.FPS
    await page.mouse.move(pointer.x, pointer.y)
    await scrollTo({ page, top: between({ from: reel.top, progress, to: to.top }) })
    await frameAt({ deadline: started + time * TIME.MILLISECONDS_PER_SECOND, page })
    const ripple = (reel.clock + time - reel.clicked) / README.CURSOR.RIPPLE.SECONDS
    await saveFrame({
      overlay: [cursorOverlay({ pointer, pressed, ripple })],
      path: framePath({ frame: reel.frame + index, frames }),
      shot: await page.screenshot(),
    })
  })
  await session.send("Animation.setPlaybackRate", { playbackRate: 1 })

  return { ...reel, clock: reel.clock + count / README.TOUR.FPS, frame: reel.frame + count, pointer: to.pointer, top: to.top }
}

const click = async ({
  camera,
  reel,
  target,
}: {
  readonly camera: Camera
  readonly reel: Reel
  readonly target: Locator
}): Promise<Reel> => {
  await target.waitFor()
  const box = await target.boundingBox()

  if (box) {
    const pointer = { x: Math.round(box.x + halfOf(box.width)), y: Math.round(box.y + halfOf(box.height)) }
    const distance = Math.hypot(pointer.x - reel.pointer.x, pointer.y - reel.pointer.y)
    const glided = await film({ camera, reel, shot: { pressed: false, seconds: travelSeconds(distance), to: { pointer, top: reel.top } } })
    const pressed = await film({
      camera,
      reel: glided,
      shot: { pressed: true, seconds: README.CURSOR.PRESS.SECONDS, to: { pointer, top: reel.top } },
    })
    const from = camera.page.url()

    await camera.page.mouse.down()
    await camera.page.mouse.up()
    await camera.page.waitForURL((url) => url.href !== from)
    await settle(camera.page)

    return { ...pressed, clicked: pressed.clock, top: 0 }
  }

  throw new Error(`${target.toString()} has no box to click`)
}

const look = async ({
  camera,
  reel,
  view: { hold, top },
}: {
  readonly camera: Camera
  readonly reel: Reel
  readonly view: Readme["view"]
}): Promise<Reel> => {
  const target = Math.min(top, await maxScroll(camera.page))
  const travel = { pressed: false, seconds: travelSeconds(Math.abs(target - reel.top)), to: { pointer: reel.pointer, top: target } }
  const arrived = target === reel.top ? reel : await film({ camera, reel, shot: travel })

  return film({ camera, reel: arrived, shot: { pressed: false, seconds: hold, to: { pointer: arrived.pointer, top: target } } })
}

const visit = async ({
  camera,
  reel,
  workspaceStop: { open, views },
}: {
  readonly camera: Camera
  readonly reel: Reel
  readonly workspaceStop: Readme["workspaceStop"]
}): Promise<Reel> => {
  const arrived = open ? await click({ camera, reel, target: open(camera.page) }) : reel

  return foldInSequence({ initial: arrived, items: views, step: ({ item, state }) => look({ camera, reel: state, view: item }) })
}

const signInAs = async ({
  baseUrl,
  page,
  signIn: { email, from, password, secondStep, to },
}: {
  readonly baseUrl: string
  readonly page: Page
  readonly signIn: Readme["signIn"]
}): Promise<void> => {
  await page.goto(new URL(from, baseUrl).href, { waitUntil: "networkidle" })
  await page.locator(SIGN_IN_FORM.EMAIL).fill(email)
  await page.locator(SIGN_IN_FORM.PASSWORD).fill(password)
  await page.getByTestId(SIGN_IN_FORM.SUBMIT).click()
  if (secondStep) {
    await page.waitForURL((url) => url.pathname === secondStep.at)
    await page.locator(TWO_FACTOR_FORM.CODE).fill(secondStep.code())
    await page.getByTestId(TWO_FACTOR_FORM.SUBMIT).click()
  }

  await page.waitForURL((url) => url.pathname === to)
  await page.context().addCookies(wholeGridCookies(baseUrl))
  await page.reload()
}

const recordWorkspaceTour = async ({
  frames,
  studio: { baseUrl, browser },
  workspaceTour: { signIn, stops },
}: {
  readonly frames: string
  readonly studio: Studio
  readonly workspaceTour: Readme["workspaceTour"]
}): Promise<void> => {
  const page = await browser.newPage({ colorScheme: THEME.NAME.DARK, viewport: README.TOUR.VIEWPORT })
  const session = await page.context().newCDPSession(page)
  const start: Reel = { clicked: Number.NEGATIVE_INFINITY, clock: 0, frame: 0, pointer: README.CURSOR.REST, top: 0 }

  await signInAs({ baseUrl, page, signIn })
  await settle(page)
  await session.send("Animation.enable")
  await foldInSequence({
    initial: start,
    items: stops,
    step: ({ item, state }) => visit({ camera: { frames, page, session }, reel: state, workspaceStop: item }),
  })
  await page.close()
}

const encodeTour = ({ file, frames }: { readonly file: string; readonly frames: string }): void => {
  const destination = join(README.MEDIA_DIRECTORY, file)
  const files = readdirSync(frames)
    .toSorted(codeUnitOrder)
    .map((frame) => join(frames, frame))
  const delay = String(Math.round(TIME.MILLISECONDS_PER_SECOND / README.TOUR.FPS))

  for (let quality: number = README.TOUR.QUALITY.MAX; quality >= README.TOUR.QUALITY.MIN; quality -= README.TOUR.QUALITY.STEP) {
    const { status } = runCommand({
      args: [...TOUR_ENCODING, "-q", String(quality), "-d", delay, ...files, "-o", destination],
      capture: true,
      command: systemExecutable({ name: PROGRAMS.SYSTEM.IMG2WEBP }),
    })

    if (status !== 0) {
      throw new Error("img2webp failed; it comes with libwebp (brew install webp)")
    }

    if (statSync(destination).size <= README.TOUR.MAX_MEBIBYTES * FILE_SIZE.BYTES_PER_MEBIBYTE) {
      return
    }
  }

  throw new Error(`${destination} stays above ${README.TOUR.MAX_MEBIBYTES} MiB at every quality down to ${README.TOUR.QUALITY.MIN}`)
}

const recordAndEncode = async ({
  file,
  record,
  work,
}: {
  readonly file: string
  readonly record: (frames: string) => Promise<void>
  readonly work: string
}): Promise<void> => {
  const frames = join(work, parse(file).name)

  mkdirSync(frames)
  await record(frames)
  encodeTour({ file, frames })
}

const shootFullPage = async ({ baseUrl, browser }: { readonly baseUrl: string; readonly browser: Browser }): Promise<void> => {
  const page = await browser.newPage({ colorScheme: THEME.NAME.DARK, reducedMotion: "reduce", viewport: FULL_PAGE.VIEWPORT })

  await page.goto(new URL(ROUTES.HOME, baseUrl).href)
  await settle(page)
  await page.screenshot({
    fullPage: true,
    path: join(README.MEDIA_DIRECTORY, README.MEDIA.LANDING_PAGE),
    quality: FULL_PAGE.QUALITY,
    type: "jpeg",
  })
  await page.close()
}

const shootSession = async ({
  shotSession: { shots, signIn },
  studio: { baseUrl, browser },
}: {
  readonly shotSession: Readme["shotSession"]
  readonly studio: Studio
}): Promise<void> => {
  const page = await browser.newPage({
    colorScheme: THEME.NAME.DARK,
    deviceScaleFactor: PAGE_SHOT.SCALE,
    reducedMotion: "reduce",
    viewport: PAGE_SHOT.VIEWPORT,
  })

  if (signIn) {
    await signInAs({ baseUrl, page, signIn })
  }

  await Array.fromAsync(shots, async ({ file, height = PAGE_SHOT.VIEWPORT.height, path, ready, top = 0 }) => {
    await page.setViewportSize({ height, width: PAGE_SHOT.VIEWPORT.width })
    await page.goto(new URL(path, baseUrl).href)
    await settle(page)
    await ready?.(page)
    await scrollTo({ page, top })
    await finishedAnimations(page)
    await sharp(await page.screenshot())
      .resize({ kernel: "lanczos3", width: PAGE_SHOT.WIDTH })
      .webp({ effort: PAGE_SHOT.EFFORT, quality: PAGE_SHOT.QUALITY, smartSubsample: true })
      .toFile(join(README.MEDIA_DIRECTORY, file))
  })
  await page.close()
}

const checkStarCount = async ({ baseUrl, browser }: { readonly baseUrl: string; readonly browser: Browser }): Promise<void> => {
  const stars = await gitHubStarCount()
  const page = await browser.newPage()

  await page.goto(new URL(ROUTES.HOME, baseUrl).href)
  const shown = scriptsZodSchemas.shownStarCount.parse(await page.locator(SHOWN_STAR_COUNT).first().textContent())
  await page.close()

  if (shown === stars) {
    return
  }

  throw new Error(
    `The test build shows ${shown} stars and the repository has ${stars} on GitHub: build it with ${STAR_COUNT_VARIABLE}=${stars} bun run build:test`,
  )
}

const stageTestBuild = async ({ baseUrl, browser }: { readonly baseUrl: string; readonly browser: Browser }): Promise<void> => {
  await checkStarCount({ baseUrl, browser })
  const seeded = await seedDemoData(baseUrl)
  console.log(seeded.join("\n"))
}

const main = async (): Promise<void> => {
  const { values } = parseArgs({ args: scriptArguments(), options: { "base-url": { type: "string" } } })
  const baseUrl = values["base-url"] ?? process.env["PLAYWRIGHT_BASE_URL"] ?? LOCAL_SERVER.ORIGIN
  const started = Date.now()
  using directory = mkdtempDisposableSync(join(tmpdir(), WORK_PREFIX))
  const work = directory.path
  await using browser = await chromium.launch()

  await stageTestBuild({ baseUrl, browser })
  await recordAndEncode({ file: README.MEDIA.LANDING_PAGE_TOUR, record: (frames) => recordTour({ baseUrl, browser, frames }), work })
  await Array.fromAsync(WORKSPACE_TOURS, (tour) =>
    recordAndEncode({
      file: tour.file,
      record: (frames) => recordWorkspaceTour({ frames, studio: { baseUrl, browser }, workspaceTour: tour }),
      work,
    }),
  )
  await shootFullPage({ baseUrl, browser })
  await Array.fromAsync(SHOT_SESSIONS, (shotSession) => shootSession({ shotSession, studio: { baseUrl, browser } }))

  for (const file of Object.values(README.MEDIA).toSorted(codeUnitOrder)) {
    const path = join(README.MEDIA_DIRECTORY, file)
    const { mtimeMs, size } = statSync(path)

    if (mtimeMs < started) {
      throw new Error(`${path} is in README_MEDIA, but this run did not write it`)
    }

    console.log(`${path}: ${(size / FILE_SIZE.BYTES_PER_MEBIBYTE).toFixed(SIZE_DECIMALS)} MiB`)
  }
}

const recorded = await attemptAsync(main)

if (!recorded.ok) {
  console.error(recorded.error.message)
  console.error(USAGE)
  process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
}
