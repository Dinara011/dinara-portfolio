const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function writeSignature(svg) {
  if (!svg) return;
  const strokes = [...svg.querySelectorAll('path')];
  const lengths = strokes.map(path => path.getTotalLength());
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let delay = 640;
  for (const [index, path] of strokes.entries()) {
    const duration = lengths[index] * 1840 / total;
    path.style.setProperty('--pen-delay', delay + 'ms');
    path.style.setProperty('--pen-duration', duration + 'ms');
    delay += duration;
  }
}

function animateYears(reduction) {
  for (const details of document.querySelectorAll('.years details')) {
    const summary = details.querySelector('summary');
    const content = details.querySelector('.year-content');
    let transition;
    let expanded = details.open;

    function settle() {
      transition?.cancel();
      transition = undefined;
      details.open = expanded;
      details.classList.remove('year-expanding');
    }

    reduction.addEventListener('change', () => {
      if (transition) settle();
    });
    summary.addEventListener('click', event => {
      if (reduction.matches || typeof content.animate !== 'function') return;
      event.preventDefault();
      if (!transition) expanded = details.open;
      const start = details.open ? content.getBoundingClientRect().height : 0;
      expanded = !expanded;
      transition?.cancel();
      details.open = true;
      details.classList.toggle('year-expanding', expanded);
      const height = expanded ? content.scrollHeight : 0;
      transition = content.animate(
        [{height: start + 'px'}, {height: height + 'px'}],
        {duration: 360, easing: 'cubic-bezier(.24,.75,.3,1)', fill: 'both'},
      );
      transition.onfinish = settle;
    });
  }
}

export function setupSectionMotion(reduction, compact) {
  const rise = [...document.querySelectorAll('[data-rise]')];
  const map = document.querySelector('.map');
  const home = map.closest('.home');
  const timeline = document.querySelector('[data-timeline]');
  const stories = [...document.querySelectorAll('.editorial-lead, .future-copy')];
  const films = [...document.querySelectorAll('[data-drift]')];
  animateYears(reduction);

  if ('IntersectionObserver' in window) {
    const reveals = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting || reduction.matches) continue;
        target.classList.add('revealed');
        reveals.unobserve(target);
      }
    }, {threshold: .16});
    function observeReveals() {
      if (reduction.matches) {
        reveals.disconnect();
      } else {
        for (const item of rise) {
          if (!item.classList.contains('revealed')) reveals.observe(item);
        }
      }
    }
    observeReveals();
    reduction.addEventListener('change', observeReveals);

    const homeVisibility = new IntersectionObserver(entries => {
      for (const {target,isIntersecting} of entries) {
        target.classList.toggle('in-view', isIntersecting);
      }
    });
    homeVisibility.observe(home);
    homeVisibility.observe(map);
  } else {
    home.classList.add('in-view');
    map.classList.add('in-view');
  }

  return function measureSections() {
    if (reduction.matches) return;
    const view = innerHeight;
    const line = timeline.getBoundingClientRect();
    if (line.bottom > 0 && line.top < view) {
      const progress = clamp((view * .78 - line.top) / Math.max(line.height, 1), 0, 1);
      timeline.style.setProperty('--timeline-progress', progress);
      timeline.style.setProperty('--timeline-head', (progress * 100).toFixed(2) + '%');
    }

    for (const story of stories) {
      const box = story.getBoundingClientRect();
      if (box.bottom > 0 && box.top < view) {
        const progress = clamp((view * .83 - box.top) / Math.max(box.height * .85, 1), 0, 1);
        story.style.setProperty('--story-progress', progress);
      }
    }

    if (compact.matches) return;
    for (const film of films) {
      const box = film.parentElement.getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= view) continue;
      const phase = clamp((view * .5 - box.top - box.height * .5) / (view * .6), -.5, .5);
      const eased = phase * (1.17 - .68 * phase * phase);
      const distance = eased * Number(film.dataset.drift) * Math.min(88, innerWidth * .15);
      film.style.setProperty('--drift', distance + 'px');
      film.style.setProperty('--film-light', (50 + eased * 22).toFixed(2) + '%');
    }
  };
}
