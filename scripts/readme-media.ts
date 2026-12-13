import { type Browser, type CDPSession, type Locator, type Page, chromium } from "@playwright/test"
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, parse } from "node:path"
import process from "node:process"
import { parseArgs } from "node:util"
import sharp from "sharp"
import * as zod from "zod"

import { SETTINGS_TAB } from "~/src/data/auth"
import { LOCAL_SERVER_ORIGIN } from "~/src/data/local-server"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/lib/executables"
import { codeUnitOrder } from "~/src/lib/sort-order"

import { TEST_ACCOUNTS, TEST_PASSWORD, TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { TEST_COURSE_LEARNER } from "~/e2e/data/licenses"
import { TEST_BUYER_ORDERS } from "~/e2e/data/payments"
import { totpCode } from "~/e2e/fixtures/totp"
import { FAILURE_EXIT_CODE, runCommand, scriptArguments } from "~/scripts/run-command"
import { APP_GITHUB_OWNER, APP_GITHUB_REPO, APP_GITHUB_STARGAZERS_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const ASSETS = ".github/assets"
const WORK_PREFIX = "saasyland-readme-media-"
const THEME = "dark"
const WARM_UP = { RENDERED_FRAMES: 2, STEP_PX: 700 } as const
const BYTES_PER_MEBIBYTE = 1_048_576
const MILLISECONDS_PER_SECOND = 1000
const FRAME_NAME_DIGITS = 5
const SIZE_DECIMALS = 2
const HALF = 0.5
const PAGE_SCROLLER = "[data-page-scroller]"
const SIDEBAR_LINK = '[data-sidebar="menu-button"]'
const SIGN_IN_FORM = { EMAIL: "#sign-in-email", PASSWORD: "#sign-in-password", SUBMIT: "sign-in-form-submit-button" } as const
const TWO_FACTOR_FORM = { CODE: "#two-factor-code", SUBMIT: "two-factor-form-submit-button" } as const

const TOUR = {
  FILE: "landing-page-tour.webp",
  FPS: 15,
  HERO_HOLD_SECONDS: 2.5,
  MAX_MEBIBYTES: 5,
  QUALITY: { MAX: 75, MIN: 60, STEP: 5 },
  SECTION_OFFSET_PX: -64,
  SLOW_MOTION: 4,
  TRAVEL_PX_PER_SECOND: 1400,
  TRAVEL_SECONDS: { MAX: 1.4, MIN: 0.6 },
  VIEWPORT: { height: 800, width: 1280 },
  WIDTH: 896,
} as const

const TOUR_HEIGHT = Math.round((TOUR.VIEWPORT.height * TOUR.WIDTH) / TOUR.VIEWPORT.width)

const TOUR_ENCODING = ["-loop", "0", "-lossy", "-m", "4", "-kmin", "6", "-kmax", "10"] as const

const TOUR_STOPS = [
  { hold: 2, offset: 560, section: MARKETING_SECTION_IDS.FLOOR },
  { hold: 0.8, offset: TOUR.SECTION_OFFSET_PX, section: MARKETING_SECTION_IDS.MANIFESTO },
  { hold: 1.4, offset: TOUR.SECTION_OFFSET_PX, section: MARKETING_SECTION_IDS.CLI },
  { hold: 0.8, offset: TOUR.SECTION_OFFSET_PX, section: MARKETING_SECTION_IDS.FOUNDATION },
  { hold: 1.2, offset: TOUR.SECTION_OFFSET_PX, section: MARKETING_SECTION_IDS.FEATURES },
  { hold: 1.2, offset: TOUR.SECTION_OFFSET_PX, section: MARKETING_SECTION_IDS.QUALITY },
  { hold: 1.2, offset: TOUR.SECTION_OFFSET_PX, section: MARKETING_SECTION_IDS.TOOLKIT },
  { hold: 2, offset: TOUR.SECTION_OFFSET_PX, section: MARKETING_SECTION_IDS.PRICING },
  { hold: 1, offset: TOUR.SECTION_OFFSET_PX, section: MARKETING_SECTION_IDS.GATE },
] as const

const CURSOR = {
  FILL: "white",
  OUTLINE: "black",
  OUTLINE_PX: 1.2,
  PATH: "M3 2.5 L3 18.2 L7.1 14.4 L9.8 20.3 L12.7 19 L10.1 13.2 L15.8 13.2 Z",
  PRESS: { SCALE: 0.88, SECONDS: 0.2 },
  REST: { x: 1256, y: 600 },
  RIPPLE: { GROWTH: 0.8, OPACITY: 0.55, RADIUS_PX: 18, SECONDS: 0.45, START: 0.4, STROKE_PX: 2 },
  SCALE: 1.25,
  SHADOW: { BLUR_PX: 1.5, OFFSET_PX: 2, OPACITY: 0.5 },
  TIP: { x: 3, y: 2.5 },
} as const

const FULL_PAGE = { FILE: "landing-page.jpg", QUALITY: 55, VIEWPORT: { height: 900, width: 1440 } } as const

const PAGE_SHOT = { EFFORT: 6, QUALITY: 82, SCALE: 2, VIEWPORT: { height: 800, width: 1280 }, WIDTH: 1600 } as const

const USAGE = "Usage: bun run readme:media [--base-url <url of a running test build>]"

const GITHUB_REPOSITORY_API = `https://api.github.com/repos/${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}`

const STAR_COUNT_VARIABLE = "VITE_GITHUB_TEST_STAR_COUNT"

const SHOWN_STAR_COUNT = `a[href="${APP_GITHUB_STARGAZERS_URL}"]`

const repositorySchema = zod.object({ stargazers_count: zod.int().nonnegative() })

const shownStarCountSchema = zod.string().transform((shown) => Number(shown.replaceAll(/\D/gu, "")))

interface Segment {
  readonly end: number
  readonly from: number
  readonly start: number
  readonly to: number
}

interface PageShot {
  readonly file: string
  readonly path: string
}

const PAGE_SHOTS: readonly PageShot[] = [{ file: "features-page.webp", path: ROUTES.FEATURES }]

interface TourPlan {
  readonly duration: number
  readonly last: number
  readonly segments: readonly Segment[]
}

interface Point {
  readonly x: number
  readonly y: number
}

interface View {
  readonly hold: number
  readonly top: number
}

interface WorkspaceStop {
  readonly open?: (page: Page) => Locator
  readonly views: readonly View[]
}

interface SecondStep {
  readonly at: string
  readonly code: () => string
}

interface SignIn {
  readonly email: string
  readonly from: string
  readonly password: string
  readonly secondStep?: SecondStep
  readonly to: string
}

interface WorkspaceTour {
  readonly file: string
  readonly signIn: SignIn
  readonly stops: readonly WorkspaceStop[]
}

interface Reel {
  readonly clicked: number
  readonly clock: number
  readonly frame: number
  readonly pointer: Point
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

interface Shot {
  readonly pressed: boolean
  readonly seconds: number
  readonly to: Pick<Reel, "pointer" | "top">
}

const inSidebar =
  (path: string): ((page: Page) => Locator) =>
  (page) =>
    page.locator(`${SIDEBAR_LINK}[href="${path}"]`)

const onPage =
  (path: string): ((page: Page) => Locator) =>
  (page) =>
    page.locator(`${PAGE_SCROLLER} [href="${path}"]`)

const [admin] = TEST_ACCOUNTS
const [paidOrder] = TEST_BUYER_ORDERS

const WORKSPACE_TOURS: readonly WorkspaceTour[] = [
  {
    file: "workspace-tour.webp",
    signIn: { email: TEST_COURSE_LEARNER.email, from: ROUTES.AUTH.SIGN_IN, password: TEST_PASSWORD, to: ROUTES.APP.INDEX },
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
        open: onPage(`${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS_TAB.SECURITY}`),
        views: [
          { hold: 1.4, top: 0 },
          { hold: 2, top: 440 },
        ],
      },
    ],
  },
  {
    file: "admin-console-tour.webp",
    signIn: {
      email: admin.email,
      from: ROUTES.AUTH.SIGN_IN,
      password: TEST_PASSWORD,
      secondStep: { at: ROUTES.AUTH.TWO_FACTOR, code: () => totpCode(TEST_TWO_FACTOR_SECRET) },
      to: ROUTES.ADMIN.INDEX,
    },
    stops: [
      {
        views: [
          { hold: 2, top: 0 },
          { hold: 1.4, top: 640 },
          { hold: 2, top: 1150 },
        ],
      },
      { open: inSidebar(ROUTES.ADMIN.ORDERS), views: [{ hold: 2, top: 0 }] },
      { open: onPage(`${ROUTES.ADMIN.ORDERS}/${paidOrder.id}`), views: [{ hold: 2.4, top: 0 }] },
      { open: inSidebar(ROUTES.ADMIN.USERS.INDEX), views: [{ hold: 2, top: 0 }] },
      { open: inSidebar(ROUTES.ADMIN.COURSES.INDEX), views: [{ hold: 2, top: 0 }] },
    ],
  },
]

const range = (count: number): number[] => Array.from({ length: count }, (_, index) => index)

const inTurn = async <Item>(items: readonly Item[], step: (item: Item) => Promise<void>): Promise<void> => {
  await items.reduce(async (previous, item) => {
    await previous
    await step(item)
  }, Promise.resolve())
}

const fold = <Item, State>(items: readonly Item[], initial: State, step: (state: State, item: Item) => Promise<State>): Promise<State> =>
  items.reduce<Promise<State>>(async (previous, item) => step(await previous, item), Promise.resolve(initial))

const easeInOutSine = (progress: number): number => HALF - HALF * Math.cos(Math.PI * progress)

const between = (from: number, to: number, progress: number): number => Math.round(from + (to - from) * progress)

const travelSeconds = (distance: number): number =>
  Math.min(TOUR.TRAVEL_SECONDS.MAX, Math.max(TOUR.TRAVEL_SECONDS.MIN, distance / TOUR.TRAVEL_PX_PER_SECOND))

const scrollTo = async (page: Page, top: number): Promise<void> => {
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

const renderedFrames = async (page: Page, count: number): Promise<void> => {
  await page.evaluate(
    (frames) =>
      new Promise<void>((resolve) => {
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
      }),
    count,
  )
}

const frameAt = async (page: Page, deadline: number): Promise<void> => {
  await page.evaluate(
    (at) =>
      new Promise<void>((resolve) => {
        const tick = (now: number): void => {
          if (now >= at) {
            resolve()
          } else {
            requestAnimationFrame(tick)
          }
        }

        requestAnimationFrame(tick)
      }),
    deadline,
  )
}

const pageClock = (page: Page): Promise<number> => page.evaluate(() => performance.now())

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

  await inTurn(tops, async (top) => {
    await scrollTo(page, top)
    await renderedFrames(page, WARM_UP.RENDERED_FRAMES)
  })
  await scrollTo(page, 0)
  await page.waitForLoadState("networkidle")
  await finishedAnimations(page)
}

const framePath = (frames: string, frame: number): string => join(frames, `${String(frame).padStart(FRAME_NAME_DIGITS, "0")}.png`)

const saveFrame = async (shot: Buffer, path: string, overlay: readonly Buffer[]): Promise<void> => {
  await sharp(shot)
    .resize({ kernel: "lanczos3", width: TOUR.WIDTH })
    .composite(overlay.map((input) => ({ input })))
    .png()
    .toFile(path)
}

const tourPlan = async (page: Page): Promise<TourPlan> => {
  const { maxScroll: bottom, tops } = await page.evaluate(
    (sections) => ({
      maxScroll: document.documentElement.scrollHeight - window.innerHeight,
      tops: Object.fromEntries(
        sections.flatMap((section) => {
          const element = document.querySelector(`#${section}`)

          if (element === null) {
            return []
          }

          return [[section, element.getBoundingClientRect().top + window.scrollY]]
        }),
      ),
    }),
    TOUR_STOPS.map(({ section }) => section),
  )
  const segments: Segment[] = [{ end: TOUR.HERO_HOLD_SECONDS, from: 0, start: 0, to: 0 }]
  let clock = TOUR.HERO_HOLD_SECONDS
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

const scrollAt = ({ last, segments }: TourPlan, time: number): number => {
  const segment = segments.find(({ end, start }) => time >= start && time < end)

  if (segment === undefined) {
    return last
  }

  const progress = Math.min(1, Math.max(0, (time - segment.start) / (segment.end - segment.start)))

  return between(segment.from, segment.to, easeInOutSine(progress))
}

const slowDown = async (page: Page): Promise<void> => {
  const session = await page.context().newCDPSession(page)

  await session.send("Animation.enable")
  await session.send("Animation.setPlaybackRate", { playbackRate: 1 / TOUR.SLOW_MOTION })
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
  }, TOUR.SLOW_MOTION)
}

