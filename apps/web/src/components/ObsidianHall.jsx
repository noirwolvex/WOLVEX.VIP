import React, { useCallback, useEffect, useRef, useState } from 'react';
import './obsidian-hall.css';

/* VIRTUAL GALLERY TOUR — Walk the Obsidian Hall.
   A scroll-driven virtual camera moving through a CSS-3D exhibition space.

   Why no three.js: this app is React + Vite with hand-written CSS, and the hall
   is embedded inside the dashboard column. Eight textured planes, a floor, a
   ceiling and two walls in a `perspective` scene give real depth for ~0 KB of
   dependencies and no WebGL context fighting the rest of the page.

   Why the stage is pinned in JS instead of `position:sticky`: `.dashboard-shell`
   is `overflow:hidden`, which makes it the nearest scrollport — sticky children
   would never stick. So the stage is switched between absolute/fixed by hand,
   and every measurement comes from getBoundingClientRect (viewport space), which
   is correct no matter which ancestor ends up scrolling. */

const TRAVEL = 9500;   // world units the camera covers across the whole walk
const FOCAL = 900;     // distance in front of the camera that reads as "viewing"

const ARTWORKS = [
  { id: 'signal-bloom', title: 'Signal Bloom', artist: 'Mireille Vance', year: '2023',
    collection: 'Afterlight · I', light: 'crimson', x: -660, y: 10, z: -1150, ry: 15, w: 470, h: 600 },
  { id: 'luminous-after-rain', title: 'Luminous After Rain', artist: 'Adeyemi Sol', year: '2022',
    collection: 'West Corridor', light: 'cyan', x: 40, y: -34, z: -2350, ry: 0, w: 760, h: 430 },
  { id: 'warmth-in-grey', title: 'Warmth in Grey', artist: 'Kō Arisawa', year: '2021',
    collection: 'Quiet Rooms', light: 'amber', x: 700, y: 26, z: -3350, ry: -16, w: 520, h: 520 },
  { id: 'velvet-refraction', title: 'Velvet Refraction', artist: 'Noor Bahri', year: '2024',
    collection: 'Prism Studies', light: 'magenta', x: -720, y: -16, z: -4450, ry: 14, w: 430, h: 660 },
  { id: 'nocturne-geometry', title: 'Nocturne Geometry', artist: 'Émile Renaud', year: '2020',
    collection: 'Architecture of Night', light: 'neutral', x: 690, y: -8, z: -5500, ry: -17, w: 600, h: 470 },
  { id: 'amber-silence', title: 'Amber Silence', artist: 'Solveig Dahl', year: '2023',
    collection: 'Long Horizons', light: 'amber', x: -60, y: 22, z: -6550, ry: 2, w: 820, h: 400 },
  { id: 'obsidian-echo', title: 'Obsidian Echo', artist: 'Tarek Meziane', year: '2024',
    collection: 'Hall Commission', light: 'cyan', x: -700, y: 0, z: -7600, ry: 13, w: 500, h: 640 },
  { id: 'chromatic-veil', title: 'Chromatic Veil', artist: 'Lena Kowalczyk', year: '2022',
    collection: 'Veils · IV', light: 'magenta', x: 680, y: 14, z: -8650, ry: -15, w: 560, h: 560 },
];

