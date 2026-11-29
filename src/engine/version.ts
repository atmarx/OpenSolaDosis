/**
 * The engine that produced a record.  The protocol hash covers the data,
 * not the interpreter: the same hash and inputs can round or stop
 * differently across engine releases, so every record names both.
 * Kept equal to package.json "version" by version.test.ts.
 */
export const ENGINE_VERSION = "0.1.3";
