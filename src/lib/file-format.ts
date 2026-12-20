const EXTENSION_SEPARATOR = "."

export interface FileFormat {
  readonly contentType: string
  readonly extension: string
}

export const fileFormats = (types: Readonly<Record<string, string>>): FileFormat[] =>
  Object.entries(types).map(([extension, contentType]) => ({ contentType, extension }))

export const fileExtension = (name: string): string => name.slice(name.lastIndexOf(EXTENSION_SEPARATOR) + 1).toLowerCase()

export const formatOfFile = ({ formats, name }: { readonly formats: readonly FileFormat[]; readonly name: string }) => {
  const extension = fileExtension(name)

  return formats.find((format) => format.extension === extension)
}

export const formatOfType = ({ contentType, formats }: { readonly contentType: string; readonly formats: readonly FileFormat[] }) =>
  formats.find((format) => format.contentType === contentType)
