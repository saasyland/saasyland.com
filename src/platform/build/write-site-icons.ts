import * as zod from "zod"

import { runProgramAsync, scriptArguments } from "~/src/platform/executables"
import { siteIconFiles, writeSiteFiles } from "~/src/platform/site-files"

import { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"

export const writeSiteIcons = async (): Promise<void> => {
  const [directory] = zod.tuple([zod.string().min(1)]).parse(scriptArguments())

  await writeSiteFiles({ directory, files: siteIconFiles(await createSocialCardRenderer()) })
}

await runProgramAsync({ main: writeSiteIcons, meta: import.meta })
