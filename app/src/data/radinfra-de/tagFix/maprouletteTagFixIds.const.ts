/**
 * Tag fix rules a campaign can name in `maprouletteChallenge.tagFix`.
 * Each id has a rule in `@/server/maproulette/tagFixes.server.ts`.
 */
export const maprouletteTagFixIds = ['traffic_sign'] as const

export type MaprouletteTagFixId = (typeof maprouletteTagFixIds)[number]
