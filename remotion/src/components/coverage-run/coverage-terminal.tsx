import { AbsoluteFill, Interactive, interpolate, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { CLAMP, FPS } from "../../timing"
import { TypedCommand } from "../typed-command"
import { CoverageRow } from "./coverage-row"

const COMMAND = "bun run test:coverage"
const SUITE_LINES = ["Test Files  all passed", "     Tests  all passed"] as const
const COVERAGE_ROWS = ["% Stmts", "% Branch", "% Funcs", "% Lines"] as const

const TYPE_START = 0.4 * FPS
const TYPE_END = 2 * FPS
const SPINNER_START = 2.2 * FPS
const SUITE_AT = 4 * FPS
const SUITE_STEP = 0.18 * FPS
const COVERAGE_START = 5.1 * FPS
const COVERAGE_STEP = 0.5 * FPS
const GATE_AT = 8.6 * FPS

const DOTS = 46

export function CoverageTerminal() {
  const t = useTranslations("landing-videos.coverage-run")
  const frame = useCurrentFrame()
  const dots = Math.round(interpolate(frame, [SPINNER_START, SUITE_AT - 0.2 * FPS], [0, DOTS], CLAMP))

  return (
    <AbsoluteFill className="p-13 font-mono text-[32px]" name="Terminal">
      <TypedCommand caretUntil={SPINNER_START} className="gap-3.5" command={COMMAND} typingEnd={TYPE_END} typingStart={TYPE_START} />

      <div className="mt-5 h-10 break-all text-ring/45">{"·".repeat(dots)}</div>

      <div className="mt-1.5 text-muted-foreground">
        {SUITE_LINES.map((line, index) => {
          const from = SUITE_AT + index * SUITE_STEP

          return (
            <div
              className="h-10 whitespace-pre"
              key={line}
              style={{ opacity: interpolate(frame, [from, from + 0.22 * FPS], [0, 1], CLAMP) }}
            >
              {line}
            </div>
          )
        })}
      </div>

      <div className="mt-5.5">
        {COVERAGE_ROWS.map((label, index) => (
          <CoverageRow from={COVERAGE_START + index * COVERAGE_STEP} key={label} label={label} />
        ))}
      </div>

      <Interactive.Div
        className="mt-4 flex items-center gap-3.5 border-t border-hairline pt-4 text-ring"
        name="Gate"
        style={{ opacity: interpolate(frame, [GATE_AT, GATE_AT + 0.35 * FPS], [0, 1], CLAMP) }}
      >
        <span className="size-2.5 rounded-xs bg-ring" />
        <span>{t("passed")}</span>
      </Interactive.Div>
    </AbsoluteFill>
  )
}
