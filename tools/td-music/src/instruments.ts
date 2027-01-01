// The players: each turns one note into sound. No recording is used anywhere. An instrument that plays wide is asked
// twice for each note, for the left and the right, and sounds a little different each time, as a section does.
import {
  type Chance,
  chance,
  filter,
  hold,
  oscillator,
  RATE,
  samples,
  sound,
  strike,
  type Wave,
  warm,
} from "./synth.ts";

/** `velocity` is how hard, from 0 to 1. It changes the tone too, not only the loudness. */
export type Tone = { hz: number; seconds: number; velocity: number };
export type Instrument = (tone: Tone, random: Chance) => Float32Array;

/** Several of one wave, each a little off the others. */
function section(wave: Wave, count: number, cents: number, random: Chance): (hz: number) => number {
  const voices = Array.from({ length: count }, (_, i) => ({
    play: oscillator(wave, random()),
    off: 2 ** ((cents * ((count > 1 ? (2 * i) / (count - 1) - 1 : 0) + (random() - 0.5) * 0.5)) / 1200),
  }));
  return (hz) => voices.reduce((sum, { play, off }) => sum + play(hz * off), 0) / Math.sqrt(count);
}

/** Strings bounced off with the bow: short, with the wood in it. */
export const spiccato: Instrument = ({ hz, velocity }, random) => {
  const bows = section("saw", 5, 9, random);
  const [tone, wood, dirt] = [filter("low"), filter("band"), filter("band")];
  const long = 0.1 + 12 / hz;
  return sound(long * 5, (t) => {
    const open = 500 + hz * 1.5 + 2600 * velocity * 2 ** (-t / 0.05);
    const string = bows(hz) * strike(t, 0.006, long * 0.6);
    const bow = (random() * 2 - 1) * strike(t, 0.002, 0.014) * 0.5;
    return (tone(string, open, 0.8) + 0.5 * wood(string, 480, 1.2) + 0.35 * dirt(bow, 1700, 1)) * velocity;
  });
};

/** Strings held, for chords behind the rest. */
export const strings: Instrument = ({ hz, seconds, velocity }, random) => {
  const bows = section("saw", 6, 13, random);
  const tone = filter("low");
  const sway = random() * 6;
  return sound(seconds + 0.5, (t) => {
    const loud = hold(t, seconds, 0.22, 0.5);
    return tone(bows(hz * (1 + 0.0025 * Math.sin(t * 31 + sway))), 500 + hz + 900 * velocity * loud, 0.7) * loud;
  });
};

/** Horns, or trombones lower down: the louder, the brighter, and they swell into the note. */
export const brass: Instrument = ({ hz, seconds, velocity }, random) => {
  const count = Math.min(18, Math.floor(6000 / hz));
  const starts = Array.from({ length: count }, () => random());
  const players = [0, 1, 2].map((i) => (i - 1) * 0.0028 + (random() - 0.5) * 0.0014);
  const phases = players.map(() => random());
  return sound(seconds + 0.22, (t) => {
    const loud = hold(t, seconds, 0.07, 0.22) * (0.82 + 0.18 * Math.min(1, t / 0.5));
    // A lip finds the note from just under it.
    const pitch = hz * (1 - 0.012 * 2 ** (-t / 0.018)) * (1 + 0.0022 * Math.sin(t * 32) * Math.min(1, t / 0.6));
    const bright = 0.38 + 0.36 * loud * velocity;
    let out = 0;
    players.forEach((off, p) => {
      phases[p] = (phases[p]! + (pitch * (1 + off)) / RATE) % 1;
      let strength = 1;
      for (let n = 1; n <= count; n++) {
        out += strength * Math.sin(2 * Math.PI * (phases[p]! * n + starts[n - 1]! * 0.15));
        // The bell passes the middle best: a horn's second and third tones are as strong as its first.
        strength *= n < 3 ? 0.95 : bright;
      }
    });
    return out * loud * velocity * 0.25;
  });
};

