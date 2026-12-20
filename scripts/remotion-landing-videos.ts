import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import process from "node:process"
import { parseArgs } from "node:util"
import sharp from "sharp"
import { createFormatter } from "use-intl"
import * as zod from "zod"

import {
  FAILURE_EXIT_CODE,
  PACKAGE_EXECUTABLE,
  SUCCESS_EXIT_CODE,
  SYSTEM_EXECUTABLE,
  packageExecutable,
  runCommand,
  scriptArguments,
  systemExecutable,
} from "~/src/platform/executables"
import { listBrowserTests } from "~/src/platform/flow-inventory"
import { collectRepositoryFacts } from "~/src/platform/repository-facts-collector"
import { loadLocaleMessages } from "~/src/platform/translations/i18n-messages"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { localeField } from "~/src/modules/_core/utils/zod-fields"
import { COURSE_CURRICULUM_FILE } from "~/src/modules/course/course.constants"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { OFFERED_COURSE_TIER } from "~/src/modules/license/license.constants"

import {
  LANDING_TOUR_COURSE,
  LANDING_VIDEO_DIRECTORY,
  LANDING_VIDEO_POSTER_WIDTHS,
  LANDING_VIDEO_SIZES,
  type LandingVideoId,
  type LandingVideoProps,
} from "~/src/data/landing-videos"
import { AUTH_COST_PER_USER } from "~/src/data/marketing"

import { mapInSequence } from "~/src/lib/sequence"

import viteConfig from "~/vite.config"

const REMOTION = "remotion"

const remotion = (): string => packageExecutable({ name: PACKAGE_EXECUTABLE.REMOTION, root: resolve(REMOTION) })
const BUNDLE_DIRECTORY = "bundle"
const WORK_PREFIX = "saasyland-landing-videos-"
const FULL_POSTER_QUALITY = "90"
const RESPONSIVE_POSTER_QUALITY = "82"
const CHAPTERS_SHOWN = 2
const LESSONS_SHOWN = 3
const AVIF = { chromaSubsampling: "4:4:4", effort: 9, quality: 62 } as const

const COMMAND = { RENDER: "render", STUDIO: "studio" } as const

const USAGE =
  "Usage: bun run video:landing:render [composition ...] [--locale <locale> ...] [--port <port>] [--concurrency <tabs>], or bun run video:landing:studio [locale]"

const RENDERS = {
  "app-tour": { crf: 38, posterFrame: 0 },
  "cost-curve": { crf: 36, posterFrame: 200 },
  "course-tour": { crf: 36, posterFrame: 0 },
  "coverage-run": { crf: 36, posterFrame: 570 },
  "locale-format": { crf: 36, posterFrame: 200 },
  "merge-gate": { crf: 36, posterFrame: 212 },
  "page-designer": { crf: 38, posterFrame: 0 },
  "record-audit": { crf: 36, posterFrame: 60 },
  "scaffold-cli": { crf: 36, posterFrame: 400 },
} as const satisfies Record<LandingVideoId, { crf: number; posterFrame: number }>

const PLAYED_ON_REQUEST = { crf: 24, id: "course-tour" } as const satisfies { crf: number; id: LandingVideoId }

type RepositoryFacts = ReturnType<ReturnType<typeof collectRepositoryFacts>>

interface RenderJob {
  readonly bundle: string
  readonly concurrency: readonly string[]
  readonly id: LandingVideoId
  readonly locale: SupportedLocale
  readonly options: readonly string[]
  readonly work: string
}

interface RenderFiles {
  readonly destination: string
  readonly id: LandingVideoId
  readonly still: string
}

const isComposition = (id: string): id is LandingVideoId => id in RENDERS

const compositionSchema = zod.string().refine(isComposition, { error: `Expected one of ${Object.keys(RENDERS).join(", ")}` })

const run = ({
  args,
  command,
  cwd = process.cwd(),
}: {
  readonly args: readonly string[]
  readonly command: string
  readonly cwd?: string
}): void => {
  if (runCommand({ args, command, cwd }).status !== SUCCESS_EXIT_CODE) {
    throw new Error(`${command} ${args.join(" ")} failed`)
  }
}

const tourCourse = (locale: SupportedLocale): LandingVideoProps["course"] => {
  const document = courseZodSchemas.courseDocument.parse(JSON.parse(readFileSync(COURSE_CURRICULUM_FILE, "utf8")))
  const course = document.courses.find(({ slug }) => slug === LANDING_TOUR_COURSE)

  if (!course) {
    throw new Error(`${COURSE_CURRICULUM_FILE} has no course ${LANDING_TOUR_COURSE}`)
  }

  return {
    chapters: course.chapters.slice(0, CHAPTERS_SHOWN).map((chapter) => ({
      lessons: chapter.lessons
        .slice(0, LESSONS_SHOWN)
        .map((lesson) => ({ access: lesson.access, title: localize({ locale, text: lesson.title }) })),
      title: localize({ locale, text: chapter.title }),
    })),
    kind: course.kind,
    summary: localize({ locale, text: course.summary }),
    title: localize({ locale, text: course.title }),
  }
}

const videoProps = ({ facts, locale }: { readonly facts: RepositoryFacts; readonly locale: SupportedLocale }): LandingVideoProps => ({
  course: tourCourse(locale),
  locale,
  messages: loadLocaleMessages({ locale }),
  values: {
    authCost: createFormatter({ locale }).number(AUTH_COST_PER_USER, CURRENCY_FORMAT),
    ciWorkflowPath: facts.ciWorkflowPath,
    coverageCommand: facts.coverageCommand,
    coverageSummaryPath: facts.coverageSummaryPath,
    coverageThreshold: facts.coverageThreshold,
    languages: I18N.SUPPORTED_LOCALES.length,
    offerTier: OFFERED_COURSE_TIER,
  },
})

