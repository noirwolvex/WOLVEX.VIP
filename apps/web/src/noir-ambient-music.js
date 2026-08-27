import './noir-ambient-music.css';

/* Generative ambient score. Slow A-flat major pads, pentatonic bells, one sub drone
   and a breath of filtered noise, all synthesised in the browser — so the music is
   endless, never loops and ships no audio asset. The transport lives bottom-left. */

const VOLUME_KEY = 'wolvex:ambient-volume';
const ENABLED_KEY = 'wolvex:ambient-enabled';
const DEFAULT_VOLUME = 0.34;
const STEP = 0.08;
const DUCK = 0.18;
const LOOKAHEAD = 1.6;
const TICK = 400;
const CHORD_SECONDS = 19;
const GESTURES = ['pointerdown', 'keydown', 'touchstart'];

/* MIDI numbers. Every chord is diatonic to A-flat major, so the bell set below
   stays consonant over all four of them. */
const CHORDS = [
  { root: 44, voices: [56, 63, 67, 70] },
  { root: 41, voices: [56, 60, 63, 67] },
  { root: 37, voices: [56, 61, 65, 72] },
  { root: 39, voices: [58, 63, 65, 70] },
];
const BELLS = [68, 70, 72, 75, 77, 80, 82, 84];

let ctx = null;
let master = null;
let buses = null;
let widget = null;
let timer = null;
let suspendTimer = null;
let phase = 'paused';
let playing = false;
let ducked = false;
let chordIndex = 0;
let nextChordAt = 0;
let nextBellAt = 0;
let volume = DEFAULT_VOLUME;
let enabled = true;

const voices = new Set();
const media = new Set();

const hz = (midi) => 440 * (2 ** ((midi - 69) / 12));
const rand = (min, max) => min + Math.random() * (max - min);
const clamp01 = (n) => Math.min(1, Math.max(0, n));

function readState() {
  try {
    const stored = Number.parseFloat(localStorage.getItem(VOLUME_KEY));
    if (Number.isFinite(stored)) volume = clamp01(stored);
    const flag = localStorage.getItem(ENABLED_KEY);
    if (flag !== null) enabled = flag === '1';
  } catch { /* storage blocked: keep the defaults */ }
}

function writeState() {
  try {
    localStorage.setItem(VOLUME_KEY, volume.toFixed(3));
    localStorage.setItem(ENABLED_KEY, enabled ? '1' : '0');
  } catch { /* storage blocked: nothing to persist to */ }
}

/* Impulse response for the room: decaying noise, darkened by a one-pole filter. */
function buildReverb() {
  const len = Math.floor(ctx.sampleRate * 4.6);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = ir.getChannelData(channel);
    let last = 0;
    for (let i = 0; i < len; i += 1) {
      last = (last + 0.42 * (Math.random() * 2 - 1)) / 1.42;
      data[i] = last * 2.6 * ((1 - i / len) ** 2.7);
    }
  }
  const node = ctx.createConvolver();
  node.buffer = ir;
  return node;
}

/* Looping breath. The head is equal-power crossfaded with a continuation of the
   same random walk, so the loop seam stays inaudible. */
function buildAir() {
  const len = Math.floor(ctx.sampleRate * 6);
  const fade = Math.floor(ctx.sampleRate * 0.4);
  const walk = new Float32Array(len + fade);
  let last = 0;
  for (let i = 0; i < walk.length; i += 1) {
    last = (last + 0.018 * (Math.random() * 2 - 1)) / 1.018;
    walk[i] = last * 3.4;
  }
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  data.set(walk.subarray(0, len));
  for (let i = 0; i < fade; i += 1) {
    const t = i / fade;
    data[i] = walk[i] * Math.sqrt(t) + walk[len + i] * Math.sqrt(1 - t);
  }
  return buffer;
}

function makeBus(dry, wet, convolver) {
  const input = ctx.createGain();
  const dryGain = ctx.createGain();
  dryGain.gain.value = dry;
  input.connect(dryGain);
  dryGain.connect(master);
  if (wet > 0) {
    const wetGain = ctx.createGain();
    wetGain.gain.value = wet;
    input.connect(wetGain);
    wetGain.connect(convolver);
  }
  return input;
}