/** Voices on "ah", far back. */
export const choir: Instrument = ({ hz, seconds, velocity }, random) => {
  const throats = section("saw", 6, 16, random);
  const mouth = [
    { at: 640, ring: 5, loud: 1 },
    { at: 1080, ring: 7, loud: 0.5 },
    { at: 2500, ring: 8, loud: 0.12 },
  ].map((shape) => ({ ...shape, pass: filter("band") }));
  const body = filter("low");
  const sway = random() * 6;
  return sound(seconds + 0.7, (t) => {
    const voice = throats(hz * (1 + 0.005 * Math.sin(t * 29 + sway)));
    const sung = mouth.reduce((sum, { pass, at, ring, loud }) => sum + pass(voice, at, ring) * loud, 0);
    return (sung + 0.5 * body(voice, hz * 1.4, 0.7)) * hold(t, seconds, 0.16, 0.7) * velocity;
  });
};

/** A double bass section, or a low drone. */
export const contrabass: Instrument = ({ hz, seconds, velocity }, random) => {
  const bows = section("saw", 4, 7, random);
  const deep = oscillator("sine");
  const tone = filter("low");
  return sound(seconds + 0.18, (t) => {
    const loud = hold(t, seconds, 0.035, 0.18);
    return (tone(bows(hz), 260 + 500 * velocity * 2 ** (-t / 0.25), 0.8) + 0.5 * deep(hz)) * loud * velocity;
  });
};

/** A large drum: a skin that drops in pitch, and the stick on it. */
export const taiko: Instrument = ({ hz, velocity }, random) => {
  const [skin, second] = [oscillator("sine"), oscillator("sine", 0.3)];
  const [stick, room] = [filter("band"), filter("low")];
  return sound(1.3, (t) => {
    const pitch = hz * (1 + 0.9 * 2 ** (-t / 0.018) + 0.12 * 2 ** (-t / 0.12));
    const beat = skin(pitch) * strike(t, 0.002, 0.13) + 0.35 * second(pitch * 1.59) * strike(t, 0.001, 0.06);
    const noise = random() * 2 - 1;
    const hit = stick(noise * strike(t, 0.001, 0.009), 900 + 900 * velocity, 0.8) * 0.9;
    const air = room(noise * strike(t, 0.004, 0.06), 260, 0.7) * 0.5;
    return warm(beat + hit * velocity + air, 1.3) * velocity;
  });
};

/** A field drum, soft: it only has to push. */
export const snare: Instrument = ({ velocity }, random) => {
  const shell = oscillator("triangle");
  const [wires, top] = [filter("band"), filter("low")];
  return sound(0.35, (t) => {
    const rattle = top(wires(random() * 2 - 1, 1500, 0.5), 4200, 0.6) * strike(t, 0.001, 0.035 + 0.03 * velocity);
    return (rattle + 0.5 * shell(185 * (1 + 0.5 * 2 ** (-t / 0.01))) * strike(t, 0.001, 0.03)) * velocity;
  });
};

/** A cymbal struck softly, dark enough to stay behind gunshots. */
export const cymbal: Instrument = ({ velocity }, random) => {
  const [low, high] = [filter("high"), filter("low")];
  return sound(
    3,
    (t) =>
      high(low(random() * 2 - 1, 1800, 0.6) * strike(t, 0.004, 0.42), 3200 + 3500 * 2 ** (-t / 0.25), 0.6) * velocity,
  );
};

