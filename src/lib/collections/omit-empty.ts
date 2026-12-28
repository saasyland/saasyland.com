export const omitEmpty = <TValue extends object | string | undefined>(object: Readonly<Record<string, TValue>>): Record<string, TValue> =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => Object.keys(value ?? {}).some(Boolean)))