const recordTour = async (browser: Browser, baseUrl: string, frames: string): Promise<void> => {
  const page = await browser.newPage({ colorScheme: THEME, viewport: TOUR.VIEWPORT })

  await page.goto(new URL(ROUTES.HOME, baseUrl).href)
  await settle(page)
  const plan = await tourPlan(page)
  await slowDown(page)
  const started = await pageClock(page)

  await inTurn(range(Math.round(plan.duration * TOUR.FPS)), async (frame) => {
    const time = frame / TOUR.FPS
    await scrollTo(page, scrollAt(plan, time))
    await frameAt(page, started + time * TOUR.SLOW_MOTION * MILLISECONDS_PER_SECOND)
    await saveFrame(await page.screenshot(), framePath(frames, frame), [])
  })
  await page.close()
}

const svgAttributes = (attributes: Readonly<Record<string, number | string>>): string =>
  Object.entries(attributes)
    .map(([name, value]) => `${name}="${String(value)}"`)
    .join(" ")

const rippleRing = ({ x, y }: Point, ripple: number): string => {
  if (ripple <= 0 || ripple >= 1) {
    return ""
  }

  return `<circle ${svgAttributes({
    cx: x,
    cy: y,
    fill: "none",
    r: CURSOR.RIPPLE.RADIUS_PX * (CURSOR.RIPPLE.START + CURSOR.RIPPLE.GROWTH * ripple),
    stroke: CURSOR.FILL,
    "stroke-opacity": CURSOR.RIPPLE.OPACITY * (1 - ripple),
    "stroke-width": CURSOR.RIPPLE.STROKE_PX,
  })}/>`
}

