import type { Remotion } from "../../remotion.types"
import type { JSX, PropsWithChildren } from "react"

import { useCurrentFrame } from "remotion"

import { scenePresence } from "../../lib/app-tour"

const RISE = 8

interface SceneLayerProps {
  readonly scene: Remotion["scene"]
}

export function SceneLayer({ children, scene }: PropsWithChildren<SceneLayerProps>): JSX.Element | undefined {
  const presence = scenePresence({ frame: useCurrentFrame(), scene })

  if (presence === 0) {
    return
  }

  return (
    <div className="absolute inset-0 px-6 py-7" style={{ opacity: presence, translate: `0 ${((1 - presence) * RISE).toFixed(2)}px` }}>
      {children}
    </div>
  )
}