function startAir() {
  const source = ctx.createBufferSource();
  source.buffer = buildAir();
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 620;
  filter.Q.value = 0.6;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.037;
  const depth = ctx.createGain();
  depth.gain.value = 260;
  lfo.connect(depth);
  depth.connect(filter.frequency);
  const gain = ctx.createGain();
  gain.gain.value = 0.06;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(buses.air);
  source.start();
  lfo.start();
}

function build() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return false;
  ctx = new Ctx();
  master = ctx.createGain();
  master.gain.value = 0.0001;
  /* The layers are written with plenty of headroom, so lift the sum after the
     user's fader and leave the limiter as a safety net that rarely engages. */
  const trim = ctx.createGain();
  trim.gain.value = 2.1;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 6;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.01;
  limiter.release.value = 0.4;
  master.connect(trim);
  trim.connect(limiter);
  limiter.connect(ctx.destination);

  const convolver = buildReverb();
  const wet = ctx.createGain();
  wet.gain.value = 0.85;
  convolver.connect(wet);
  wet.connect(master);

  buses = {
    pad: makeBus(0.9, 0.45, convolver),
    bell: makeBus(0.55, 1, convolver),
    sub: makeBus(1, 0.05, convolver),
    air: makeBus(0.5, 0.6, convolver),
  };
  startAir();
  return true;
}

/* Voices register themselves so a pause can hard-stop anything still ringing. */
function track(oscillators, tail) {
  const release = () => {
    voices.delete(voice);
    try { tail.disconnect(); } catch { /* already detached */ }
  };
  const voice = {
    kill() {
      oscillators.forEach((osc) => {
        osc.onended = null;
        try { osc.stop(); } catch { /* already stopped */ }
      });
      release();
    },
  };
  voices.add(voice);
  oscillators[0].onended = release;
  return voice;
}

function pad(freq, at, dur) {
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0.4;
  const panner = ctx.createStereoPanner();
  panner.pan.value = rand(-0.6, 0.6);
  const body = ctx.createOscillator();
  body.type = 'triangle';
  body.frequency.value = freq;
  body.detune.value = -7;
  const shimmer = ctx.createOscillator();
  shimmer.type = 'sine';
  shimmer.frequency.value = freq;
  shimmer.detune.value = 7;

  const blend = ctx.createGain();
  blend.gain.value = 0.6;
  body.connect(gain);
  shimmer.connect(blend);
  blend.connect(gain);
  gain.connect(filter);
  filter.connect(panner);
  panner.connect(buses.pad);

  const attack = dur * 0.45;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(0.075, at + attack);
  gain.gain.linearRampToValueAtTime(0.0001, at + dur);
  filter.frequency.setValueAtTime(760, at);
  filter.frequency.linearRampToValueAtTime(1520, at + attack);
  filter.frequency.linearRampToValueAtTime(700, at + dur);
  body.start(at);
  shimmer.start(at);
  body.stop(at + dur + 0.05);
  shimmer.stop(at + dur + 0.05);
  track([body, shimmer], panner);
}

function drone(freq, at, dur) {
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 140;
  filter.Q.value = 0.5;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  osc.connect(gain);
  gain.connect(filter);
  filter.connect(buses.sub);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(0.085, at + dur * 0.4);
  gain.gain.linearRampToValueAtTime(0.0001, at + dur);
  osc.start(at);
  osc.stop(at + dur + 0.05);
  track([osc], filter);
}

function bell(freq, at, level) {
  const gain = ctx.createGain();
  const panner = ctx.createStereoPanner();
  panner.pan.value = rand(-0.7, 0.7);
  const oscillators = [[1, 1], [2, 0.2], [3.01, 0.06]].map(([mult, mix]) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq * mult;

    const trim = ctx.createGain();
    trim.gain.value = mix;
    osc.connect(trim);
    trim.connect(gain);
    return osc;
  });
  gain.connect(panner);
  panner.connect(buses.bell);
  const decay = rand(4.2, 6.6);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  oscillators.forEach((osc) => {
    osc.start(at);
    osc.stop(at + decay + 0.05);
  });
  track(oscillators, panner);
}

function scheduleChord(at) {
  const chord = CHORDS[chordIndex % CHORDS.length];
  chordIndex += 1;
  const dur = CHORD_SECONDS * 1.55;
  chord.voices.forEach((note) => pad(hz(note), at, dur));
  drone(hz(chord.root), at, dur);
}

