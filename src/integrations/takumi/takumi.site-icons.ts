import { TAKUMI } from "~/src/integrations/takumi/takumi.constants"
import type { Takumi } from "~/src/integrations/takumi/takumi.types"

const icoEntry = ({ offset, png, size }: Takumi["iconImage"] & { readonly offset: number }): Buffer => {
  const entry = Buffer.alloc(TAKUMI.ICO.ENTRY_BYTES)
  const dimension = size % TAKUMI.ICO.LARGEST_SIZE

  entry.writeUInt8(dimension, TAKUMI.ICO_ENTRY_OFFSETS.WIDTH)
  entry.writeUInt8(dimension, TAKUMI.ICO_ENTRY_OFFSETS.HEIGHT)
  entry.writeUInt16LE(TAKUMI.ICO.COLOR_PLANES, TAKUMI.ICO_ENTRY_OFFSETS.COLOR_PLANES)
  entry.writeUInt16LE(TAKUMI.ICO.BITS_PER_PIXEL, TAKUMI.ICO_ENTRY_OFFSETS.BITS_PER_PIXEL)
  entry.writeUInt32LE(png.byteLength, TAKUMI.ICO_ENTRY_OFFSETS.BYTES)
  entry.writeUInt32LE(offset, TAKUMI.ICO_ENTRY_OFFSETS.OFFSET)

  return entry
}

export const icoFile = (images: readonly Takumi["iconImage"][]): Buffer => {
  const header = Buffer.alloc(TAKUMI.ICO.HEADER_BYTES)
  const imagesStart = TAKUMI.ICO.HEADER_BYTES + TAKUMI.ICO.ENTRY_BYTES * images.length

  header.writeUInt16LE(TAKUMI.ICO.TYPE, TAKUMI.ICO_HEADER_OFFSETS.TYPE)
  header.writeUInt16LE(images.length, TAKUMI.ICO_HEADER_OFFSETS.COUNT)

  return Buffer.concat([
    header,
    ...images.map((image, index) =>
      icoEntry({ ...image, offset: images.slice(0, index).reduce((offset, { png }) => offset + png.byteLength, imagesStart) }),
    ),
    ...images.map(({ png }) => png),
  ])
}
