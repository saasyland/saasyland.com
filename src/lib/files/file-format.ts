import type { FileFormat } from "~/src/modules/_core/types/file-format"

export const fileFormats = (types: Readonly<Record<string, string>>): FileFormat["format"][] =>
  Object.entries(types).map(([extension, contentType]) => ({ contentType, extension }))

export const fileExtension = (name: string): string => name.slice(name.lastIndexOf(".") + 1).toLowerCase()

export const formatOfFile = ({ formats, name }: { readonly formats: readonly FileFormat["format"][]; readonly name: string }) => {
  const extension = fileExtension(name)

  return formats.find((format) => format.extension === extension)
}

export const formatOfType = ({
  contentType,
  formats,
}: {
  readonly contentType: string
  readonly formats: readonly FileFormat["format"][]
}) => formats.find((format) => format.contentType === contentType)