/** A plucked string (Karplus and Strong's way): a burst of noise goes round a loop as long as the note's wave. */
function string(hz: number, seconds: number, bright: number, fade: number, random: Chance): Float32Array {
  const out = new Float32Array(samples(seconds));
  const long = RATE / hz - 0.5;
  const whole = Math.floor(long - 0.1);
  const part = long - whole;
  // What is left of the delay comes from a filter that only delays.
  const slip = (1 - part) / (1 + part);
  const ring = new Float32Array(whole);
  const soft = filter("low");
  let mean = 0;
  for (let i = 0; i < whole; i++) mean += (ring[i] = soft(random() * 2 - 1, bright, 0.7)) / whole;
  for (let i = 0; i < whole; i++) ring[i]! -= mean;
  const keep = 2 ** (-1 / (hz * fade));
  let [last, through, before] = [0, 0, 0];
  for (let i = 0; i < out.length; i++) {
    const at = i % whole;
    const now = ring[at]!;
    out[i] = now;
    const average = 0.5 * (now + last) * keep;
    last = now;
    through = slip * average + before - slip * through;
    before = average;
    ring[at] = through;
  }
  return out;
}

/** An oud: two strings to a note, a short neck, a round body. */
export const oud: Instrument = ({ hz, seconds, velocity }, random) => {
  const bright = 1200 + 2600 * velocity;
  const long = Math.min(1.6, seconds + 0.5);
  const [one, two] = [string(hz, long, bright, 0.22, random), string(hz * 1.0023, long, bright, 0.2, random)];
  const [body, tone] = [filter("band"), filter("low")];
  const nail = filter("band");
  return sound(long, (t, i) => {
    const both = one[i]! + 0.8 * two[i]!;
    const click = nail((random() * 2 - 1) * strike(t, 0.001, 0.004), 1900, 1) * 0.25;
    return (tone(both, 3400, 0.6) + 0.7 * body(both, 240, 1.5) + click) * hold(t, long - 0.2, 0.001, 0.2) * velocity;
  });
};

/** A flute of reed, with the breath in it. */
export const ney: Instrument = ({ hz, seconds, velocity }, random) => {
  const waves = [1, 2, 3, 4].map(() => oscillator("sine", random()));
  const strengths = [1, 0.55, 0.38, 0.14];
  const breath = filter("band");
  return sound(seconds + 0.16, (t) => {
    const loud = hold(t, seconds, 0.06, 0.16);
    const pitch = hz * (1 - 0.02 * 2 ** (-t / 0.03)) * (1 + 0.006 * Math.sin(t * 33) * Math.min(1, t / 0.7));
    const reed = waves.reduce((sum, wave, i) => sum + wave(pitch * (i + 1)) * strengths[i]!, 0);
    return (reed + breath(random() * 2 - 1, hz * 2, 2.5) * (0.22 + 0.5 * 2 ** (-t / 0.03))) * loud * velocity;
  });
};

/** A frame drum struck in the middle: deep. */
export const doum: Instrument = ({ hz, velocity }, random) => {
  const skin = oscillator("sine");
  const [finger, over] = [filter("band"), oscillator("sine")];
  return sound(0.8, (t) => {
    const pitch = hz * (1 + 0.55 * 2 ** (-t / 0.012));
    const thump = finger((random() * 2 - 1) * strike(t, 0.001, 0.008), 600, 0.8) * 0.9;
    return (
      (skin(pitch) * strike(t, 0.002, 0.11) + 0.25 * over(pitch * 2.14) * strike(t, 0.001, 0.05) + thump) * velocity
    );
  });
};

/** A frame drum struck at the rim: dry and short. */
export const tek: Instrument = ({ velocity }, random) => {
  const rings = [390, 655, 930].map((hz) => ({ play: oscillator("sine", random()), hz }));
  const edge = filter("band");
  return sound(0.25, (t) => {
    const rim = rings.reduce((sum, { play, hz }, i) => sum + play(hz) * strike(t, 0.001, 0.028 / (i + 1)), 0) * 0.4;
    return (rim + edge((random() * 2 - 1) * strike(t, 0.001, 0.012), 1900, 0.8)) * velocity;
  });
};

