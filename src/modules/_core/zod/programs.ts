import * as zod from "zod"

const closeEvent = zod.tuple([zod.int().nullable()]).rest(zod.unknown())

const executablePath = zod.string().nonempty().optional()

export const programsZodSchemas = {
  closeEvent,
  executablePath,
}
