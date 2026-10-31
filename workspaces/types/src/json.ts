/** A JSON value that holds no other value. */
export type JsonPrimitive = string | number | boolean | null;

/** A JSON array. */
export type JsonArray = JsonValue[];

/** A JSON object; a property may be absent. */
export type JsonObject = { [K in string]?: JsonValue };

/** Any JSON value: what `JSON.parse` gives and `JSON.stringify` takes without loss. */
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;
