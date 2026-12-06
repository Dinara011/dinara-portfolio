import { attachCard } from './card-motion.js';
import { setupSectionMotion, writeSignature } from './section-motion.js';

const root = document.documentElement;
const reduction = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const compact = matchMedia('(max-width: 700px), (max-height: 540px) and (pointer: coarse)');
const sections = [...document.querySelectorAll('main > section[id]')];
const nav = [...document.querySelectorAll('.rail a,.mobile-nav nav a')];
const theme = document.querySelector('[data-theme-toggle]');
const cases = document.querySelector('[data-cases]');
const panels = [...cases.querySelectorAll('.case-panel')];
const caseAnchors = [...cases.querySelectorAll('.case-anchor')];
const caseControls = cases.querySelector('.case-controls');
const caseButtons = [...cases.querySelectorAll('[data-case-direction]')];
const caseCount = cases.querySelector('.case-count');
const positionKey = 'portfolio.position';
const clamp = (number, min, max) => Math.min(max, Math.max(min, number));
const triggerCard = attachCard(document.querySelector('[data-card-stage]'), reduction);
const measureSections = setupSectionMotion(reduction, compact);
let active = sections[0];
let currentPanel = -1;
let pending = 0;
let casePositions = [];
const caseVisuals = [...cases.querySelectorAll('.case-visual')];

function save(key, value) {
  try { localStorage.setItem(key, value); }
  catch { /* Storage can be unavailable. */ }
}

function syncTheme() {
  theme.setAttribute('aria-label', root.dataset.theme === 'dark' ? theme.dataset.light : theme.dataset.dark);
  document.querySelector('meta[name="theme-color"]').content = root.dataset.theme === 'dark' ? '#141618' : '#e9ede6';
}
theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  save('portfolio.theme',root.dataset.theme);
  syncTheme();
});
syncTheme();

function finishOpening() {
  if (!root.classList.contains('intro-running') || root.classList.contains('intro-leaving')) return;
  root.classList.add('intro-leaving');
  setTimeout(() => root.classList.remove('intro-running','intro-leaving'), 640);
}
const openingSkip = document.querySelector('.opening-skip');
openingSkip.addEventListener('click', () => { finishOpening(); document.querySelector('#main').focus(); });
if (root.classList.contains('intro-running')) {
  writeSignature(document.querySelector('.opening .signature'));
  setTimeout(finishOpening, 2720);
}
reduction.addEventListener('change', () => {
  if (reduction.matches) finishOpening();
  sizeCases();
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.opening')) finishOpening();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') finishOpening();
});

function updatePanel(index) {
  if (index === currentPanel) return;
  currentPanel = index;
  caseCount.textContent = String(index+1).padStart(2,'0')+' / '+String(panels.length).padStart(2,'0');
  for (const button of caseButtons) {
    const unavailable = Number(button.dataset.caseDirection) < 0 ? index === 0 : index === panels.length-1;
    button.setAttribute('aria-disabled', String(unavailable));
  }
}

function sizeCases() {
  cases.style.setProperty('--case-controls-height', caseControls.offsetHeight + 'px');
  const flatOffset = (parseFloat(getComputedStyle(caseControls).top) || 0) + caseControls.offsetHeight + 14;
  casePositions = panels.map(panel => {
    panel.style.setProperty('--case-height', panel.offsetHeight + 'px');
    const top = Number.parseFloat(getComputedStyle(panel).top);
    if (Number.isFinite(top)) return top;
    return compact.matches ? flatOffset : Math.min(150, innerHeight * .28);
  });
  measureSoon();
}

function goToCase(index, behavior) {
  const top = caseAnchors[index].getBoundingClientRect().top + scrollY - casePositions[index];
  scrollTo({top: top + 1, behavior});
}

