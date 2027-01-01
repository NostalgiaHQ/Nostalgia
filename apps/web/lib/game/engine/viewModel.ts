// What the game draws in our hands, and where points of the world are on the screen: both asked of the engine through the
// client module's copy of its functions (gEngfuncs, a cl_enginefunc_t of 4-byte pointers; engine/cdll_int.h), so they match
// the frame just drawn, whatever the field of view, the bob and the sway.
import { type EngineRuntime, heap, readCString, symbol } from "./runtime";

/** GetViewModel is the 53rd function, pTriAPI the 83rd entry, and WorldToScreen the 13th of the triangle API's. */
const VIEW_MODEL_AT = 52 * 4;
const TRIANGLES_AT = 82 * 4;
const WORLD_TO_SCREEN_AT = 12 * 4;
/** In cl_entity_t: its four attachments, 12 bytes each, and its model, whose name comes first (common/cl_entity.h). */
export const ATTACHMENTS_AT = 2912;
export const MODEL_AT = 2964;

export type Point = readonly [x: number, y: number, z: number];
/** From -1 to 1, right and up, from the middle of the screen. */
export type OnScreen = { x: number; y: number };

/** The model's four attachments in the world, if it is the one asked for. Pure, so it is tested on a made-up memory. */
export function readAttachments(bytes: Uint8Array, entity: number, model: string): Point[] | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const held = view.getUint32(entity + MODEL_AT, true);
  if (!held || readCString(bytes, held, 64) !== model) return null;
  return [0, 1, 2, 3].map((i) => {
    const at = entity + ATTACHMENTS_AT + 12 * i;
    return [view.getFloat32(at, true), view.getFloat32(at + 4, true), view.getFloat32(at + 8, true)] as const;
  });
}

export type ViewModelSource = {
  /** The four attachments of what is in hand, if it is this model. */
  attachments(model: string): Point[] | null;
  /** Where a point shows; null behind the eye. */
  toScreen(point: Point): OnScreen | null;
};

export function viewModelSource(rt: EngineRuntime): ViewModelSource | undefined {
  const funcs = symbol(rt, "gEngfuncs");
  const scratch = rt.exports.malloc(24);
  if (!funcs || !scratch) return undefined;
  const pointer = (at: number) => new DataView(rt.memory.buffer).getUint32(at, true);
  const call = (slot: number) => (slot ? (rt.table.get(slot) as ((...args: number[]) => number) | null) : null);
  return {
    attachments(model) {
      const entity = call(pointer(funcs + VIEW_MODEL_AT))?.() ?? 0;
      return entity ? readAttachments(heap(rt), entity, model) : null;
    },
    toScreen(point) {
      const triangles = pointer(funcs + TRIANGLES_AT);
      const project = triangles ? call(pointer(triangles + WORLD_TO_SCREEN_AT)) : null;
      if (!project) return null;
      const before = new DataView(rt.memory.buffer);
      point.forEach((value, i) => before.setFloat32(scratch + 4 * i, value, true));
      if (project(scratch, scratch + 12)) return null;
      const after = new DataView(rt.memory.buffer);
      return { x: after.getFloat32(scratch + 12, true), y: after.getFloat32(scratch + 16, true) };
    },
  };
}
