import { LucideProvider } from "lucide-react"

import { SCENE } from "../../lib/app-tour"
import { CommandPalette } from "./command-palette"
import { Cursor } from "./cursor"
import { DashboardScene } from "./dashboard-scene"
import { OrdersScene } from "./payments/orders-scene"
import { SceneLayer } from "./scene-layer"
import { Sidebar } from "./sidebar"
import { TopBar } from "./top-bar"
import { UsersScene } from "./users-scene"

export function AdminConsole() {
  return (
    <LucideProvider strokeWidth={1.75}>
      <div className="absolute top-0 left-0 flex h-200 w-320 origin-top-left scale-125 bg-background">
        <Sidebar />
        <div className="relative flex min-w-0 grow flex-col">
          <TopBar />
          <div className="relative grow overflow-hidden">
            <SceneLayer scene={SCENE.DASHBOARD}>
              <DashboardScene />
            </SceneLayer>
            <SceneLayer scene={SCENE.ORDERS}>
              <OrdersScene />
            </SceneLayer>
            <SceneLayer scene={SCENE.USERS}>
              <UsersScene />
            </SceneLayer>
          </div>
        </div>
        <CommandPalette />
        <Cursor />
      </div>
    </LucideProvider>
  )
}