function measure() {
  pending = 0;
  const marker = Math.min(160, innerHeight*.23);
  active = sections.findLast(section => section.getBoundingClientRect().top <= marker) ?? sections[0];
  if (innerHeight + scrollY >= root.scrollHeight - 4) active = sections.at(-1);
  for (const link of nav) {
    if (link.hash.slice(1) === active.id) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
  const anchorTops = caseAnchors.map(anchor => anchor.getBoundingClientRect().top);
  const caseIndex = anchorTops.findLastIndex((top,index) => top <= casePositions[index] + 4);
  if (!reduction.matches && !compact.matches) {
    for (const [index,panel] of panels.entries()) {
      const top = anchorTops[index];
      if (top > innerHeight + 80) continue;
      const incoming = anchorTops[index+1] ?? innerHeight;
      const depth = clamp((innerHeight - incoming) / Math.max(1,innerHeight - casePositions[index]),0,1);
      const rise = clamp((top - casePositions[index]) / Math.max(1,innerHeight - casePositions[index]),0,1);
      panel.style.setProperty('--case-depth',depth.toFixed(3));
      panel.style.setProperty('--case-rise',rise.toFixed(3));
    }
  }
  updatePanel(Math.max(0, caseIndex));
  measureSections();
}

function measureSoon() {
  if (!pending) pending = requestAnimationFrame(measure);
}

for (const event of ['scroll','hashchange','pageshow']) addEventListener(event,measureSoon,{passive:true});
addEventListener('resize', sizeCases, {passive:true});
compact.addEventListener('change', sizeCases);
caseControls.hidden = false;
for (const button of caseButtons) button.addEventListener('click', () => {
  if (button.getAttribute('aria-disabled') === 'true') return;
  const next = clamp(currentPanel + Number(button.dataset.caseDirection),0,panels.length-1);
  goToCase(next, reduction.matches ? 'instant' : 'smooth');
});
cases.addEventListener('focusin', event => {
  if (compact.matches || reduction.matches || !event.target.matches(':focus-visible')) return;
  const panel = event.target.closest('.case-panel');
  if (!panel) return;
  const panelIndex = panels.indexOf(panel);
  const box = event.target.getBoundingClientRect();
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  if (panelIndex < currentPanel || hit?.closest('.case-panel') !== panel) {
    goToCase(panelIndex, 'instant');
  }
});
if ('ResizeObserver' in window) {
  const resizeCases = new ResizeObserver(sizeCases);
  for (const panel of panels) resizeCases.observe(panel);
  resizeCases.observe(caseControls);
  const resizeEducation = new ResizeObserver(measureSoon);
  resizeEducation.observe(document.querySelector('[data-timeline]'));
}

for (const link of document.querySelectorAll('[data-locale]')) link.addEventListener('click', event => {
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.lang === root.lang) return;
  event.preventDefault();
  measure();
  const offset = -active.getBoundingClientRect().top;
  const position = { section:active.id, fraction:clamp(offset/Math.max(active.offsetHeight,1),0,1) };
  try { sessionStorage.setItem(positionKey,JSON.stringify(position)); }
  catch { /* The section hash still works. */ }
  save('portfolio.locale',link.lang);
  const target = new URL(link.href);
  target.searchParams.set('view','locale');
  target.hash = active.id;
  location.assign(target);
});

try {
  const request = JSON.parse(sessionStorage.getItem(positionKey));
  sessionStorage.removeItem(positionKey);
  if (request && request.section === location.hash.slice(1) && Number.isFinite(request.fraction)) {
    const target = document.getElementById(request.section);
    document.fonts.ready.then(() => {
      const top = scrollY + target.getBoundingClientRect().top;
      scrollTo({top:top + target.offsetHeight * clamp(request.fraction,0,1),behavior:'instant'});
    });
  }
} catch {
  // The native anchor remains the fallback.
}

const menu = document.querySelector('.mobile-nav');
menu.addEventListener('click', event => {
  if (event.target.closest('a[href^="#"]')) menu.open = false;
});
menu.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});
for (const link of document.querySelectorAll('a[href="#contact"]')) link.addEventListener('click',triggerCard);

const portrait = document.querySelector('[data-portrait]');
const mascot = document.querySelector('[data-mascot]');
function movement(target, surface, width, height, prefix) {
  function clear() {
    for (const key of ['x','y','scale']) target.style.removeProperty('--'+prefix+'-'+key);
  }
  surface.addEventListener('pointermove', event => {
    if (reduction.matches || !fine.matches) return;
    const rect = surface.getBoundingClientRect();
    target.style.setProperty('--'+prefix+'-x',((event.clientX - rect.left) / rect.width -.5)*width + (prefix==='tilt'?'deg':'px'));
    target.style.setProperty('--'+prefix+'-y',((event.clientY - rect.top) / rect.height -.5)*height + (prefix==='tilt'?'deg':'px'));
    if (prefix === 'portrait') target.style.setProperty('--portrait-scale','1.045');
  });
  surface.addEventListener('pointerleave',clear);
  reduction.addEventListener('change',clear);
}
movement(portrait,portrait,12,10,'portrait');
movement(mascot,mascot.closest('.who'),28,35,'tilt');

