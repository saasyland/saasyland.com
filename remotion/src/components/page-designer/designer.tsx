import { AbsoluteFill } from "remotion"

import { Canvas } from "./canvas"
import { Header } from "./header"
import { Library } from "./library"
import { Properties } from "./properties"

export function Designer() {
  return (
    <AbsoluteFill>
      <Header />
      <div className="flex grow p-7">
        <Library />
        <Canvas />
        <Properties />
      </div>
    </AbsoluteFill>
  )
}
