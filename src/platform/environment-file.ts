export const OWNER_ONLY = 0o600

const UNQUOTED_VALUE = /^[\w.-]+$/u

export const setVariable = ({
  contents,
  name,
  value,
}: {
  readonly contents: string
  readonly name: string
  readonly value: string
}): string => {
  if (!UNQUOTED_VALUE.test(value)) {
    throw new Error(`The value of ${name} is empty or holds a character that an environment file needs quoted. Add it by hand.`)
  }

  const assignment = `${name}=`
  const lines = contents.split("\n")

  if (lines.some((line) => line.startsWith(assignment))) {
    return lines.map((line) => (line.startsWith(assignment) ? `${assignment}${value}` : line)).join("\n")
  }

  return `${contents.trimEnd()}\n${assignment}${value}\n`
}
