import * as zod from "zod"

import { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"

import { siteIconFiles, writeSiteFiles } from "~/src/lib/build/site-files"
import { runProgramAsync, scriptArguments } from "~/src/lib/programs/executables"

export const writeSiteIcons = async (): Promise<void> => {
  const [directory] = zod.tuple([zod.string().min(1)]).parse(scriptArguments())

  await writeSiteFiles({ directory, files: siteIconFiles(await createSocialCardRenderer()) })
}

await runProgramAsync({ main: writeSiteIcons, meta: import.meta })
