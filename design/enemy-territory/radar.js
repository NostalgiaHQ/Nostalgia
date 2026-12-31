// The live view of the round map (the moment "Far goal"): turns you around and walks you to the wall, on the stage and three times as large
// below it, so that one sees how the map points to an objective beyond it. &t=0.3 stops it at a share of the round.
"use strict";

{
  const WALL = MATCH.objectives.find((o) => o.id === "wall").at;
  const START = 90; // metres from the wall
  const END = 14;
  const ROUND = 15; // seconds
  // From the wall towards the Allied camp, where one comes from.
  const [dx, dy] = [17 - WALL[0], 91 - WALL[1]];
  const long = Math.hypot(dx, dy);
  const place = (metres) => [WALL[0] + (dx / long) * metres, WALL[1] + (dy / long) * metres];
  const toWall = bearing(WALL, place(START), 0);

  const soft = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
  /** A round: once around on the spot, then to the wall, a moment there. */
  const round = (t) => ({
    turn: 360 * soft(t / 0.48) + 14 * Math.sin(((t - 0.5) / 0.42) * Math.PI * 2) * (t > 0.5 && t < 0.92 ? 1 : 0),
    metres: START + (END - START) * soft((t - 0.5) / 0.42),
  });

  const SIDES = ["straight ahead", "ahead to the right", "to the right", "behind you to the right", "behind you", "behind you to the left", "to the left", "ahead to the left"];
  let state = { turn: 0, metres: START };
  let playing = 0;
  let began = 0;

  function show() {
    const heading = (toWall + state.turn + 720) % 360;
    const at = place(state.metres);
    const map = radarMap(at, heading, $("radar-metres").checked);
    for (const el of document.querySelectorAll("#stage .map, #radar-large .map")) el.outerHTML = map;
    const off = (((-state.turn % 360) + 360) % 360) / 45;
    $("radar-say").textContent = `The wall is ${Math.round(state.metres)} m away, ${SIDES[Math.round(off) % 8]}.`;
    $("radar-turn").value = String(((state.turn % 360) + 360) % 360);
    $("radar-away").value = String(state.metres);
  }

  function play(on) {
    cancelAnimationFrame(playing);
    playing = 0;
    $("radar-play").textContent = on ? "Stop" : "Play";
    if (!on) return;
    began = performance.now();
    const step = (now) => {
      state = round((((now - began) / 1000) % ROUND) / ROUND);
      show();
      playing = requestAnimationFrame(step);
    };
    playing = requestAnimationFrame(step);
  }

  /** Called by the shell after each drawing: starts or ends the live view. */
  window.radarView = (v) => {
    const on = v.moment === "far";
    $("radar").hidden = !on;
    play(false);
    if (!on) return;
    $("radar-large").innerHTML = '<div class="map"></div>';
    if (v.t !== null) state = round(v.t);
    show();
    if (v.t === null && !matchMedia("(prefers-reduced-motion: reduce)").matches) play(true);
  };

  $("radar-play").onclick = () => play(!playing);
  $("radar-metres").onchange = show;
  for (const [id, key] of [["radar-turn", "turn"], ["radar-away", "metres"]])
    $(id).oninput = (e) => {
      play(false);
      state = { ...state, [key]: Number(e.target.value) };
      show();
    };
}