function scheduleBell(at) {
  const index = Math.floor(Math.random() * BELLS.length);
  const level = rand(0.04, 0.062);
  bell(hz(BELLS[index]), at, level);
  if (Math.random() < 0.3) {
    const companion = BELLS[Math.min(index + 2, BELLS.length - 1)];
    bell(hz(companion), at + rand(0.45, 0.85), level * 0.6);
  }
}

function tick() {
  refreshDuck();
  const horizon = ctx.currentTime + LOOKAHEAD;
  while (nextChordAt < horizon) {
    scheduleChord(nextChordAt);
    nextChordAt += CHORD_SECONDS;
  }
  while (nextBellAt < horizon) {
    scheduleBell(nextBellAt);
    nextBellAt += rand(2.8, 8.2);
  }
}

function applyGain(seconds) {
  if (!ctx) return;
  const target = playing ? Math.max(volume * (ducked ? DUCK : 1), 0.0001) : 0.0001;
  const now = ctx.currentTime;
  const current = Math.max(master.gain.value, 0.0001);
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(current, now);
  master.gain.linearRampToValueAtTime(target, now + seconds);
}

async function play() {
  if (playing && ctx?.state === 'running') return;
  if (!ctx && !build()) {
    phase = 'blocked';
    render();
    return;
  }
  window.clearTimeout(suspendTimer);
  try { await ctx.resume(); } catch { /* a user gesture is still required */ }
  if (ctx.state !== 'running') {
    phase = 'pending';
    render();
    return;
  }
  playing = true;
  enabled = true;
  phase = 'playing';
  writeState();
  nextChordAt = ctx.currentTime + 0.2;
  nextBellAt = ctx.currentTime + 4.5;
  if (!timer) timer = window.setInterval(tick, TICK);
  tick();
  applyGain(7);
  render();
}

function pause() {
  playing = false;
  enabled = false;
  phase = 'paused';
  writeState();
  applyGain(1.5);
  window.clearInterval(timer);
  timer = null;
  window.clearTimeout(suspendTimer);
  suspendTimer = window.setTimeout(() => {
    if (playing || !ctx) return;
    [...voices].forEach((voice) => voice.kill());
    ctx.suspend().catch(() => {});
  }, 1700);
  render();
}

function setVolume(next, ramp = 0.35) {
  volume = clamp01(Math.round(next * 100) / 100);
  writeState();
  applyGain(ramp);
  render();
}

/* Background music should never fight a video or voice note the user chose to play. */
function refreshDuck() {
  [...media].forEach((el) => {
    if (!el.isConnected || el.paused || el.ended || el.muted || el.volume === 0) media.delete(el);
  });
  const next = media.size > 0;
  if (next === ducked) return;
  ducked = next;
  applyGain(next ? 0.6 : 2.4);
  render();
}

function watchMedia(event) {
  const el = event.target;
  if (!(el instanceof HTMLMediaElement)) return;
  if (event.type === 'playing' || event.type === 'play') {
    if (!el.muted && el.volume > 0) media.add(el);
  } else {
    media.delete(el);
  }
  refreshDuck();
}

const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12 8 5.2Z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7.6" y="5.5" width="3.4" height="13" rx="1.2"/><rect x="13" y="5.5" width="3.4" height="13" rx="1.2"/></svg>';

function statusLabel(percent) {
  if (phase === 'blocked') return 'UNAVAILABLE';
  if (phase === 'pending') return 'TAP TO BEGIN';
  if (!playing) return 'PAUSED';
  if (ducked) return 'LOWERED FOR VIDEO';
  return `PLAYING · ${percent}%`;
}

function render() {
  if (!widget) return;
  const percent = Math.round(volume * 100);
  widget.dataset.state = phase;
  widget.style.setProperty('--nam-level', String(volume));
  const toggle = widget.querySelector('[data-nam-toggle]');
  toggle.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
  toggle.setAttribute('aria-label', playing ? 'Pause background music' : 'Play background music');
  toggle.setAttribute('aria-pressed', playing ? 'true' : 'false');

  const range = widget.querySelector('[data-nam-range]');
  if (document.activeElement !== range) range.value = String(percent);
  range.setAttribute('aria-valuetext', `${percent} percent`);
  widget.querySelector('[data-nam-value]').textContent = `${percent}%`;
  widget.querySelector('[data-nam-status]').textContent = statusLabel(percent);
  widget.querySelector('[data-nam-down]').disabled = volume <= 0;
  widget.querySelector('[data-nam-up]').disabled = volume >= 1;
  widget.querySelector('.nam-orb').setAttribute(
    'aria-label',
    `Background music controls — ${statusLabel(percent).toLowerCase()}`,
  );
}

