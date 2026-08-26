import './noir-map.css';

/* NOIR / MAP — four WOLVEX room colors as a rotating 3D carousel.
   Each card routes straight into its matching room (#/room/<slug>),
   same slugs Rooms.jsx already uses (see ORDER/colors in Rooms.jsx). */
const ROOMS = [
    { slug: 'black', label: 'BLACK', note: 'THE AFTER HOURS', color: '214, 214, 220' },
    { slug: 'gold', label: 'GOLD', note: 'THE INNER CIRCLE', color: '217, 184, 108' },
    { slug: 'white', label: 'WHITE', note: 'THE OPEN ROOM', color: '248, 248, 246' },
    { slug: 'baby-blue', label: 'BABY BLUE', note: 'THE SOFT SIGNAL', color: '159, 223, 255' },
];

function cardMarkup(room, index) {
    return `<button type="button" class="noir-map-card" data-map-room="${room.slug}" style="--index:${index};--color-card:${room.color};" aria-label="Open ${room.label} room"><span class="noir-map-img" aria-hidden="true"><span class="noir-map-card-number">0${index + 1}</span><span class="noir-map-card-orbit" aria-hidden="true"></span></span><span class="noir-map-card-copy"><span class="noir-map-card-label">${room.label}</span><span class="noir-map-card-note">${room.note}</span></span></button>`;
}

export function renderMap(host) {
    if (!host) return;
    host.dataset.noirMap = 'true';
    host.innerHTML = '<div class="noir-map"><div class="noir-map-head"><p class="noir-map-kicker">NOIR / MAP <span class="noir-map-kicker-count">04 ROOMS</span></p><h2 class="noir-map-title">Choose your <em>room.</em></h2><p class="noir-map-lead">Four identities, four rooms. Pick the color that matches you and step inside.</p></div>' +
        `<div class="noir-map-wrapper"><span class="noir-map-orbit-line orbit-line-one" aria-hidden="true"></span><span class="noir-map-orbit-line orbit-line-two" aria-hidden="true"></span><span class="noir-map-orbit-dot" aria-hidden="true"></span><div class="noir-map-inner" style="--quantity:${ROOMS.length};">${ROOMS.map(cardMarkup).join('')}</div><button type="button" class="noir-map-pause" aria-label="Pause room rotation" aria-pressed="false"><span class="noir-map-pause-icon">Ⅱ</span><span class="noir-map-pause-text">PAUSE MOTION</span></button></div>` +
        '<div class="noir-map-foot"><span>NOIR</span><span class="noir-map-foot-line"></span><span>WOLVEX &middot; MAP</span></div></div>';

    const inner = host.querySelector('.noir-map-inner');
    const pause = host.querySelector('.noir-map-pause');
    pause.addEventListener('click', () => {
        const paused = inner.classList.toggle('is-paused');
        pause.setAttribute('aria-pressed', String(paused));
        pause.setAttribute('aria-label', paused ? 'Resume room rotation' : 'Pause room rotation');
        pause.querySelector('.noir-map-pause-icon').textContent = paused ? '▶' : 'Ⅱ';
        pause.querySelector('.noir-map-pause-text').textContent = paused ? 'RESUME MOTION' : 'PAUSE MOTION';
    });

    host.querySelector('.noir-map-wrapper').addEventListener('pointermove', (event) => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 12;
        const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * -8;
        inner.style.setProperty('--tilt-x', `${y}deg`);
        inner.style.setProperty('--tilt-y', `${x}deg`);
    });
    host.querySelector('.noir-map-wrapper').addEventListener('pointerleave', () => {
        inner.style.setProperty('--tilt-x', '0deg');
        inner.style.setProperty('--tilt-y', '0deg');
    });

    for (const button of host.querySelectorAll('[data-map-room]')) {
        button.addEventListener('click', () => {
            window.location.hash = `#/room/${encodeURIComponent(button.dataset.mapRoom)}`;
        });
    }
}

export function clearMap(host) {
    if (!host) return;
    delete host.dataset.noirMap;
}