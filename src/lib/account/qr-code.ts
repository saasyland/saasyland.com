import { encode } from "uqr"

export const qrCodePath = (value: string) => {
  const { data, size } = encode(value, { border: 0 })
  const path = data.flatMap((row, top) => row.flatMap((isDark, left) => (isDark ? [`M${left} ${top}h1v1h-1z`] : []))).join("")

  return { path, size }
}