const cursorOverlay = (pointer: Point, pressed: boolean, ripple: number): Buffer => {
  const scale = pressed ? CURSOR.SCALE * CURSOR.PRESS.SCALE : CURSOR.SCALE
  const shadow = `<filter id="shadow"><feDropShadow ${svgAttributes({
    dx: 0,
    dy: CURSOR.SHADOW.OFFSET_PX,
    "flood-color": CURSOR.OUTLINE,
    "flood-opacity": CURSOR.SHADOW.OPACITY,
    stdDeviation: CURSOR.SHADOW.BLUR_PX,
  })}/></filter>`
  const arrow = `<path ${svgAttributes({
    d: CURSOR.PATH,
    fill: CURSOR.FILL,
    filter: "url(#shadow)",
    stroke: CURSOR.OUTLINE,
    "stroke-linejoin": "round",
    "stroke-width": CURSOR.OUTLINE_PX,
    transform: `translate(${String(pointer.x)} ${String(pointer.y)}) scale(${String(scale)}) translate(${String(-CURSOR.TIP.x)} ${String(-CURSOR.TIP.y)})`,
  })}/>`
  const canvas = svgAttributes({
    height: TOUR_HEIGHT,
    viewBox: `0 0 ${String(TOUR.VIEWPORT.width)} ${String(TOUR.VIEWPORT.height)}`,
    width: TOUR.WIDTH,
    xmlns: "http://www.w3.org/2000/svg",
  })

  return Buffer.from(`<svg ${canvas}>${shadow}${rippleRing(pointer, ripple)}${arrow}</svg>`)
}

