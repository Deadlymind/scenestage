/** Something the visitor should read. Its text has a translation; other errors do not. */
export class StageError extends Error {
  override name = "StageError";
}
