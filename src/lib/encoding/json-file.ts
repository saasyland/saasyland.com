const JSON_INDENT = 2

export const jsonFileText = (value: object): string => `${JSON.stringify(value, undefined, JSON_INDENT)}\n`
