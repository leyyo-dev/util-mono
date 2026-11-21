// leyyo-define:literal
const ITEMS = [
  'integer',
  'hex',
  'letter',
  'lower',
  'upper',
  'base36',
  'base62',
  'uuid',
  'custom',
] as const;
/** The alphabet a cloak writes its masked ids with. */
export type CloakKind = (typeof ITEMS)[number];
/** Every `CloakKind`. */
export const CloakKindItems: readonly [CloakKind, ...CloakKind[]] = ITEMS;