const film = async ({ frames, page, session }: Camera, reel: Reel, { pressed, seconds, to }: Shot): Promise<Reel> => {
  const count = Math.round(seconds * TOUR.FPS)
  const started = await pageClock(page)

  await session.send("Animation.setPlaybackRate", { playbackRate: 1 / TOUR.SLOW_MOTION })
  await inTurn(range(count), async (index) => {
    const progress = easeInOutSine((index + 1) / count)
    const pointer = { x: between(reel.pointer.x, to.pointer.x, progress), y: between(reel.pointer.y, to.pointer.y, progress) }
    const time = index / TOUR.FPS
    await page.mouse.move(pointer.x, pointer.y)
    await scrollTo(page, between(reel.top, to.top, progress))
    await frameAt(page, started + time * TOUR.SLOW_MOTION * MILLISECONDS_PER_SECOND)
    const ripple = (reel.clock + time - reel.clicked) / CURSOR.RIPPLE.SECONDS
    await saveFrame(await page.screenshot(), framePath(frames, reel.frame + index), [cursorOverlay(pointer, pressed, ripple)])
  })
  await session.send("Animation.setPlaybackRate", { playbackRate: 1 })

  return { ...reel, clock: reel.clock + count / TOUR.FPS, frame: reel.frame + count, pointer: to.pointer, top: to.top }
}

