import * as zod from "zod"

import { scriptArguments } from "~/src/platform/executables"
import { siteIconFiles, writeSiteFiles } from "~/src/platform/site-files"

import { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"

const [directory] = zod.tuple([zod.string().min(1)]).parse(scriptArguments())

await writeSiteFiles({ directory, files: siteIconFiles(await createSocialCardRenderer()) })
