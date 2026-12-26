import { ICO, ICO_ENTRY_OFFSETS, ICO_HEADER_OFFSETS } from "~/src/integrations/takumi/takumi.constants"

export interface IconImage {
  readonly png: Uint8Array
  readonly size: number
}

const icoEntry = ({ offset, png, size }: IconImage & { readonly offset: number }): Buffer => {
  const entry = Buffer.alloc(ICO.ENTRY_BYTES)
  const dimension = size % ICO.LARGEST_SIZE

  entry.writeUInt8(dimension, ICO_ENTRY_OFFSETS.WIDTH)
  entry.writeUInt8(dimension, ICO_ENTRY_OFFSETS.HEIGHT)
  entry.writeUInt16LE(ICO.COLOR_PLANES, ICO_ENTRY_OFFSETS.COLOR_PLANES)
  entry.writeUInt16LE(ICO.BITS_PER_PIXEL, ICO_ENTRY_OFFSETS.BITS_PER_PIXEL)
  entry.writeUInt32LE(png.byteLength, ICO_ENTRY_OFFSETS.BYTES)
  entry.writeUInt32LE(offset, ICO_ENTRY_OFFSETS.OFFSET)

  return entry
}

export const icoFile = (images: readonly IconImage[]): Buffer => {
  const header = Buffer.alloc(ICO.HEADER_BYTES)
  const imagesStart = ICO.HEADER_BYTES + ICO.ENTRY_BYTES * images.length

  header.writeUInt16LE(ICO.TYPE, ICO_HEADER_OFFSETS.TYPE)
  header.writeUInt16LE(images.length, ICO_HEADER_OFFSETS.COUNT)

  return Buffer.concat([
    header,
    ...images.map((image, index) =>
      icoEntry({ ...image, offset: images.slice(0, index).reduce((offset, { png }) => offset + png.byteLength, imagesStart) }),
    ),
    ...images.map(({ png }) => png),
  ])
}
