export const chosenFile = (files: FileList | null): File | undefined => {
  const [file] = files ?? []

  return file
}
