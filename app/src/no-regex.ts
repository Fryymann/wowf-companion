/**
 * Stands in for `re2js`, which is a sixth of the whole app. Firestore uses it only for text searches in pipeline
 * queries, and this app has none. If one is ever added, remove the alias in vite.config.ts.
 */
export const RE2JS = {
  compile(): never { throw new Error('Firestore text searches are left out of this app. See no-regex.ts.'); },
};
