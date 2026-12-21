import { describe, expect, it } from "vite-plus/test"

import { ROOT_NAMESPACES, loadNamespace } from "~/src/integrations/use-intl/i18n.messages"
import { buildMessageTree } from "~/src/integrations/use-intl/i18n.tree"

describe("route message selection", () => {
  it("keeps email namespaces out of the shared browser tree", async () => {
    expect(ROOT_NAMESPACES.filter((namespace) => namespace.startsWith("emails"))).toStrictEqual([])
    await expect(loadNamespace({ locale: "en-US", namespace: "emails" })).rejects.toThrow("No messages/en-US/emails.json")
    await expect(loadNamespace({ locale: "en-US", namespace: "emails.newsletter" })).rejects.toThrow(
      "No messages/en-US/emails.newsletter.json",
    )
  })

  it("does not mutate a source namespace when constructing the tree", () => {
    const common = Object.freeze({ title: "Shared" })

    expect(buildMessageTree([["common", common]])).toStrictEqual({ common })
    expect(common).toStrictEqual({ title: "Shared" })
  })

  it("loads all shared component namespaces", () => {
    expect(ROOT_NAMESPACES).toContain("common")
    expect(ROOT_NAMESPACES).toContainEqual(expect.stringMatching(/^components\./u))
  })

  it("leaves strings untouched within a selected namespace", async () => {
    const common = await loadNamespace({ locale: "en-US", namespace: "common" })

    expect(buildMessageTree([["common", common]])["common"]).toStrictEqual(common)
  })

  it("does not include unrelated page namespaces", async () => {
    const page = await loadNamespace({ locale: "en-US", namespace: "pages.landing" })
    const tree = buildMessageTree([["pages.landing", page]])

    expect(tree).not.toHaveProperty("pages.admin")
    expect(tree).not.toHaveProperty("emails")
  })
})
