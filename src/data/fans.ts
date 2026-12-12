import type { FanProfile } from "@/domain/types";

/** Profiluri inventate, până când apar conturile (Pasul 2). */
export const DEMO_FANS: [FanProfile, ...FanProfile[]] = [
  {
    id: "ilinca",
    name: "Ilinca",
    taste: {
      "arctic-monkeys": 1, "robin-and-the-backstabbers": 0.8, alternosfera: 0.7,
      "fontaines-dc": 0.6, "limp-bizkit": 0.3, subcarpati: 0.3,
    },
  },
  {
    id: "denis",
    name: "Denis",
    taste: {
      "florin-salam": 1, "tzanca-uraganu": 0.9, babasha: 0.7, ian: 0.6, azteca: 0.4,
    },
  },
  {
    id: "radu",
    name: "Radu",
    taste: {
      "charlotte-de-witte": 1, "boris-brejcha": 0.9, "amelie-lens": 0.7, noisia: 0.4,
    },
  },
  {
    id: "tudor",
    name: "Tudor",
    taste: {
      metallica: 1, coma: 0.8, jinjer: 0.6, korn: 0.5, "guns-n-roses": 0.5,
    },
  },
  {
    id: "mara",
    name: "Mara",
    taste: { "erykah-badu": 1, "robert-glasper": 0.9, "kamasi-washington": 0.6, deliric: 0.4 },
  },
];
