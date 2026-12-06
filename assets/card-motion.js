const clamp = (number, min, max) => Math.min(max, Math.max(min, number));

export function attachCard(stage, motion) {
  const card = stage.querySelector('[data-card]');
  const straps = [...stage.querySelectorAll('.card-strap path')];
  const strapSvg = stage.querySelector('.card-strap');
  const restingStrap = straps[0].getAttribute('d');
  const restingViewBox = strapSvg.getAttribute('viewBox');
  let frame = 0;
  let previous = 0;
  let visible = !('IntersectionObserver' in window);
  let pausedAt = 0;
  let entry = null;
  let dropped = false;
  let queued = true;
  let drag = null;
  let suppressClick = false;
  let width = 0;
  let height = 0;
  let cardWidth = 0;
  let cardHeight = 0;
  let length = 0;
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  let angle = 0;
  let da = 0;
  const gravity = 440;
  const spring = 135;

  function draw() {
    const anchor = width / 2;
    const hookX = anchor + x;
    const hookY = y;
    const slack = clamp((length+16-Math.hypot(x,y))*.45,0,20);
    const bow = drag ? slack*.3 : slack + clamp(vx*.06,-16,16);
    const path = `M${anchor} -2 C${anchor+x*.16+bow} ${y*.28} ${hookX-x*.28+bow} ${y*.77} ${hookX} ${hookY}`;
    for (const strap of straps) strap.setAttribute('d', path);
    card.style.transform = `translate3d(${hookX-cardWidth/2}px,${hookY-10}px,0) rotate(${angle}deg) rotateY(${clamp(vx/24,-12,12)}deg)`;
    stage.style.setProperty('--badge-light',clamp(50 + x / Math.max(width,1)*70,12,88).toFixed(1)+'%');
    card.style.setProperty('--badge-glint',clamp(52+angle*1.1+vx*.014,18,82).toFixed(1)+'%');
  }

  function step(time) {
    frame = 0;
    const dt = clamp((time - previous) / 1000, .001, .028);
    previous = time;
    if (entry) {
      const t = clamp((time - entry.started) / 920, 0, 1);
      const eased = t*t*(2.68-1.68*t);
      x = entry.x + width * .12 * eased;
      y = entry.y + (length - entry.y) * eased;
      angle = -17 + 13 * eased;
      if (t === 1) {
        vy = Math.min(155,(length-entry.y)*.32/.92);
        entry = null;
        vx = 100;
        da = 29;
      }
    } else if (!drag) {
      const radius = Math.max(1, Math.hypot(x, y));
      const radial = -spring * (radius - length) / radius;
      vx = (vx + x * radial * dt) * Math.exp(-1.45 * dt);
      vy = (vy + (gravity + y * radial) * dt) * Math.exp(-2.25 * dt);
      x += vx*dt;
      y += vy*dt;
      const hangAngle = -Math.atan2(x,Math.max(18,y))*180/Math.PI;
      da = (da + (clamp(hangAngle-vx*.018,-29,29) - angle) * 29 * dt) * Math.exp(-4.6 * dt);
      angle += da*dt;
    }
    draw();
    const energy = Math.abs(vx) + Math.abs(vy) + Math.abs(da);
    if (entry || (!drag && (energy > 1.8 || Math.abs(x) > 1.2 || Math.abs(y-length-gravity/spring) > .9))) frame = requestAnimationFrame(step);
  }

  function wake() {
    if (frame || drag || motion.matches || !visible) return;
    previous = performance.now();
    frame = requestAnimationFrame(step);
  }

  function measure() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    cardWidth = card.offsetWidth;
    cardHeight = card.offsetHeight;
    length = Math.min(height *.36, height - cardHeight - 22);
    length = Math.max(62, length);
    strapSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    if (!drag && !entry) { y = length + gravity / spring; draw(); }
  }

  function drop() {
    if (motion.matches) return;
    if (!visible) {
      queued = true;
      return;
    }
    queued = false;
    dropped = true;
    measure();
    entry = { started: performance.now(), x: -width*.14, y: -cardHeight-22 };
    x = entry.x; y = entry.y; angle = -17;
    draw();
    wake();
  }

  function mode() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    pausedAt = 0;
    drag = null;
    entry = null;
    stage.classList.toggle('active', !motion.matches);
    card.disabled = motion.matches;
    if (motion.matches) {
      card.style.removeProperty('transform');
      card.style.removeProperty('--badge-glint');
      stage.style.removeProperty('--badge-light');
      for (const strap of straps) strap.setAttribute('d', restingStrap);
      strapSvg.setAttribute('viewBox', restingViewBox);
      return;
    }
    x = 0; vx = 0; vy = 0; angle = -6; da = 0;
    measure();
  }

  card.addEventListener('pointerdown', event => {
    if (event.button !== 0 || motion.matches) return;
    entry = null;
    dropped = true;
    queued = false;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    drag = { id: event.pointerId, clientX: event.clientX, clientY: event.clientY, time: performance.now() };
    suppressClick = false;
    card.setPointerCapture(event.pointerId);
  });
  card.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const time = performance.now();
    const elapsed = Math.max(8,time-drag.time);
    const dx = event.clientX-drag.clientX;
    const dy = event.clientY-drag.clientY;
    if (Math.abs(dx)+Math.abs(dy)>1) suppressClick = true;
    x = clamp(x+dx,-width*.37,width*.37);
    y = clamp(y+dy,24,height-cardHeight*.42);
    vx = clamp(dx/elapsed*1000,-680,680);
    vy = clamp(dy/elapsed*1000,-660,660);
    angle = clamp(-x*.15,-31,31);
    drag = { id: event.pointerId, clientX: event.clientX, clientY: event.clientY, time };
    draw();
  });
  function release(event) {
    if (!drag || drag.id !== event.pointerId) return;
    if (performance.now()-drag.time>94 || event.type==='pointercancel') { vx = 0; vy = 0; }
    drag = null;
    wake();
  }
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);
  card.addEventListener('lostpointercapture', release);
  card.addEventListener('click', event => {
    if (suppressClick && event.detail !== 0) { suppressClick = false; return; }
    if (motion.matches) return;
    entry = null;
    dropped = true;
    queued = false;
    vx += x > 0 ? -170 : 170;
    da += 32;
    wake();
  });
  motion.addEventListener('change', mode);
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (!motion.matches) measure(); }).observe(stage);
  if ('IntersectionObserver' in window) new IntersectionObserver(([entryState]) => {
    visible = entryState.isIntersecting;
    if (!visible && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      pausedAt = performance.now();
    }
    if (!visible || motion.matches) return;
    if (queued || !dropped) {
      pausedAt = 0;
      drop();
    } else if (pausedAt) {
      if (entry) entry.started += performance.now() - pausedAt;
      pausedAt = 0;
      wake();
    }
  }, { threshold:.12 }).observe(stage);
  mode();
  return () => { queued = true; drop(); };
}