const repositoryFacts = async (): Promise<RepositoryFacts> =>
  collectRepositoryFacts(viteConfig({ command: "build", mode: "production" }))(await listBrowserTests())

const writeProps = ({ directory, props }: { readonly directory: string; readonly props: LandingVideoProps }): string => {
  const path = join(directory, `${props.locale}.json`)
  writeFileSync(path, JSON.stringify(props))

  return path
}

const writePosters = ({ destination, id, still }: RenderFiles): void => {
  run({
    args: ["-quiet", "-q", FULL_POSTER_QUALITY, still, "-o", join(destination, `${id}.webp`)],
    command: systemExecutable({ name: SYSTEM_EXECUTABLE.CWEBP }),
  })

  for (const width of LANDING_VIDEO_POSTER_WIDTHS[id]) {
    const resized = join(destination, `${id}-${String(width)}.webp`)
    run({
      args: ["-quiet", "-q", RESPONSIVE_POSTER_QUALITY, "-m", "6", "-sharp_yuv", "-resize", String(width), "0", still, "-o", resized],
      command: systemExecutable({ name: SYSTEM_EXECUTABLE.CWEBP }),
    })
  }
}

const renderFallbacks = async ({
  renderFiles: { destination, id, still },
  renderJob: { bundle, concurrency, options, work },
}: {
  readonly renderFiles: RenderFiles
  readonly renderJob: RenderJob
}): Promise<void> => {
  const [width] = LANDING_VIDEO_POSTER_WIDTHS[PLAYED_ON_REQUEST.id]
  const video = join(work, `${id}.mp4`)

  run({
    args: ["render", bundle, id, video, "--codec=h264", `--crf=${String(PLAYED_ON_REQUEST.crf)}`, "--muted", ...concurrency, ...options],
    command: remotion(),
    cwd: REMOTION,
  })
  copyFileSync(video, join(destination, `${id}.mp4`))
  await sharp(still)
    .avif(AVIF)
    .toFile(join(destination, `${id}.avif`))
  await sharp(still)
    .resize({ width })
    .avif(AVIF)
    .toFile(join(destination, `${id}-${String(width)}.avif`))
}

const renderComposition = async (job: RenderJob): Promise<void> => {
  const { bundle, concurrency, id, locale, options, work } = job
  const { crf, posterFrame } = RENDERS[id]
  const files: RenderFiles = { destination: join(LANDING_VIDEO_DIRECTORY, locale), id, still: join(work, `${id}.png`) }
  const video = join(work, `${id}.webm`)

  run({
    args: ["render", bundle, id, video, "--codec=vp9", `--crf=${String(crf)}`, "--muted", ...concurrency, ...options],
    command: remotion(),
    cwd: REMOTION,
  })
  run({ args: ["still", bundle, id, files.still, `--frame=${String(posterFrame)}`, ...options], command: remotion(), cwd: REMOTION })

  mkdirSync(files.destination, { recursive: true })
  copyFileSync(video, join(files.destination, `${id}.webm`))
  writePosters(files)

  if (id === PLAYED_ON_REQUEST.id) {
    await renderFallbacks({ renderFiles: files, renderJob: job })
  }

  console.log(`Rendered ${locale}/${id}`)
}

const integerFlag = ({ name, value }: { readonly name: string; readonly value: string }): string[] => {
  if (value.length === 0) {
    return []
  }

  return [`--${name}=${String(zod.coerce.number().int().parse(value))}`]
}

const render = async (args: readonly string[]): Promise<void> => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    args,
    options: { concurrency: { type: "string" }, locale: { multiple: true, type: "string" }, port: { type: "string" } },
  })
  const ids = zod.array(compositionSchema).parse(positionals.length > 0 ? positionals : Object.keys(LANDING_VIDEO_SIZES))
  const locales = zod.array(localeField).parse(values.locale ?? I18N.SUPPORTED_LOCALES)
  const port = integerFlag({ name: "port", value: values.port ?? "" })
  const concurrency = integerFlag({ name: "concurrency", value: values.concurrency ?? "" })
  const facts = await repositoryFacts()
  const work = mkdtempSync(join(tmpdir(), WORK_PREFIX))
  const bundle = join(work, BUNDLE_DIRECTORY)

  try {
    run({ args: ["bundle", `--out-dir=${bundle}`], command: remotion(), cwd: REMOTION })

    const jobs = locales.flatMap((locale) => {
      const options = [`--props=${writeProps({ directory: work, props: videoProps({ facts, locale }) })}`, ...port]

      return ids.map((id) => ({ bundle, concurrency, id, locale, options, work }))
    })

    await mapInSequence({ items: jobs, run: (job) => renderComposition(job) })
  } finally {
    rmSync(work, { force: true, recursive: true })
  }
}

const studio = async ([requestedLocale = I18N.DEFAULT_LOCALE]: readonly string[]): Promise<void> => {
  const locale = localeField.parse(requestedLocale)
  const work = mkdtempSync(join(tmpdir(), WORK_PREFIX))
  const props = writeProps({ directory: work, props: videoProps({ facts: await repositoryFacts(), locale }) })

  run({ args: ["run", "dev", `--props=${props}`], command: process.execPath, cwd: REMOTION })
}

const [command, ...rest] = scriptArguments()

if (command === COMMAND.RENDER) {
  await render(rest)
} else if (command === COMMAND.STUDIO) {
  await studio(rest)
} else {
  console.error(USAGE)
  process.exitCode = FAILURE_EXIT_CODE
}
