import path from "node:path"

import { Config } from "@remotion/cli/config"
import { enableTailwind } from "@remotion/tailwind-v4"

const FRAME_TIMEOUT_MS = 120_000

Config.setRspack(true)
Config.setDelayRenderTimeoutInMilliseconds(FRAME_TIMEOUT_MS)
Config.setVideoImageFormat("png")
Config.setOverwriteOutput(true)
Config.overrideBundlerConfig((config) =>
  enableTailwind({
    ...config,
    resolve: {
      ...config.resolve,
      modules: ["node_modules", path.resolve(process.cwd(), "node_modules")],
      alias: {
        ...config.resolve?.alias,
        "lucide-react": path.resolve(process.cwd(), "node_modules/lucide-react"),
        "~": path.resolve(process.cwd(), ".."),
      },
    },
  }),
)
