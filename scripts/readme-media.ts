import { type Browser, type Page, chromium } from "@playwright/test"
import { mkdtempSync, readdirSync, rmSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import process from "node:process"
import { parseArgs } from "node:util"
import sharp from "sharp"

import { LOCAL_SERVER_ORIGIN } from "~/src/data/local-server"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { FAILURE_EXIT_CODE, runCommand, scriptArguments } from "./run-command.ts"
import { ROUTES } from "~/src/routes"

const ASSETS = ".github/assets"
const WORK_PREFIX = "saasyland-readme-media-"
const THEME = "dark"
const SETTLE_MS = 1500
const WARM_UP = { PAUSE_MS: 200, STEP_PX: 700 } as const
const BYTES_PER_MEBIBYTE = 1_048_576
const MILLISECONDS_PER_SECOND = 1000
const FRAME_NAME_DIGITS = 5
const SIZE_DECIMALS = 2
const HALF = 0.5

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

const FULL_PAGE = { FILE: "landing-page.jpg", QUALITY: 55, VIEWPORT: { height: 900, width: 1440 } } as const

const PAGE_SHOT = { EFFORT: 6, QUALITY: 82, SCALE: 2, VIEWPORT: { height: 800, width: 1280 }, WIDTH: 1600 } as const

const USAGE = "Usage: bun run readme:media [--base-url <url of a running test build>]"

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

const inTurn = async <Item>(items: readonly Item[], step: (item: Item) => Promise<void>): Promise<void> => {
  await items.reduce(async (previous, item) => {
    await previous
    await step(item)
  }, Promise.resolve())
}

const easeInOutSine = (progress: number): number => HALF - HALF * Math.cos(Math.PI * progress)

const scrollTo = async (page: Page, top: number): Promise<void> => {
  await page.evaluate((scrollTop) => {
    window.scrollTo({ behavior: "instant", top: scrollTop })
  }, top)
}

const settle = async (page: Page): Promise<void> => {
  await page.evaluate(() => document.fonts.ready.then(() => document.fonts.status))
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  const tops = Array.from({ length: Math.ceil(height / WARM_UP.STEP_PX) }, (_, index) => index * WARM_UP.STEP_PX)

  await inTurn(tops, async (top) => {
    await scrollTo(page, top)
    await page.waitForTimeout(WARM_UP.PAUSE_MS)
  })
  await scrollTo(page, 0)
  await page.waitForLoadState("networkidle")
  await page.waitForTimeout(SETTLE_MS)
}

const tourPlan = async (page: Page): Promise<TourPlan> => {
  const { maxScroll, tops } = await page.evaluate(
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
    const target = Math.min(Math.round((tops[section] ?? 0) + offset), maxScroll)
    const travel = Math.min(TOUR.TRAVEL_SECONDS.MAX, Math.max(TOUR.TRAVEL_SECONDS.MIN, Math.abs(target - at) / TOUR.TRAVEL_PX_PER_SECOND))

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

  return Math.round(segment.from + (segment.to - segment.from) * easeInOutSine(progress))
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
  const started = Date.now()
  const indexes = Array.from({ length: Math.round(plan.duration * TOUR.FPS) }, (_, frame) => frame)

  await inTurn(indexes, async (frame) => {
    const time = frame / TOUR.FPS
    await scrollTo(page, scrollAt(plan, time))
    await page.waitForTimeout(Math.max(0, started + time * TOUR.SLOW_MOTION * MILLISECONDS_PER_SECOND - Date.now()))
    const shot = await page.screenshot()
    await sharp(shot)
      .resize({ kernel: "lanczos3", width: TOUR.WIDTH })
      .png()
      .toFile(join(frames, `${String(frame).padStart(FRAME_NAME_DIGITS, "0")}.png`))
  })
  await page.close()
}

const encodeTour = (frames: string): void => {
  const destination = join(ASSETS, TOUR.FILE)
  const files = readdirSync(frames)
    .toSorted()
    .map((file) => join(frames, file))
  const delay = String(Math.round(MILLISECONDS_PER_SECOND / TOUR.FPS))

  for (let quality: number = TOUR.QUALITY.MAX; quality >= TOUR.QUALITY.MIN; quality -= TOUR.QUALITY.STEP) {
    const { status } = runCommand("img2webp", [...TOUR_ENCODING, "-q", String(quality), "-d", delay, ...files, "-o", destination], {
      capture: true,
    })

    if (status !== 0) {
      throw new Error("img2webp failed; it comes with libwebp (brew install webp)")
    }

    if (statSync(destination).size <= TOUR.MAX_MEBIBYTES * BYTES_PER_MEBIBYTE) {
      return
    }
  }

  throw new Error(`${destination} stays above ${String(TOUR.MAX_MEBIBYTES)} MiB at every quality down to ${String(TOUR.QUALITY.MIN)}`)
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

const main = async (): Promise<void> => {
  const { values } = parseArgs({ args: scriptArguments(), options: { "base-url": { type: "string" } } })
  const baseUrl = values["base-url"] ?? process.env["PLAYWRIGHT_BASE_URL"] ?? LOCAL_SERVER_ORIGIN
  const work = mkdtempSync(join(tmpdir(), WORK_PREFIX))
  const browser = await chromium.launch()

  try {
    await recordTour(browser, baseUrl, work)
    encodeTour(work)
    await shootFullPage(browser, baseUrl)
    await inTurn(PAGE_SHOTS, async (shot) => {
      await shootPage(browser, baseUrl, shot)
    })
  } finally {
    await browser.close()
    rmSync(work, { force: true, recursive: true })
  }

  for (const file of [TOUR.FILE, FULL_PAGE.FILE, ...PAGE_SHOTS.map((shot) => shot.file)]) {
    const path = join(ASSETS, file)
    console.log(`${path}: ${(statSync(path).size / BYTES_PER_MEBIBYTE).toFixed(SIZE_DECIMALS)} MiB`)
  }
}

await main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  console.error(USAGE)
  process.exit(FAILURE_EXIT_CODE)
})