const click = async (camera: Camera, reel: Reel, target: Locator): Promise<Reel> => {
  await target.waitFor()
  const box = await target.boundingBox()

  if (box === null) {
    throw new Error(`${target.toString()} has no box to click`)
  }

  const pointer = { x: Math.round(box.x + box.width * HALF), y: Math.round(box.y + box.height * HALF) }
  const distance = Math.hypot(pointer.x - reel.pointer.x, pointer.y - reel.pointer.y)
  const glided = await film(camera, reel, { pressed: false, seconds: travelSeconds(distance), to: { pointer, top: reel.top } })
  const pressed = await film(camera, glided, { pressed: true, seconds: CURSOR.PRESS.SECONDS, to: { pointer, top: reel.top } })
  const from = camera.page.url()

  await camera.page.mouse.down()
  await camera.page.mouse.up()
  await camera.page.waitForURL((url) => url.href !== from)
  await settle(camera.page)

  return { ...pressed, clicked: pressed.clock, top: 0 }
}

const look = async (camera: Camera, reel: Reel, { hold, top }: View): Promise<Reel> => {
  const target = Math.min(top, await maxScroll(camera.page))
  const travel = { pressed: false, seconds: travelSeconds(Math.abs(target - reel.top)), to: { pointer: reel.pointer, top: target } }
  const arrived = target === reel.top ? reel : await film(camera, reel, travel)

  return film(camera, arrived, { pressed: false, seconds: hold, to: { pointer: arrived.pointer, top: target } })
}

const visit = async (camera: Camera, reel: Reel, { open, views }: WorkspaceStop): Promise<Reel> => {
  const arrived = open === undefined ? reel : await click(camera, reel, open(camera.page))

  return fold(views, arrived, (current, view) => look(camera, current, view))
}

const signInAs = async (page: Page, baseUrl: string, { email, from, password, secondStep, to }: SignIn): Promise<void> => {
  await page.goto(new URL(from, baseUrl).href, { waitUntil: "networkidle" })
  await page.locator(SIGN_IN_FORM.EMAIL).fill(email)
  await page.locator(SIGN_IN_FORM.PASSWORD).fill(password)
  await page.getByTestId(SIGN_IN_FORM.SUBMIT).click()
  if (secondStep !== undefined) {
    await page.waitForURL((url) => url.pathname === secondStep.at)
    await page.locator(TWO_FACTOR_FORM.CODE).fill(secondStep.code())
    await page.getByTestId(TWO_FACTOR_FORM.SUBMIT).click()
  }
  await page.waitForURL((url) => url.pathname === to)
  await page.reload()
}

const recordWorkspaceTour = async ({ baseUrl, browser }: Studio, frames: string, { signIn, stops }: WorkspaceTour): Promise<void> => {
  const page = await browser.newPage({ colorScheme: THEME, viewport: TOUR.VIEWPORT })
  const session = await page.context().newCDPSession(page)
  const start: Reel = { clicked: Number.NEGATIVE_INFINITY, clock: 0, frame: 0, pointer: CURSOR.REST, top: 0 }

  await signInAs(page, baseUrl, signIn)
  await settle(page)
  await session.send("Animation.enable")
  await fold(stops, start, (reel, stop) => visit({ frames, page, session }, reel, stop))
  await page.close()
}

const encodeTour = (frames: string, file: string): void => {
  const destination = join(ASSETS, file)
  const files = readdirSync(frames)
    .toSorted(codeUnitOrder)
    .map((frame) => join(frames, frame))
  const delay = String(Math.round(MILLISECONDS_PER_SECOND / TOUR.FPS))

  for (let quality: number = TOUR.QUALITY.MAX; quality >= TOUR.QUALITY.MIN; quality -= TOUR.QUALITY.STEP) {
    const { status } = runCommand(
      systemExecutable(SYSTEM_EXECUTABLE.IMG2WEBP),
      [...TOUR_ENCODING, "-q", String(quality), "-d", delay, ...files, "-o", destination],
      {
        capture: true,
      },
    )

    if (status !== 0) {
      throw new Error("img2webp failed; it comes with libwebp (brew install webp)")
    }

    if (statSync(destination).size <= TOUR.MAX_MEBIBYTES * BYTES_PER_MEBIBYTE) {
      return
    }
  }

  throw new Error(`${destination} stays above ${String(TOUR.MAX_MEBIBYTES)} MiB at every quality down to ${String(TOUR.QUALITY.MIN)}`)
}

