// How a page sends the container a game file: in parts, each a call of its own (web/http.ts takes them).

/** Where the parts go, under the container's root. */
export const UPLOAD_PATH = '/api/upload'

/**
 * The most bytes a part has. A reverse proxy in front of the container may refuse bodies over 1 MiB, as nginx does
 * unless told otherwise.
 */
export const UPLOAD_PART = 960 * 1024
