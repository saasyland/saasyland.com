import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"

import { useFormat } from "~/src/hooks/intl/use-format"

export const useFileSize = (): ((bytes: number) => string) => {
  const format = useFormat()

  return (bytes) => {
    if (bytes < FILE_SIZE.BYTES_PER_MEGABYTE) {
      return format.number(bytes / FILE_SIZE.BYTES_PER_KILOBYTE, I18N.FORMATS.number.kilobytes)
    }

    if (bytes < FILE_SIZE.BYTES_PER_GIGABYTE) {
      return format.number(bytes / FILE_SIZE.BYTES_PER_MEGABYTE, I18N.FORMATS.number.megabytes)
    }

    return format.number(bytes / FILE_SIZE.BYTES_PER_GIGABYTE, I18N.FORMATS.number.gigabytes)
  }
}
