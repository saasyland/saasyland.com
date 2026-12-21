import type { ConfigExtension } from "cn/config"

export default {
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "body",
            "body-sm",
            "code",
            "display-blast",
            "display-gate",
            "display-hero",
            "headline-peak",
            "headline-support",
            "label",
            "lead",
            "price",
            "spec",
            "statement",
            "title",
            "title-lg",
          ],
        },
      ],
      z: [{ z: ["popover"] }],
    },
  },
} satisfies ConfigExtension