/** Small cymbals in a frame, or a shaker. */
export const jingle: Instrument = ({ velocity }, random) => {
  const [metal, top] = [filter("band"), filter("low")];
  return sound(
    0.16,
    (t) => top(metal((random() * 2 - 1) * strike(t, 0.004, 0.016 + 0.02 * velocity), 6200, 0.9), 9000) * velocity,
  );
};

/** The machine's drum. */
export const kick: Instrument = ({ velocity }, random) => {
  const body = oscillator("sine");
  const tap = filter("band");
  return sound(0.45, (t) => {
    const pitch = 50 + 190 * 2 ** (-t / 0.012) + 30 * 2 ** (-t / 0.05);
    const click = tap((random() * 2 - 1) * strike(t, 0.0005, 0.003), 1700, 0.8) * 0.5;
    return warm(body(pitch) * hold(t, 0.12, 0.001, 0.26) + click, 1.6) * velocity;
  });
};

/** The machine's answer to it: a clap with a drum under it. */
export const clap: Instrument = ({ velocity }, random) => {
  const body = oscillator("sine");
  const [hand, top] = [filter("band"), filter("low")];
  return sound(0.4, (t) => {
    // Three hands, just apart.
    const hands = [0, 0.011, 0.021].reduce((sum, at, i) => {
      return t < at ? sum : sum + strike(t - at, 0.001, i === 2 ? 0.045 : 0.005);
    }, 0);
    const skin = body(175 * (1 + 0.4 * 2 ** (-t / 0.012))) * strike(t, 0.001, 0.045);
    return (top(hand(random() * 2 - 1, 1350, 0.9), 4500, 0.6) * hands + 0.6 * skin) * velocity;
  });
};

/** A bass with its filter shutting after each note. */
const bass =
  (drive: number, open: number): Instrument =>
  ({ hz, seconds, velocity }, random) => {
    const [saw, square, deep] = [section("saw", 2, 6, random), oscillator("square", random()), oscillator("sine")];
    const tone = filter("low");
    return sound(seconds + 0.05, (t) => {
      const cut = 130 + hz + open * velocity * 2 ** (-t / 0.07);
      const voice = tone(saw(hz) + 0.5 * square(hz), cut, 1.3);
      return (warm(voice, drive) * 0.8 + 0.7 * deep(hz)) * hold(t, seconds, 0.004, 0.05) * velocity;
    });
  };
export const machineBass = bass(1.2, 1500);
/** The same, driven until it growls. */
export const growl = bass(4, 2100);

/** Short notes of a synthesizer, for runs of them. */
export const blip: Instrument = ({ hz, velocity }, random) => {
  const waves = [section("square", 2, 7, random), section("saw", 2, 10, random)] as const;
  const tone = filter("low");
  return sound(0.42, (t) => {
    const cut = 350 + hz + 2200 * velocity * 2 ** (-t / 0.045);
    return tone(waves[0](hz) + 0.6 * waves[1](hz), cut, 1.1) * strike(t, 0.003, 0.055) * velocity;
  });
};

/** A synthesizer's voice for a tune: round, with a slow shake. */
export const lead: Instrument = ({ hz, seconds, velocity }, random) => {
  const [flat, saw, deep] = [section("triangle", 2, 5, random), section("saw", 3, 11, random), oscillator("sine")];
  const tone = filter("low");
  return sound(seconds + 0.2, (t) => {
    const pitch = hz * (1 + 0.004 * Math.sin(t * 34) * Math.min(1, t / 0.5));
    const voice = flat(pitch) + 0.55 * saw(pitch) + 0.3 * deep(pitch / 2);
    return (
      tone(voice, 500 + 1.5 * hz + 1300 * velocity * 2 ** (-t / 0.3), 0.9) * hold(t, seconds, 0.012, 0.2) * velocity
    );
  });
};

/** One sound of an instrument by itself, for tests. */
export const alone = (play: Instrument, tone: Tone, seed = 1): Float32Array => play(tone, chance(seed));
