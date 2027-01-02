// A file's fingerprint, and the error for one that isn't what the server's file list says.
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

export class IntegrityError extends Error {
  override name = "IntegrityError";
}

/**
 * A file's SHA-256 in hex. Browsers give Web Crypto only to secure pages (HTTPS or localhost); Nostalgia Server's Docker
 * image serves its play page over plain HTTP, so on another address the hash is worked out in JavaScript instead.
 */
export async function sha256Hex(data: Uint8Array, subtle = globalThis.crypto?.subtle): Promise<string> {
  if (!subtle) return bytesToHex(sha256(data));
  const digest = await subtle.digest("SHA-256", data as Uint8Array<ArrayBuffer>);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
