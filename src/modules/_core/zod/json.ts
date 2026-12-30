import * as zod from "zod"

import { attempt } from "~/src/lib/errors/result"

const jsonValue = zod.json()

const text = (message = "Invalid JSON") =>
  zod.string().transform((value, context) => {
    const json = attempt(() => jsonValue.parse(JSON.parse(value)))
    if (json.ok) {
      return json.value
    }

    context.addIssue({ code: "custom", message })

    return zod.NEVER
  })

export const jsonZodSchemas = {
  text,
}
