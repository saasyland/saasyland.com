import * as zod from "zod"

const formatEditedFileArguments = zod.tuple([zod.string().min(1)])

const editHookInput = zod.object({ cwd: zod.string(), tool_input: zod.object({ file_path: zod.string() }) })

const hookEnvironment = zod.object({ CLAUDE_PROJECT_DIR: zod.string().min(1) })

export const agentHooksZodSchemas = {
  editHookInput,
  formatEditedFileArguments,
  hookEnvironment,
}
