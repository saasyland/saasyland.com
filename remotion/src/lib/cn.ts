import { createCn } from "cn/config"

export const cn = createCn({
  extend: {
    theme: {
      radius: ["card"],
      text: [
        "band-label",
        "band-note",
        "band-readout",
        "band-readout-sm",
        "body",
        "body-sm",
        "figure",
        "label",
        "spec",
        "statement",
        "title",
      ],
    },
  },
})
