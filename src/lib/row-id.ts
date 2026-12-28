const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;

/** An id from the browser becomes part of a key, so nothing but a plain UUID may pass. */
export const isRowId = (id: unknown): id is string => typeof id === "string" && UUID.test(id);

export const BAD_ROW_ID = "Something went wrong. Try again.";
