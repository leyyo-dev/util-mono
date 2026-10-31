// samet-define:literal
const ITEMS = ['start', 'end'] as const;
/** The start or the end of a unit of time. */
export type TimeEdge = (typeof ITEMS)[number];
/** Every `TimeEdge`. */
export const TimeEdgeItems: readonly [TimeEdge, ...TimeEdge[]] = ITEMS;
