import { CLI_COMMAND, CLI_PACKAGE_SPEC, PACKAGE_MANAGER } from "../../../../src/data/cli"

import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { CLAMP, EASE, FPS } from "../../timing"
import { TypedCommand } from "../typed-command"

const COMMAND = `${PACKAGE_MANAGER.BUN.exec} ${CLI_PACKAGE_SPEC} ${CLI_COMMAND.INIT}`

const TREE = ["src/routes", "src/modules", "src/integrations", "src/presentation", "src/platform", "e2e"] as const

const TYPE_START = 0.35 * FPS
const TYPE_END = 2.1 * FPS
const PROMPT_AT = 2.45 * FPS
const ANSWER_AT = 3.1 * FPS
const TREE_START = 3.7 * FPS
const TREE_STEP = 0.32 * FPS

export function InitTerminal() {
  const t = useTranslations("landing-videos.scaffold-cli")
  const frame = useCurrentFrame()

  return (
    <AbsoluteFill className="justify-center p-13 font-mono text-[32px]" name="Terminal">
      <TypedCommand caretUntil={ANSWER_AT} command={COMMAND} typingEnd={TYPE_END} typingStart={TYPE_START} />

      <div
        className="mt-5.5 text-muted-foreground"
        style={{ opacity: interpolate(frame, [PROMPT_AT, PROMPT_AT + 0.3 * FPS], [0, 1], CLAMP) }}
      >
        ? {t("prompt")}{" "}
        <span className="text-ring" style={{ opacity: interpolate(frame, [ANSWER_AT, ANSWER_AT + 0.25 * FPS], [0, 1], CLAMP) }}>
          {t("answer")}
        </span>
      </div>

      <div className="mt-6 grid grid-flow-col grid-cols-[repeat(2,max-content)] grid-rows-[repeat(3,40px)] gap-x-18">
        {TREE.map((path, index) => {
          const start = TREE_START + index * TREE_STEP

          return (
            <div
              className="flex items-center gap-3.5 text-muted-foreground"
              key={path}
              style={{
                opacity: interpolate(frame, [start, start + 0.22 * FPS], [0, 1], CLAMP),
                translate: interpolate(frame, [start, start + 0.28 * FPS], ["-10px 0px", "0px 0px"], { easing: EASE.OUT, ...CLAMP }),
              }}
            >
              <span className="size-2.25 rounded-xs bg-ring" />
              {path}
            </div>
          )
        })}
      </div>
    </AbsoluteFill>
  )
}