const ARTISTS = [
  { id: 'vance', name: 'Mireille Vance', where: 'Marseille · FR', works: '24 works',
    note: 'Paints with photographic light. Every surface holds one moment of bloom and refuses the next.' },
  { id: 'arisawa', name: 'Kō Arisawa', where: 'Kanazawa · JP', works: '18 works',
    note: 'Works only in greys, and spends years finding the warmth already living inside them.' },
  { id: 'meziane', name: 'Tarek Meziane', where: 'Algiers · DZ', works: '31 works',
    note: 'Builds depth out of absence — black on black, echo on echo, until the room answers back.' },
];
const ARCHIVE = [
  { year: '2024', title: 'Obsidian Echo', artist: 'Tarek Meziane', medium: 'Pigment on panel', state: 'On view' },
  { year: '2024', title: 'Velvet Refraction', artist: 'Noor Bahri', medium: 'Light installation', state: 'On view' },
  { year: '2023', title: 'Signal Bloom', artist: 'Mireille Vance', medium: 'Archival print', state: 'On view' },
  { year: '2023', title: 'Amber Silence', artist: 'Solveig Dahl', medium: 'Wax, linen', state: 'On view' },
  { year: '2022', title: 'Chromatic Veil', artist: 'Lena Kowalczyk', medium: 'Layered glass', state: 'Reserved' },
  { year: '2021', title: 'Warmth in Grey', artist: 'Kō Arisawa', medium: 'Oil, graphite', state: 'Private collection' },
  { year: '2020', title: 'Nocturne Geometry', artist: 'Émile Renaud', medium: 'Ink on linen', state: 'Archived' },
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const pad = (n) => String(n).padStart(2, '0');
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* The dashboard topbar is sticky, so the pinned stage starts below it instead of
   covering the app chrome. Measured every frame — it changes with breakpoint. */
function chromeTop() {
  const bar = document.querySelector('.dashboard-topbar');
  if (!bar) return 0;
  const rect = bar.getBoundingClientRect();
  return rect.top <= 1 ? Math.max(0, rect.bottom) : 0;
}
export default function ObsidianHall() {
  const rootRef = useRef(null);
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const camRef = useRef(null);
  const artRefs = useRef([]);
  const artistsRef = useRef(null);
  const archiveRef = useRef(null);
  const exitRef = useRef(null);
  const loadFillRef = useRef(null);
  const loadNumRef = useRef(null);

  const [phase, setPhase] = useState('sealed'); // sealed → opening → open
  const [active, setActive] = useState(0);
  const [ambient, setAmbient] = useState(false);

  const visible = useRef(false);
  const pointer = useRef({ x: 0, y: 0 });
  const smooth = useRef({ z: 0, x: 0, y: 0 });
  const pinned = useRef({ mode: '', h: 0, left: 0, width: 0, span: 0, chrome: -1 });
  const bestRef = useRef(-1);
  const audioRef = useRef(null);

  /* ── Loading room: only starts when the visitor actually reaches the hall,
        because this is a module inside a page, not the page itself. ───────── */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    if (reduceMotion()) { setPhase('open'); return undefined; }

    let raf = 0;
    let cancelled = false;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      setPhase('opening');
      const start = performance.now();
      const tick = (now) => {
        if (cancelled) return;
        const t = clamp((now - start) / 1600, 0, 1);
        const eased = 1 - (1 - t) ** 3;
        if (loadFillRef.current) loadFillRef.current.style.transform = `scaleX(${eased})`;
        if (loadNumRef.current) loadNumRef.current.textContent = `${pad(Math.round(eased * 100))}%`;
        if (t < 1) raf = requestAnimationFrame(tick);
        else setPhase('open');
      };
      raf = requestAnimationFrame(tick);
      // Not a threshold: the hall is many viewports tall, so a ratio could never
      // be reached. This fires when the entrance crosses the middle of the view.
    }, { threshold: 0, rootMargin: '-30% 0px -30% 0px' });

    io.observe(root);
    return () => { cancelled = true; io.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  /* ── Curation: lateral spread and plane size shrink with the width of the
        column the hall actually occupies — not the viewport, because this is a
        module inside a dashboard content column that is narrower than the page.
        `data-size` carries that decision into CSS, since a container query
        would make this element a containing block and break the fixed pin. ── */
  useEffect(() => {
    const applyLayout = () => {
      const root = rootRef.current;
      if (!root) return;
      const cw = root.clientWidth || window.innerWidth;
      const narrow = cw < 620;
      const mid = cw < 1060;
      root.dataset.size = narrow ? 'sm' : mid ? 'md' : 'lg';
      const spread = narrow ? 0.32 : mid ? 0.74 : 1;
      const size = narrow ? 0.62 : mid ? 0.86 : 1;
      ARTWORKS.forEach((a, i) => {
        const el = artRefs.current[i];
        if (!el) return;
        // The wall label hangs on the corridor-facing side of each piece, so it
        // never lands on top of the fixed metadata in the lower right.
        el.dataset.side = a.x >= 0 ? 'left' : 'right';
        el.style.setProperty('--tx', `${Math.round(a.x * spread)}px`);
        el.style.setProperty('--ty', `${a.y}px`);
        el.style.setProperty('--tz', `${a.z}px`);
        el.style.setProperty('--ry', `${(narrow ? a.ry * 0.35 : a.ry).toFixed(2)}deg`);
        el.style.setProperty('--w', `${Math.round(a.w * size)}px`);
        el.style.setProperty('--h', `${Math.round(a.h * size)}px`);
      });
    };
    applyLayout();
    let raf = 0;
    const onResize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(applyLayout); };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); cancelAnimationFrame(raf); };
  }, []);

  /* ── The walk. One rAF loop owns the pin, the camera and every plane. ───── */
  useEffect(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    if (!root || !track || reduceMotion()) return undefined;

    let raf = 0;
    const io = new IntersectionObserver((entries) => {
      const now = entries.some((e) => e.isIntersecting);
      if (now && !visible.current) { visible.current = true; raf = requestAnimationFrame(step); }
      if (!now) { visible.current = false; cancelAnimationFrame(raf); }
    }, { rootMargin: '25% 0px 25% 0px' });

    function step(now) {
      if (!visible.current) return;
      raf = requestAnimationFrame(step);
      const stage = stageRef.current;
      const cam = camRef.current;
      if (!stage || !cam) return;

      const chrome = chromeTop();
      const stageH = Math.max(430, window.innerHeight - chrome);
      const rect = track.getBoundingClientRect();
      const span = Math.max(1, rect.height - stageH);
      const raw = (chrome - rect.top) / span;
      const p = clamp(raw, 0, 1);
      const mode = raw <= 0 ? 'before' : raw >= 1 ? 'after' : 'pinned';
      // Pin: swap between absolute (outside the walk) and fixed (inside it).
      const pin = pinned.current;
      const moved = mode === 'pinned'
        && (Math.abs(rect.left - pin.left) > 0.5 || Math.abs(rect.width - pin.width) > 0.5);
      if (mode !== pin.mode || stageH !== pin.h || chrome !== pin.chrome || moved
        || (mode === 'after' && Math.abs(span - pin.span) > 0.5)) {
        stage.style.height = `${stageH}px`;
        if (mode === 'pinned') {
          stage.style.position = 'fixed';
          stage.style.top = `${chrome}px`;
          stage.style.left = `${rect.left}px`;
          stage.style.width = `${rect.width}px`;
        } else {
          stage.style.position = 'absolute';
          stage.style.top = mode === 'before' ? '0px' : `${span}px`;
          stage.style.left = '0px';
          stage.style.width = '100%';
        }
        root.dataset.pin = mode;
        pinned.current = { mode, h: stageH, left: rect.left, width: rect.width, span, chrome };
      }

      // Camera: scroll sets the target, interpolation supplies the inertia.
      const sm = smooth.current;
      sm.z = lerp(sm.z, p * TRAVEL, 0.085);
      sm.x = lerp(sm.x, pointer.current.x, 0.055);
      sm.y = lerp(sm.y, pointer.current.y, 0.055);
      const t = now / 1000;
      const drift = Math.sin(t * 0.19) * 15;          // slow horizontal wander
      const breathe = Math.sin(t * 0.43) * 6;         // barely-there vertical breath
      cam.style.transform = `rotateX(${(sm.y * 1.5 + Math.sin(t * 0.13) * 0.18).toFixed(3)}deg) `
        + `rotateY(${(-sm.x * 2.4 + Math.sin(t * 0.11) * 0.22).toFixed(3)}deg) `
        + `translate3d(${(-sm.x * 34 + drift).toFixed(2)}px, ${(-sm.y * 18 + breathe).toFixed(2)}px, ${sm.z.toFixed(2)}px)`;

      // Planes: depth fade, fog, focus. Everything else is CSS reading these vars.
      let bestI = -1;
      let bestF = -1;
      for (let i = 0; i < ARTWORKS.length; i += 1) {
        const el = artRefs.current[i];
        if (!el) continue;
        const d = -ARTWORKS[i].z - sm.z;
        if (d < 110 || d > 5400) {
          if (el.dataset.culled !== '1') { el.dataset.culled = '1'; el.style.visibility = 'hidden'; }
          continue;
        }
        if (el.dataset.culled !== '0') { el.dataset.culled = '0'; el.style.visibility = 'visible'; }
        const vis = clamp((d - 170) / 380, 0, 1) * (1 - clamp((d - 3100) / 2100, 0, 1));
        const focus = clamp(1 - Math.abs(d - FOCAL) / 1250, 0, 1);
        const haze = Math.round(clamp((d - 1300) / 2600, 0, 1) * 10) / 10;
        el.style.setProperty('--vis', vis.toFixed(3));
        el.style.setProperty('--focus', focus.toFixed(3));
        if (el.dataset.haze !== String(haze)) { el.dataset.haze = String(haze); el.style.setProperty('--haze', String(haze)); }
        if (d > 200 && focus > bestF) { bestF = focus; bestI = i; }
      }

      root.style.setProperty('--oh-p', p.toFixed(4));
      root.style.setProperty('--oh-focus', Math.max(0, bestF).toFixed(3));
      if (bestI >= 0 && bestF > 0.14 && bestI !== bestRef.current) {
        const prev = artRefs.current[bestRef.current];
        if (prev) prev.classList.remove('is-active');
        const next = artRefs.current[bestI];
        if (next) next.classList.add('is-active');
        bestRef.current = bestI;
        setActive(bestI);
      }
    }

    io.observe(track);
    return () => { io.disconnect(); cancelAnimationFrame(raf); visible.current = false; };
  }, []);
  /* ── Orientation: a whisper of mouse parallax, device tilt only where it is
        offered for free. Never enough to make the room lurch. ─────────────── */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || reduceMotion()) return undefined;
    const fine = window.matchMedia('(pointer: fine)').matches;

    const onMove = (event) => {
      const r = stage.getBoundingClientRect();
      pointer.current.x = clamp(((event.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
      pointer.current.y = clamp(((event.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
    };
    const onLeave = () => { pointer.current.x = 0; pointer.current.y = 0; };
    const onTilt = (event) => {
      if (event.gamma == null || event.beta == null) return;
      pointer.current.x = clamp(event.gamma / 26, -1, 1);
      pointer.current.y = clamp((event.beta - 42) / 30, -1, 1);
    };

    if (fine) {
      stage.addEventListener('pointermove', onMove);
      stage.addEventListener('pointerleave', onLeave);
      return () => {
        stage.removeEventListener('pointermove', onMove);
        stage.removeEventListener('pointerleave', onLeave);
      };
    }
    if (typeof window.DeviceOrientationEvent === 'function'
      && typeof window.DeviceOrientationEvent.requestPermission !== 'function') {
      window.addEventListener('deviceorientation', onTilt);
      return () => window.removeEventListener('deviceorientation', onTilt);
    }
    return undefined;
  }, []);

  useEffect(() => () => { if (audioRef.current) void audioRef.current.ctx.close(); }, []);

  /* Walk to a piece: solve for the scroll offset that parks it at focal depth. */
  const walkTo = useCallback((index) => {
    const track = trackRef.current;
    if (!track) return;
    if (reduceMotion()) {
      artRefs.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const chrome = chromeTop();
    const stageH = Math.max(430, window.innerHeight - chrome);
    const rect = track.getBoundingClientRect();
    const span = Math.max(1, rect.height - stageH);
    const target = clamp((-ARTWORKS[index].z - FOCAL) / TRAVEL, 0, 1);
    window.scrollBy({ top: rect.top - chrome + target * span, behavior: 'smooth' });
  }, []);

  const goTo = useCallback((ref) => {
    ref.current?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  }, []);
  /* Room ambience: filtered noise, built on demand, off until asked for. */
  const toggleAmbient = useCallback(() => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    let node = audioRef.current;
    if (!node) {
      const ctx = new Ctx();
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.1;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 330;
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();
      node = { ctx, gain };
      audioRef.current = node;
    }
    const next = !ambient;
    if (next && node.ctx.state === 'suspended') void node.ctx.resume();
    node.gain.gain.cancelScheduledValues(node.ctx.currentTime);
    node.gain.gain.linearRampToValueAtTime(next ? 0.05 : 0, node.ctx.currentTime + (next ? 2.6 : 1.2));
    setAmbient(next);
  }, [ambient]);

  const current = ARTWORKS[active];
  return (
    <div className="obsidian-hall" data-noir-obsidian-hall="" data-phase={phase} ref={rootRef}>
      <div className="oh-track" ref={trackRef} style={{ '--oh-scenes': ARTWORKS.length }}>
        <div className="oh-stage" ref={stageRef}>
          <span className="oh-ambience" aria-hidden="true" />

          <div className="oh-world">
            <div className="oh-camera" ref={camRef}>
              <span className="oh-floor" aria-hidden="true" />
              <span className="oh-ceiling" aria-hidden="true" />
              <span className="oh-wall oh-wall-left" aria-hidden="true" />
              <span className="oh-wall oh-wall-right" aria-hidden="true" />
              {ARTWORKS.map((art, i) => (
                <article
                  key={art.id}
                  className="oh-art"
                  data-light={art.light}
                  ref={(el) => { artRefs.current[i] = el; }}
                >
                  <span className="oh-art-pool" aria-hidden="true" />
                  <span className="oh-art-frame">
                    <span className="oh-art-canvas" data-art={art.id} aria-hidden="true" />
                    <span className="oh-art-sheen" aria-hidden="true" />
                  </span>
                  <span className="oh-art-plate">
                    <span className="oh-art-no">{pad(i + 1)}</span>
                    <span className="oh-art-title">{art.title}</span>
                    <span className="oh-art-line">{art.artist} · {art.year}</span>
                    <span className="oh-art-collection">{art.collection}</span>
                  </span>
                  <button
                    type="button"
                    className="oh-art-hit"
                    onClick={() => walkTo(i)}
                    aria-label={`Approach ${art.title} by ${art.artist}, ${art.year}`}
                  />
                </article>
              ))}
            </div>
          </div>

          <span className="oh-vignette" aria-hidden="true" />
          <span className="oh-grain" aria-hidden="true" />
          <nav className="oh-nav" aria-label="Obsidian Hall">
            <span className="oh-nav-brand">Atelier Obsidian</span>
            <span className="oh-nav-links">
              <button type="button" onClick={() => walkTo(0)}>Collection</button>
              <button type="button" onClick={() => goTo(artistsRef)}>Artists</button>
              <button type="button" onClick={() => goTo(exitRef)}>About</button>
              <button type="button" onClick={() => goTo(archiveRef)}>Archive</button>
            </span>
            <span className="oh-nav-tools">
              <button
                type="button"
                className="oh-ambient"
                onClick={toggleAmbient}
                aria-pressed={ambient}
              >
                <i aria-hidden="true" />
                {ambient ? 'Ambience on' : 'Ambience off'}
              </button>
              <button type="button" className="oh-explore" onClick={() => walkTo(0)}>Explore</button>
            </span>
          </nav>

          <header className="oh-hero">
            <p className="oh-eyebrow">Virtual gallery tour</p>
            <h2 className="oh-hero-title">Walk the <em>Obsidian Hall</em></h2>
            <p className="oh-hero-hint">Scroll to continue the walk</p>
            <div className="oh-hero-progress">
              <span className="oh-hero-progress-label">Hall progress</span>
              <span className="oh-hero-progress-rail"><i /></span>
            </div>
          </header>

          <aside className="oh-now" aria-live="polite">
            <span className="oh-now-label">Now viewing</span>
            <strong className="oh-now-title" key={current.id}>{current.title}</strong>
            <span className="oh-now-meta">{current.artist} · {current.year}</span>
            <span className="oh-now-collection">{current.collection}</span>
          </aside>

          <div className="oh-rail">
            <span className="oh-rail-label">Hall progress</span>
            <span className="oh-rail-index">{pad(active + 1)}</span>
            <span className="oh-rail-track">
              <i className="oh-rail-fill" />
              {ARTWORKS.map((art, i) => (
                <button
                  key={art.id}
                  type="button"
                  className={`oh-rail-tick${i === active ? ' is-active' : ''}`}
                  style={{ '--at': `${(i / (ARTWORKS.length - 1)) * 100}%` }}
                  onClick={() => walkTo(i)}
                  aria-label={`Walk to ${art.title}`}
                  aria-current={i === active ? 'true' : undefined}
                />
              ))}
            </span>
            <span className="oh-rail-total">{pad(ARTWORKS.length)}</span>
          </div>
          <div className="oh-loader" aria-hidden={phase === 'open' ? 'true' : undefined}>
            <span className="oh-loader-mark">Obsidian Hall</span>
            <span className="oh-loader-note">Initializing exhibition</span>
            <span className="oh-loader-rail"><i ref={loadFillRef} /></span>
            <span className="oh-loader-num" ref={loadNumRef}>00%</span>
          </div>
        </div>
      </div>

      <section className="oh-artists" ref={artistsRef}>
        <p className="oh-eyebrow">Featured artists</p>
        <h2 className="oh-section-title">The Hands Behind the Silence</h2>
        <div className="oh-artist-row">
          {ARTISTS.map((a, i) => (
            <article className="oh-artist" key={a.id}>
              <span className="oh-artist-visual" data-face={a.id} aria-hidden="true" />
              <span className="oh-artist-no">{pad(i + 1)}</span>
              <h3 className="oh-artist-name">{a.name}</h3>
              <p className="oh-artist-note">{a.note}</p>
              <span className="oh-artist-meta"><em>{a.where}</em><i />{a.works}</span>
            </article>
          ))}
        </div>
      </section>

      <section className="oh-archive" ref={archiveRef}>
        <div className="oh-archive-head">
          <p className="oh-eyebrow">Archive · collection</p>
          <h2 className="oh-section-title">Everything the Hall Remembers</h2>
        </div>
        <ul className="oh-archive-list">
          {ARCHIVE.map((row) => (
            <li className="oh-archive-row" key={`${row.year}-${row.title}`}>
              <span className="oh-archive-year">{row.year}</span>
              <span className="oh-archive-title">{row.title}</span>
              <span className="oh-archive-artist">{row.artist}</span>
              <span className="oh-archive-medium">{row.medium}</span>
              <span className="oh-archive-state">{row.state}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="oh-exit" ref={exitRef}>
        <p className="oh-eyebrow">Obsidian Hall</p>
        <h2 className="oh-exit-title">The exhibition continues beyond the frame.</h2>
        <span className="oh-exit-mark">Atelier Obsidian · MMXXVI</span>
      </section>
    </div>
  );
}