for (const tile of document.querySelectorAll('.bento')) {
  tile.addEventListener('pointermove', event => {
    if (reduction.matches || !fine.matches) return;
    const box = tile.getBoundingClientRect();
    tile.style.setProperty('--light-x', event.clientX - box.left + 'px');
    tile.style.setProperty('--light-y', event.clientY - box.top + 'px');
  });
}
for (const visual of caseVisuals) {
  // Measure the stationary figure so the surface tilt does not feed back into its origin.
  visual.addEventListener('pointermove',event=>{
    if (!fine.matches || reduction.matches) return;
    const box=visual.parentElement.getBoundingClientRect();
    const x=clamp((event.clientX-box.left)/box.width,0,1);
    const y=clamp((event.clientY-box.top)/visual.offsetHeight,0,1);
    visual.style.setProperty('--tilt-y',((x-.5)*5)+'deg');
    visual.style.setProperty('--tilt-x',((.5-y)*4)+'deg');
    visual.style.setProperty('--case-glint',x*100+'%');
  },{passive:true});
  visual.addEventListener('pointerleave',()=>{
    for (const property of ['--tilt-y','--tilt-x','--case-glint']) visual.style.removeProperty(property);
  });
}
const dialog = document.querySelector('[data-image-dialog]');
const fullSizeImage = dialog.querySelector('img');
const plainClick = event => !event.button && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
dialog.querySelector('[data-close]').addEventListener('click',() => dialog.close());
dialog.addEventListener('close', () => {
  if (!dialog.open) fullSizeImage.removeAttribute('src');
});
for (const control of document.querySelectorAll('[data-preview]')) control.addEventListener('click', event => {
  if (!plainClick(event) || typeof dialog.showModal !== 'function') return;
  event.preventDefault();
  fullSizeImage.src = control.href;
  fullSizeImage.alt = control.querySelector('img').alt;
  dialog.showModal();
});

for (const gallery of document.querySelectorAll('[data-case-gallery]')) {
  const preview = gallery.querySelector('[data-preview]');
  const photo = preview.querySelector('img');
  const caption = gallery.querySelector('figcaption');
  const links = [...gallery.querySelectorAll('[data-case-image]')];
  for (const link of links) link.addEventListener('click', event => {
    if (!plainClick(event)) return;
    event.preventDefault();
    preview.href = link.href;
    preview.setAttribute('aria-label',link.dataset.previewLabel);
    photo.loading = 'eager';
    photo.src = link.href;
    photo.alt = link.dataset.alt;
    caption.textContent = link.dataset.caption;
    if (!reduction.matches && typeof photo.animate === 'function') {
      photo.getAnimations().filter(animation=>animation.id==='case-image-reveal').forEach(animation=>animation.cancel());
      photo.animate([{opacity:.58,clipPath:'inset(2% 0 2%)'},{opacity:1,clipPath:'inset(0)'}],{
        id:'case-image-reveal',duration:320,easing:'cubic-bezier(.21,.68,.32,1)',
      });
    }
    for (const option of links) {
      if (option === link) option.setAttribute('aria-current','true');
      else option.removeAttribute('aria-current');
    }
  });
}

const galleries = [...document.querySelectorAll('[data-hobby-gallery]')];
if ('IntersectionObserver' in window) {
  const preparePhotos = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      // Load the approaching row so the next photo is ready when the visitor swipes.
      for (const photo of target.querySelectorAll('img[loading="lazy"]')) photo.loading = 'eager';
      preparePhotos.unobserve(target);
    }
  }, {rootMargin:'240px 0px'});
  function observeMobileGalleries() {
    if (compact.matches) {
      for (const gallery of galleries) preparePhotos.observe(gallery);
    } else {
      preparePhotos.disconnect();
    }
  }
  observeMobileGalleries();
  compact.addEventListener('change',observeMobileGalleries);
}
for (const gallery of galleries) {
  const scroll = gallery.querySelector('.hobby-scroll');
  const controls = gallery.querySelector('.hobby-controls');
  const buttons = [...controls.querySelectorAll('button')];
  const figures = [...scroll.querySelectorAll('figure')];
  function sync() {
    const end = scroll.scrollWidth - scroll.clientWidth;
    controls.hidden = end <= 2;
    buttons[0].disabled = scroll.scrollLeft <= 2;
    buttons[1].disabled = scroll.scrollLeft >= end - 2;
  }
  for (const button of buttons) button.addEventListener('click', () => {
    const step = figures[1] ? figures[1].offsetLeft - figures[0].offsetLeft : scroll.clientWidth;
    scroll.scrollBy({left:step*Number(button.dataset.hobbyStep),behavior:reduction.matches ? 'instant' : 'smooth'});
  });
  scroll.addEventListener('scroll',sync,{passive:true});
  if ('ResizeObserver' in window) new ResizeObserver(sync).observe(scroll);
  sync();
}
root.classList.add('enhanced');
sizeCases();