function mount() {
  if (widget?.isConnected) return;
  widget = document.createElement('aside');
  widget.className = 'noir-ambient';
  widget.dataset.noirAmbient = 'true';
  widget.dataset.state = phase;
  widget.setAttribute('aria-label', 'Background music');
  widget.innerHTML = `
    <button class="nam-orb" type="button" aria-expanded="false" aria-controls="nam-panel">
      <span class="nam-orb-ring" aria-hidden="true"></span>
      <span class="nam-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
    </button>
    <div class="nam-panel" id="nam-panel" role="group" aria-label="Background music controls">
      <div class="nam-head">
        <span class="nam-kicker">WOLVEX / AMBIENCE</span>
        <span class="nam-status" data-nam-status>PAUSED</span>
      </div>
      <p class="nam-title">Nocturne <em>Air</em></p>
      <p class="nam-sub">GENERATIVE · NEVER REPEATS</p>
      <div class="nam-transport">
        <button class="nam-step" type="button" data-nam-down aria-label="Lower volume">−</button>
        <button class="nam-play" type="button" data-nam-toggle aria-label="Play background music"></button>
        <button class="nam-step" type="button" data-nam-up aria-label="Raise volume">+</button>
      </div>
      <label class="nam-vol">
        <span class="nam-vol-label">VOLUME</span>
        <span class="nam-vol-value" data-nam-value>0%</span>
        <input class="nam-range" type="range" min="0" max="100" step="1" data-nam-range aria-label="Music volume">
      </label>
    </div>
  `;

  const orb = widget.querySelector('.nam-orb');
  orb.addEventListener('click', () => {
    const open = widget.dataset.open !== 'true';
    widget.dataset.open = open ? 'true' : 'false';
    orb.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  widget.querySelector('[data-nam-toggle]').addEventListener('click', () => {
    if (playing) pause();
    else void play();
  });
  widget.querySelector('[data-nam-down]').addEventListener('click', () => setVolume(volume - STEP));
  widget.querySelector('[data-nam-up]').addEventListener('click', () => setVolume(volume + STEP));
  widget.querySelector('[data-nam-range]').addEventListener('input', (event) => {
    setVolume(Number(event.target.value) / 100, 0.12);
  });

  document.body.appendChild(widget);
  render();
}

/* Autoplay is gated on a gesture, so the first interaction anywhere lifts the needle. */
function armGesture() {
  const kick = async (event) => {
    if (widget?.contains(event.target)) {
      detach();
      return;
    }
    detach();
    await play();
    if (phase === 'pending') armGesture();
  };
  const detach = () => GESTURES.forEach((type) => window.removeEventListener(type, kick, true));
  GESTURES.forEach((type) => window.addEventListener(type, kick, { capture: true, passive: true }));
}

function boot() {
  readState();
  mount();
  ['play', 'playing', 'pause', 'ended', 'emptied'].forEach((type) => {
    document.addEventListener(type, watchMedia, true);
  });
  if (!enabled) return;
  /* Creating the context before a gesture only earns a console warning, so wait. */
  phase = 'pending';
  render();
  armGesture();
}

/* Small public handle so other modules can steer the music (or tap `output` for a
   visualiser) instead of reaching into the DOM. */
window.NOIR_AMBIENT = {
  play: () => play(),
  pause: () => pause(),
  raise: () => setVolume(volume + STEP),
  lower: () => setVolume(volume - STEP),
  setVolume: (value) => setVolume(clamp01(Number(value) || 0)),
  get output() { return master; },
  state: () => ({
    phase,
    playing,
    ducked,
    volume,
    gain: master ? master.gain.value : 0,
    context: ctx ? ctx.state : 'none',
    voices: voices.size,
  }),
};

window.addEventListener('hashchange', mount);
window.addEventListener('pageshow', mount);

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();
