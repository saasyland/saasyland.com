import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"

export const foundRow = <Row extends object>([row]: readonly Row[]): Row => {
  if (row) {
    return row
  }

  throw new AppError(ERROR_CODES.NOT_FOUND)
}
