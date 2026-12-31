// The Enemy Territory page when there is no game to join: the server is stopped, the browser can't play, or the device has
// no mouse.
import { NEEDS_MOUSE } from "@/lib/et/tab";
import { OfflineCard, type OfflineProps } from "../shared/OfflineCard";
import { ET_WINDOW } from "./window";

export function EtOffline(props: OfflineProps) {
  // Another try finds no mouse either.
  const device = props.message === NEEDS_MOUSE;
  return (
    <OfflineCard {...props} className={ET_WINDOW} {...(device && { title: "Not on this device", again: false })} />
  );
}
