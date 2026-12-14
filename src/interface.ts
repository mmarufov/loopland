const icons = {
  draw: '<path d="m4 15 12-12a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1 1-6Zm10-10 5 5M4 15l5 5"/>',
  share: '<path d="M6 18 19 5M6 5h13v13"/>',
  sound: '<path d="M10.5 4 5 9H2v6h3l5.5 5zM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  mute: '<path d="M10.5 4 5 9H2v6h3l5.5 5zM16 10l5 5m0-5-5 5"/>',
  camera:
    '<path d="M7 7 9 4h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.7"/>',
  save: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  home: '<path d="m3 8 9-5 9 5-9 5zm0 0v9l9 5 9-5V8m-9 5v9"/>',
  play: '<path fill="currentColor" d="m6 4 14 8-14 8z"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  exit: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="3"/><path d="M15 5a2 2 0 0 0-2-2H6a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2"/>',
  Infinity:
    '<path d="M12 12C9 8 8 6.5 5.5 6.5c-6 0-6 11 0 11 5 0 8-11 13-11 6 0 6 11 0 11-2.5 0-3.5-1.5-6.5-5.5Z"/>',
  Heart: '<path d="M12 21C10 19.6 2 14.1 2 8.7 2 3 9 1.5 12 6.6 15 1.5 22 3 22 8.7 22 14.1 14 19.6 12 21Z"/>',
  Star: '<path d="m12 2 3.3 6.4 6.9 1-5 5 1.2 6.9-6.4-3.2-6.4 3.2 1.2-6.9-5-5 6.9-1Z"/>',
  Flower: '<path d="M12 6C10-1 1 2 5 9c-7 0-5 11 3 8-1 7 10 7 8 0 7 3 11-7 3-8 4-7-6-10-7-3Z"/>',
  info: '<circle cx="12" cy="12" r="9.4"/><path d="M12 11v5m0-9v.1"/>',
}
export const presets = ['Infinity', 'Heart', 'Star', 'Flower'] as const
export function icon(name: keyof typeof icons, size = 22) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" stroke-width="2.3" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" fill="none">${icons[name]}</svg>`
}
export const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string, svg: keyof typeof icons, label: string, body = '') =>
  `<button id="${id}" title="${label}" aria-label="${label}">${icon(svg)}${body}</button>`
export function mount() {
  el('app').insertAdjacentHTML(
    'beforeend',
    `
    <canvas id="ink"></canvas>
    <header>
      <div class="brand"><img src="/loop.svg" alt="">Loopland</div>
      <nav>
        ${button('sound', 'mute', 'Turn on sound')}
        ${button('help', 'info', 'How to play')}
        ${button('save', 'save', 'Download')}
        ${button('share', 'share', 'Share your track', '<span>Share</span>')}
      </nav>
    </header>
    <aside id="zoom">${button('plus', 'plus', 'Zoom in')}${button('home', 'home', 'Reset view')}${button('minus', 'minus', 'Zoom out')}</aside>
    <div id="toolbar" class="tray">
      <div class="presets">${presets.map((p, i) => button('route' + i, p, p + ' track')).join('')}</div>
      <i></i>
      <button id="draw">${icon('draw', 21)} Draw<span> track</span></button>
      <button id="ride" class="red">${icon('play', 18)} Ride</button>
    </div>
    <div id="drawing" class="tray">
      ${icon('draw', 21)} <strong>Draw one continuous line</strong><i></i>
      <button id="cancel">Cancel</button>
    </div>
    <div id="riding" class="tray">
      <button id="pause" aria-label="Pause">${icon('pause', 18)}</button>
      <button id="speed">1×</button><i></i>
      <button id="view">${icon('camera', 22)}<span>Front seat</span></button>
      <button id="stop" class="red">${icon('exit', 17)} Exit</button>
    </div>
    <div id="telemetry"><strong id="velocity">0</strong> km/h</div>
    <div id="toast" role="status"></div>
    <dialog id="instructions">
      ${button('closeHelp', 'exit', 'Close')}
      <h2>Ride your drawing</h2>
      <p>Choose <b>Draw track</b> and draw a single line across the island. End near your starting point to make a loop.</p>
      <p>Lift your finger to build. Drag to look around the park, scroll to zoom, or press <b>Ride</b> for a seat on the train.</p>
      <p>On board, tap the camera to change seats. Space pauses the ride. Escape takes you back.</p>
    </dialog>
    <dialog id="files">
      ${button('closeFiles', 'exit', 'Close')}
      <h2>Take it home</h2>
      <button class="option" id="still">Island photo <small>PNG</small></button>
      <button class="option" id="video">Ride video <small>MP4 · 12 sec</small></button>
      <p id="status" role="status"></p>
    </dialog>
    <dialog id="link">
      ${button('closeShare', 'exit', 'Close')}
      <h2>Share your ride</h2>
      <p id="note"></p>
      <input id="url" readonly aria-label="Link to your track">
      <button id="copy" class="red">${icon('copy', 18)} Copy link</button>
    </dialog>
  `,
  )
}
