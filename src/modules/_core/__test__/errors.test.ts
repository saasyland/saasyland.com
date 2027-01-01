import { describe, expect, it } from "vite-plus/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"

describe(AppError, () => {
  it.each([ERROR_CODES.CONFLICT, ERROR_CODES.INVALID_TOKEN])(
    "says only its code, $code, which is all that the page receives",
    (refusal) => {
      const error = new AppError(refusal)

      expect(error).toBeInstanceOf(Error)
      expect(error).toMatchObject({ code: refusal.code, message: refusal.code, name: "AppError" })
    },
  )
})
