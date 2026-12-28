import * as zod from "zod"

const resource = zod.string().nonempty()

export const workersZodSchemas = {
  resource,
}
