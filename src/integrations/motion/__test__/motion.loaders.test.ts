import { describe, expect, it } from "vite-plus/test"

import { domMax } from "~/src/integrations/motion/motion.features"
import { loadMotionFeatures } from "~/src/integrations/motion/motion.loaders"

describe("loadMotionFeatures", () => {
  it("loads the domMax feature bundle", async () => {
    await expect(loadMotionFeatures()).resolves.toBe(domMax)
  })
})
