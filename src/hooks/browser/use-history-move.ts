import { useEffect, useEffectEvent } from "react"

import { useRouter } from "@tanstack/react-router"

import { ROUTER } from "~/src/integrations/tanstack-router/router.constants"

export const useHistoryMove = (onMove: () => void): void => {
  const { history } = useRouter()
  const move = useEffectEvent(onMove)

  useEffect(
    () =>
      history.subscribe(({ action }) => {
        if (action.type === ROUTER.HISTORY_ACTION.REPLACE) {
          return
        }

        move()
      }),
    [history],
  )
}