const recordAndEncode = async (work: string, file: string, record: (frames: string) => Promise<void>): Promise<void> => {
  const frames = join(work, parse(file).name)

  mkdirSync(frames)
  await record(frames)
  encodeTour(frames, file)
}

const shootFullPage = async (browser: Browser, baseUrl: string): Promise<void> => {
  const page = await browser.newPage({ colorScheme: THEME, reducedMotion: "reduce", viewport: FULL_PAGE.VIEWPORT })

  await page.goto(new URL(ROUTES.HOME, baseUrl).href)
  await settle(page)
  await page.screenshot({ fullPage: true, path: join(ASSETS, FULL_PAGE.FILE), quality: FULL_PAGE.QUALITY, type: "jpeg" })
  await page.close()
}

const shootPage = async (browser: Browser, baseUrl: string, { file, path }: PageShot): Promise<void> => {
  const page = await browser.newPage({
    colorScheme: THEME,
    deviceScaleFactor: PAGE_SHOT.SCALE,
    reducedMotion: "reduce",
    viewport: PAGE_SHOT.VIEWPORT,
  })

  await page.goto(new URL(path, baseUrl).href)
  await settle(page)
  const shot = await page.screenshot()
  await sharp(shot)
    .resize({ kernel: "lanczos3", width: PAGE_SHOT.WIDTH })
    .webp({ effort: PAGE_SHOT.EFFORT, quality: PAGE_SHOT.QUALITY, smartSubsample: true })
    .toFile(join(ASSETS, file))
  await page.close()
}

const gitHubStarCount = async (): Promise<number> => {
  const response = await fetch(GITHUB_REPOSITORY_API, { headers: { accept: "application/vnd.github+json", "user-agent": APP_GITHUB_REPO } })

  if (!response.ok) {
    throw new Error(`${GITHUB_REPOSITORY_API} answered ${String(response.status)}`)
  }

  return repositorySchema.parse(await response.json()).stargazers_count
}

const checkStarCount = async (browser: Browser, baseUrl: string): Promise<void> => {
  const stars = await gitHubStarCount()
  const page = await browser.newPage()

  await page.goto(new URL(ROUTES.HOME, baseUrl).href)
  const shown = shownStarCountSchema.parse(await page.locator(SHOWN_STAR_COUNT).first().textContent())
  await page.close()

  if (shown !== stars) {
    throw new Error(
      `The test build shows ${String(shown)} stars and the repository has ${String(stars)} on GitHub: build it with ${STAR_COUNT_VARIABLE}=${String(stars)} bun run build:test`,
    )
  }
}

const main = async (): Promise<void> => {
  const { values } = parseArgs({ args: scriptArguments(), options: { "base-url": { type: "string" } } })
  const baseUrl = values["base-url"] ?? process.env["PLAYWRIGHT_BASE_URL"] ?? LOCAL_SERVER_ORIGIN
  const work = mkdtempSync(join(tmpdir(), WORK_PREFIX))
  const browser = await chromium.launch()

  try {
    await checkStarCount(browser, baseUrl)
    await recordAndEncode(work, TOUR.FILE, (frames) => recordTour(browser, baseUrl, frames))
    await inTurn(WORKSPACE_TOURS, (tour) =>
      recordAndEncode(work, tour.file, (frames) => recordWorkspaceTour({ baseUrl, browser }, frames, tour)),
    )
    await shootFullPage(browser, baseUrl)
    await inTurn(PAGE_SHOTS, async (shot) => {
      await shootPage(browser, baseUrl, shot)
    })
  } finally {
    await browser.close()
    rmSync(work, { force: true, recursive: true })
  }

  for (const file of [TOUR.FILE, ...WORKSPACE_TOURS.map((tour) => tour.file), FULL_PAGE.FILE, ...PAGE_SHOTS.map((shot) => shot.file)]) {
    const path = join(ASSETS, file)
    console.log(`${path}: ${(statSync(path).size / BYTES_PER_MEBIBYTE).toFixed(SIZE_DECIMALS)} MiB`)
  }
}

await main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  console.error(USAGE)
  process.exit(FAILURE_EXIT_CODE)
})
