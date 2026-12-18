export const selectedOption = <TOption extends string>({
  key,
  options,
}: {
  readonly key: unknown
  readonly options: readonly TOption[]
}): TOption | undefined => options.find((option) => option === key)
