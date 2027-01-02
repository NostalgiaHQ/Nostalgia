// Where the game's camera is and which way it faces, from the client module: the Half-Life SDK's view code keeps the
// last frame's view origin and angles in two globals (v_origin, v_angles; vec3_t, three floats each). The HUD's radar
// turns and moves with them.
import { type EngineRuntime, heap, symbol } from "./runtime";

export type View = {
  /** World position, in game units. */
  x: number;
  y: number;
  z: number;
  /** Degrees, counterclockwise from the world's +x axis, as the game keeps it (angles[1]). */
  yaw: number;
};
/** The view with its tilt. */
export type Eye = View & {
  /** Degrees below the horizon (angles[0]). */
  pitch: number;
};

/** Reads the view from the two vectors. Pure, so it is tested on a made-up memory. */
export function readView(bytes: Uint8Array, originAt: number, anglesAt: number): Eye {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    x: view.getFloat32(originAt, true),
    y: view.getFloat32(originAt + 4, true),
    z: view.getFloat32(originAt + 8, true),
    yaw: view.getFloat32(anglesAt + 4, true),
    pitch: view.getFloat32(anglesAt, true),
  };
}

export type ViewSource = { read(): Eye };

export function viewSource(rt: EngineRuntime): ViewSource | undefined {
  const originAt = symbol(rt, "v_origin");
  const anglesAt = symbol(rt, "v_angles");
  if (!originAt || !anglesAt) return undefined;
  return { read: () => readView(heap(rt), originAt, anglesAt) };
}
