import { StrictMode, createElement, startTransition } from "react"
import { hydrateRoot } from "react-dom/client"

import { StartClient } from "@tanstack/react-start/client"

import { restoreLostPointerDowns } from "~/src/lib/browser/lost-pointer-down"
import { listenForStaleBuilds } from "~/src/lib/browser/stale-build"

listenForStaleBuilds()
restoreLostPointerDowns()

startTransition(() => {
  hydrateRoot(document, createElement(StrictMode, {}, createElement(StartClient)))
})
