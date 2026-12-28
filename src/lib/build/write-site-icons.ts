import { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"

import { buildZodSchemas } from "~/src/modules/_core/zod/build"

import { siteIconFiles, writeSiteFiles } from "~/src/lib/build/site-files"
import { runProgramAsync, scriptArguments } from "~/src/lib/programs/executables"

export const writeSiteIcons = async (): Promise<void> => {
  const [directory] = buildZodSchemas.directoryArgument.parse(scriptArguments())

  await writeSiteFiles({ directory, files: siteIconFiles(await createSocialCardRenderer()) })
}

await runProgramAsync({ main: writeSiteIcons, meta: import.meta })
