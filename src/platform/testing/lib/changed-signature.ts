const HEX_RADIX = 16

export const changedSignature = (signature: string): string => {
  const lastDigit = Number.parseInt(signature.slice(-1), HEX_RADIX)

  return `${signature.slice(0, -1)}${(HEX_RADIX - 1 - lastDigit).toString(HEX_RADIX)}`
}
