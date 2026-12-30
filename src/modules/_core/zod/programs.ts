import * as zod from "zod"

const closeEvent = zod.tuple([zod.int().nullable(), zod.string().nullable()])

const executablePath = zod.string().nonempty().optional()

export const programsZodSchemas = {
  closeEvent,
  executablePath,
}
