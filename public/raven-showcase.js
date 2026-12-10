/*!
 * Raven showcase mode: add to YOUR OWN deployed sites that are embedded in the Raven portfolio.
 *
 *   <script src="https://YOUR-PORTFOLIO-DOMAIN/raven-showcase.js" async
 *           data-parents="https://YOUR-PORTFOLIO-DOMAIN"></script>
 *
 * Optional: data-speed="240" (pixels per second, default 240) and data-pause="1400" (ms at the bottom).
 *
 * How it stays safe: it does nothing unless the page is inside an iframe, only listens to the window
 * that embeds it, and (when data-parents is set) only to those exact origins. It never touches the
 * parent page. The portfolio only asks it to scroll; the site scrolls itself.
 */
(function () {
  if (window.parent === window) return; // not embedded: do nothing
  var tag = document.currentScript;
  var allowed = ((tag && tag.getAttribute('data-parents')) || '')
    .split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  var SPEED = Number((tag && tag.getAttribute('data-speed')) || 240);
  var PAUSE = Number((tag && tag.getAttribute('data-pause')) || 1400);
  var NS = 'raven-showcase';

  var running = false, raf = 0, last = 0, phase = 'down', holdUntil = 0, y = 0;
  var ret = { from: 0, t: 0, dur: 1800 };
  var rootEl = function () { return document.scrollingElement || document.documentElement; };
  var maxY = function () { return Math.max(0, rootEl().scrollHeight - window.innerHeight); };
  var ease = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
  var tell = function (type) {
    try { window.parent.postMessage({ ns: NS, type: type }, allowed.length === 1 ? allowed[0] : '*'); } catch (e) {}
  };

  function frame(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    var m = maxY();
    if (phase === 'down') {
      y += SPEED * dt;
      if (y >= m) { y = m; phase = 'hold'; holdUntil = now + PAUSE; }
    } else if (phase === 'hold') {
      if (now >= holdUntil) { phase = 'up'; ret.from = y; ret.t = 0; ret.dur = Math.min(2200, Math.max(900, m / 2200 * 1000)); }
    } else if (phase === 'top') {
      if (now >= holdUntil) phase = 'down';
    } else {
      ret.t += dt * 1000;
      var p = Math.min(1, ret.t / ret.dur);
      y = ret.from * (1 - ease(p));
      if (p >= 1) { y = 0; phase = 'top'; holdUntil = now + 900; }
    }
    window.scrollTo(0, y);
    raf = requestAnimationFrame(frame);
  }

  var prevBehavior = '';
  function start() {
    if (running) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    running = true; y = window.scrollY || 0; phase = y >= maxY() ? 'up' : 'down'; last = performance.now();
    prevBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = 'auto'; // our own easing, not the site's smooth-scroll
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (!running) return;
    running = false; cancelAnimationFrame(raf);
    document.documentElement.style.scrollBehavior = prevBehavior;
  }
  function interrupted() {
    if (!running) return;
    stop(); tell('interrupted');
  }
  ['touchstart', 'wheel', 'pointerdown', 'mousedown', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, interrupted, { passive: true, capture: true });
  });

  window.addEventListener('message', function (e) {
    if (e.source !== window.parent) return;
    if (allowed.length && allowed.indexOf(e.origin) === -1) return;
    var d = e.data;
    if (!d || d.ns !== NS) return;
    if (d.type === 'start') { if (typeof d.speed === 'number' && d.speed >= 40 && d.speed <= 900) SPEED = d.speed; start(); }
    if (d.type === 'stop') stop();
    if (d.type === 'ping') ready();
  });

  function ready() { tell('ready'); }
  if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready);
})();
