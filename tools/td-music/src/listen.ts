// The page to listen to Tower Defence's music without the game: one file with both songs inside it, played as the game
// plays them, round and round, with its own fade from one to the other. And a button to hear where each goes round.
import { TD_MUSIC, TD_MUSIC_LATE, type TdMoment } from "../../../packages/protocol/src/towerDefence/music.ts";

const WORDS: Record<TdMoment, string> = { walk: "Creatures walk", boss: "A boss comes" };

/** `read` gives a song's MP3. */
export function listenPage(read: (moment: TdMoment) => Uint8Array): string {
  const moments = Object.keys(TD_MUSIC) as TdMoment[];
  const tracks = moments.map((id) => ({ id, ...TD_MUSIC[id], mp3: Buffer.from(read(id)).toString("base64") }));
  const card = (moment: TdMoment) => {
    const { from, loop } = TD_MUSIC[moment];
    const button = (at: "start" | "turn", title: string, words: string) =>
      `<button data-track="${moment}" data-at="${at}" aria-pressed="false"><b>${title}</b><small>${words}</small><i></i></button>`;
    return `<section><h2>${WORDS[moment]}</h2>${button("start", "Play", `${Math.round(from)} s to begin with, then ${Math.round(loop)} s round and round`)}${button("turn", "Hear it go round", "From 5 s before the loop starts again")}</section>`;
  };
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tower Defence's music</title>
<style>
:root{color-scheme:light dark;--line:color-mix(in srgb,CanvasText 16%,transparent);--soft:color-mix(in srgb,CanvasText 62%,transparent);--on:#c77d0a}
*{box-sizing:border-box}
body{font:16px/1.5 system-ui,sans-serif;max-width:960px;margin:0 auto;padding:40px 20px 110px}
h1{margin:0 0 4px;font-size:30px}h1+p{color:var(--soft);margin:0 0 16px}
main{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));margin-top:28px}
section{border:1px solid var(--line);border-radius:14px;padding:18px}
h2{margin:0;font-size:20px}
button{font:inherit;color:inherit;text-align:left;cursor:pointer;display:block;width:100%;position:relative;overflow:hidden;
background:color-mix(in srgb,CanvasText 5%,transparent);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-top:10px}
button:hover{border-color:var(--on)}:focus-visible{outline:3px solid var(--on);outline-offset:2px}
button b,button small{display:block}button small{color:var(--soft)}
button b::before{content:"▶";display:inline-block;width:1.5em;font-size:.85em}
button[aria-pressed=true]{border-color:var(--on);background:color-mix(in srgb,var(--on) 18%,transparent)}
button[aria-pressed=true] b::before{content:"■"}
button i{position:absolute;inset:auto auto 0 0;height:3px;width:0;background:var(--on)}
footer{position:fixed;inset:auto 0 0;background:Canvas;border-top:1px solid var(--line);padding:14px 20px;display:flex;gap:14px;justify-content:center;align-items:center}
input{width:min(320px,50vw);accent-color:var(--on)}
</style>
<h1>Tower Defence's music</h1>
<p>Press one while the other plays: it changes over as it does in the game.</p>
<main>${moments.map(card).join("\n")}</main>
<footer><label for="volume">Volume</label><input id="volume" type="range" min="0" max="1" step="0.01" value="0.5"></footer>
<script>
const LATE=${TD_MUSIC_LATE},TRACKS=${JSON.stringify(tracks)};
let context,out,playing=null,wanted=null;const buffers={};
const volume=document.querySelector("#volume"),buttons=[...document.querySelectorAll("[data-track]")];
function ready(){if(!context){context=new AudioContext();out=context.createGain();out.gain.value=volume.value;out.connect(context.destination)}context.resume()}
volume.oninput=()=>{if(out)out.gain.value=volume.value};
function stop(){if(!playing)return;const{source,gain}=playing,now=context.currentTime;gain.gain.setValueAtTime(gain.gain.value,now);gain.gain.linearRampToValueAtTime(0,now+(wanted?2.4:.3));source.stop(now+2.5);playing=null}
async function play(button){
  ready();const id=button.dataset.track;wanted=playing?.button===button?null:button;show();
  if(!wanted)return stop();
  const track=TRACKS.find((each)=>each.id===id);
  buffers[id]??=context.decodeAudioData(Uint8Array.from(atob(track.mp3),(c)=>c.charCodeAt(0)).buffer);
  const buffer=await buffers[id];if(wanted!==button)return;
  stop();const source=context.createBufferSource(),gain=context.createGain(),end=track.from+track.loop,at=button.dataset.at==="turn"?end-5:0;
  Object.assign(source,{buffer,loop:true,loopStart:track.from+LATE,loopEnd:end+LATE});
  gain.gain.value=0;gain.gain.linearRampToValueAtTime(1,context.currentTime+.12);
  source.connect(gain).connect(out);source.start(0,at);playing={button,source,gain,track,at,since:context.currentTime};
}
function spot(){const{track,at,since}=playing,end=track.from+track.loop,now=at+context.currentTime-since;return(now<end?now:track.from+(now-end)%track.loop)/end}
function show(){for(const each of buttons)each.setAttribute("aria-pressed",String(each===wanted))}
for(const each of buttons)each.onclick=()=>play(each);
(function bar(){for(const each of buttons)each.lastChild.style.width=playing?.button===each?spot()*100+"%":"0";requestAnimationFrame(bar)})();
</script>
</html>
`;
}
