import { Maximize, Pause } from "lucide-react"
import { Img, interpolate, staticFile, useCurrentFrame } from "remotion"

import { cn } from "../../lib/cn"
import { AUTHOR_PHOTO, CUE } from "../../lib/course-tour"
import { CODE_LENGTH, codeTokens, typedLines } from "../../lib/course-tour-code"
import { CLAMP, FPS } from "../../timing"

const FILE = "src/modules/course/use-cases/get-catalogue.ts"
const ACTIVE_FILE = "get-catalogue.ts"

const INDENT = { FILE: "pl-6", FOLDER: "pl-3", USE_CASE: "pl-9" } as const

const TREE = [
  { indent: INDENT.FOLDER, name: "course/" },
  { indent: INDENT.FILE, name: "course.constants.ts" },
  { indent: INDENT.FILE, name: "course.schema.ts" },
  { indent: INDENT.FILE, name: "course.types.ts" },
  { indent: INDENT.FILE, name: "course.zod.ts" },
  { indent: INDENT.FILE, name: "use-cases/" },
  { indent: INDENT.USE_CASE, name: ACTIVE_FILE },
  { indent: INDENT.USE_CASE, name: "get-course.ts" },
  { indent: INDENT.FOLDER, name: "lesson/" },
  { indent: INDENT.FOLDER, name: "video/" },
] as const

const PROGRESS_START = 4
const PROGRESS_END = 36
const SECONDS_DIGITS = 2

export function CoursePlayer() {
  const frame = useCurrentFrame()
  const progress = interpolate(frame, [CUE.LESSON_IN, CUE.LOCKED_IN], [PROGRESS_START, PROGRESS_END], CLAMP)
  const seconds = Math.max(0, Math.floor((Math.min(frame, CUE.LOCKED_IN) - CUE.LESSON_IN) / FPS))
  const typed = Math.round(interpolate(frame, [CUE.TYPE_FROM, CUE.TYPE_TO], [0, CODE_LENGTH], CLAMP))

  return (
    <div className="relative h-full overflow-hidden rounded-xl border border-hairline bg-sidebar font-mono">
      <div className="flex h-7 items-center border-b border-hairline px-3 text-[10px] text-muted-foreground">{FILE}</div>
      <div className="flex h-[calc(100%-28px)]">
        <div className="w-37 shrink-0 border-r border-hairline pt-2.5 text-[10px]">
          {TREE.map(({ indent, name }) => (
            <div
              className={cn("h-4.75 leading-4.75 text-muted-foreground", indent, { "bg-muted text-foreground": name === ACTIVE_FILE })}
              key={name}
            >
              {name}
            </div>
          ))}
        </div>
        <div className="min-w-0 grow overflow-hidden pt-2.5 pl-3.5 text-[10.5px]">
          {typedLines(typed).map(({ shown, text }) => (
            <div className="h-4.75 whitespace-pre" key={text}>
              {codeTokens(shown).map((token) => (
                <span className={token.className} key={token.start}>
                  {token.text}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="absolute right-3 bottom-11.5 h-23 w-30.5 overflow-hidden rounded-card border border-hairline-lit">
        <Img className="absolute -top-3 -left-51.25 w-100 max-w-none" src={staticFile(AUTHOR_PHOTO)} />
      </div>

      <div className="absolute inset-x-0 bottom-0 flex h-9.5 items-center gap-3 bg-linear-to-t from-background to-transparent px-3.5 [&_svg]:size-3.25">
        <Pause className="fill-foreground stroke-none" />
        <span className="text-[10.5px]">{`0:${String(seconds).padStart(SECONDS_DIGITS, "0")}`}</span>
        <div className="relative h-0.75 grow rounded-xs bg-hairline-lit">
          <div className="h-0.75 rounded-xs bg-ring" style={{ width: `${progress.toFixed(2)}%` }} />
        </div>
        <Maximize />
      </div>
    </div>
  )
}
