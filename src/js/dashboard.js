if (matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
  document.addEventListener('pointermove', (event) => {
    if (mobilePortfolio.matches || drag?.active) return;
    const card = event.target.closest('.project-grid .project-card');
    if (!card) return;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty('--glow-x', `${event.clientX - bounds.left}px`);
    card.style.setProperty('--glow-y', `${event.clientY - bounds.top}px`);
    card.classList.add('is-highlighted');
  });
  document.addEventListener('pointerout', (event) => {
    const card = event.target.closest('.project-grid .project-card');
    if (card && !card.contains(event.relatedTarget)) card.classList.remove('is-highlighted');
  });
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const cardSelector = '.project-grid > .project-card';
const cardArtworkSelector = `${cardSelector} .project-art[data-scaling="auto"] img`;
const initialCardLoading = document.querySelector('.project-grid').dataset.initialCardLoading;
const destinations = new Map();
const startingOffsets = new Map();
const introOffsets = new Map();
const positionGridSize = 3;
const introSquare = 5;
let introPending = !mobilePortfolio.matches && !projectBookHistoryReturn &&
  !reducedMotion.matches && typeof Element.prototype.animate === 'function';
let introGrid;
let introAnimations = [];
let destinationsReady = false;
let startupArrangement = !projectBookHistoryReturn && ['Circle', 'Spread'].includes(initialCardLoading)
  ? initialCardLoading.toLowerCase()
  : undefined;
let accordionMode = projectBookHistoryReturn?.accordionMode ?? initialCardLoading === 'Stacked';
let expandedProject = projectBookHistoryReturn
  ? projectBookHistoryReturn.expandedProject
  : accordionMode ? document.querySelector(cardSelector)?.dataset.project : undefined;
let drag;
let suppressClick = false;

for (const entry of projectBookHistoryReturn?.destinations ?? []) {
  if (!Array.isArray(entry)) continue;
  const [slug, position] = entry;
  if (typeof slug === 'string' && Number.isFinite(position?.x) && position.x >= 0 &&
      Number.isFinite(position.y) && position.y >= 0 &&
      Number.isFinite(position.scale) && position.scale > 0 && position.scale <= 1) {
    destinations.set(slug, position);
  }
}

function captureProjectBookLayout() {
  return {
    accordionMode,
    expandedProject,
    scrollTop: document.querySelector('.dashboard').scrollTop,
    destinations: [...destinations],
  };
}

function rememberManualPosition(slug, position) {
  destinations.delete(slug);
  destinations.set(slug, { ...position, manual: true });
}

function availableArea() {
  const top = document.querySelector('.site-header').getBoundingClientRect().bottom;
  return {
    top,
    width: document.documentElement.clientWidth,
    height: Math.max(1, document.documentElement.clientHeight - top),
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max));
}

function positionInSquare(card, bounds, area, position, offsets) {
  const square = position - 1;
  const column = square % positionGridSize;
  const row = Math.floor(square / positionGridSize);
  const cellWidth = area.width / positionGridSize;
  const cellHeight = area.height / positionGridSize;
  // Leave room to vary the center even when a card nearly fills an outside cell.
  const maxWidth = (column === 1 ? area.width : 2 * cellWidth) - area.width * .01;
  const maxHeight = (row === 1 ? area.height : 2 * cellHeight) - area.height * .01;
  const scale = Math.min(1, maxWidth / bounds.width, maxHeight / bounds.height);
  const halfWidth = bounds.width * scale / 2;
  const halfHeight = bounds.height * scale / 2;
  const minX = Math.max(halfWidth, column * cellWidth);
  const maxX = Math.min(area.width - halfWidth, (column + 1) * cellWidth);
  const minY = Math.max(halfHeight, row * cellHeight);
  const maxY = Math.min(area.height - halfHeight, (row + 1) * cellHeight);
  const slug = card.dataset.project;
  if (!offsets.has(slug)) offsets.set(slug, [Math.random(), Math.random()]);
  const [offsetX, offsetY] = offsets.get(slug);
  return {
    x: minX + (maxX - minX) * offsetX - halfWidth,
    y: minY + (maxY - minY) * offsetY - halfHeight,
    scale,
  };
}

function placementStyles(position, bounds, area) {
  const { x, y, scale } = position;
  const left = clamp(x, 0, area.width - bounds.width * scale);
  const top = area.top + clamp(y, 0, area.height - bounds.height * scale);
  return { scale: String(scale), translate: `${left - bounds.left}px ${top - bounds.top}px` };
}

function stopIntro() {
  for (const animation of introAnimations) animation.cancel();
  introAnimations = [];
  if (introGrid) introGrid.inert = false;
  introGrid = null;
}

function clearPlacements(grid) {
  for (const card of grid.children) {
    card.classList.remove('is-placed', 'is-highlighted');
    for (const property of ['translate', 'scale', '--placement-layer']) card.style.removeProperty(property);
  }
}

function applyPlacements(grid, introPhase, arrangement) {
  grid.classList.add('is-positioned');
  const area = availableArea();
  const cards = [...grid.children];
  grid.style.setProperty('--card-layer-count', cards.length + 1);
  clearPlacements(grid);

  const circle = arrangement === 'circle' || (!arrangement && cards.length > 0 &&
    cards.every((card) => destinations.get(card.dataset.project)?.layout === 'circle'));
  if (cards.length && (circle || arrangement === 'spread')) {
    const dimensions = cards.map((card) => {
      const { width, height } = card.getBoundingClientRect();
      return {
        slug: card.dataset.project, width, height,
        featured: card.classList.contains('project-card-featured'),
      };
    });
    const arrange = circle ? circleCardPositions : spreadCardPositions;
    for (const [slug, position] of arrange(dimensions, area)) {
      destinations.set(slug, { ...position, layout: circle ? 'circle' : 'spread' });
    }
  }

  const layers = new Map();
  for (const [slug, position] of destinations) {
    if (position.manual === true) layers.set(slug, layers.size + 1);
  }
  const startTime = document.timeline.currentTime;
  const animations = [];
  if (introPhase) {
    introGrid = grid;
    grid.inert = true;
  }
  for (const card of cards) {
    const bounds = card.getBoundingClientRect();
    const slug = card.dataset.project;
    const saved = destinations.get(slug);
    const position = saved ?? positionInSquare(card, bounds, area, Number(card.dataset.initialPosition), startingOffsets);
    if (!saved && destinationsReady) {
      destinations.set(slug, position);
    }
    const { x, y } = position;
    const scale = Math.min(position.scale, area.width / bounds.width, area.height / bounds.height);
    const destination = placementStyles({ x, y, scale }, bounds, area);
    const origin = introPhase && placementStyles(positionInSquare(card, bounds, area, introSquare, introOffsets), bounds, area);
    Object.assign(card.style, introPhase === 'stage' ? origin : destination);
    if (introPhase === 'animate') {
      const animation = card.animate([origin, destination], {
        duration: 720,
        easing: 'cubic-bezier(.25,.65,.25,1)',
        fill: 'both',
      });
      if (startTime !== null) animation.startTime = startTime;
      animations.push(animation);
    }
    if (layers.has(slug)) {
      card.style.setProperty('--placement-layer', layers.get(slug));
      card.classList.add('is-placed');
    }
  }
  if (introPhase === 'animate') {
    introAnimations = animations;
    Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (introAnimations === animations) stopIntro();
    });
  }
}

function endDrag(commit = false) {
  if (!drag) return;
  const { card, pointerId, active, originalTranslate } = drag;
  drag = null;

  if (!active) return;
  const grid = card.parentElement;
  card.classList.remove('is-dragging');
  if (card.hasPointerCapture(pointerId)) card.releasePointerCapture(pointerId);
  if (!commit) {
    card.style.translate = originalTranslate;
    return;
  }

  const bounds = card.getBoundingClientRect();
  rememberManualPosition(card.dataset.project, {
    x: bounds.left, y: bounds.top - availableArea().top, scale: Number(card.style.scale),
  });
  applyPlacements(grid);
}

function updateAccordion(grid) {
  for (const card of grid.children) {
    const expanded = card.dataset.project === expandedProject;
    card.classList.toggle('is-expanded', expanded);
    card.querySelector('.card-accordion-toggle').setAttribute('aria-expanded', expanded);
  }
}

function restoreLayout(arrangement = startupArrangement) {
  endDrag();
  stopIntro();
  const grid = document.querySelector('.project-grid');
  if (!grid) return;
  grid.classList.toggle('is-accordion', !mobilePortfolio.matches && accordionMode);
  if (mobilePortfolio.matches) {
    grid.classList.remove('is-positioned');
    clearPlacements(grid);
    return;
  }
  if (destinationsReady) startupArrangement = undefined;
  if (accordionMode) {
    grid.classList.add('is-positioned');
    clearPlacements(grid);
    updateAccordion(grid);
  } else {
    const saved = destinations.get(grid.firstElementChild?.dataset.project)?.layout;
    const savedArrangement = saved && [...grid.children].every((card) => destinations.get(card.dataset.project)?.layout === saved)
      ? saved : undefined;
    applyPlacements(grid, introPending ? 'stage' : undefined, arrangement ?? savedArrangement);
  }
}

document.addEventListener('portfolio:layout', (event) => {
  if (mobilePortfolio.matches) return;
  const grid = document.querySelector('.project-grid');
  const origins = new Map([...grid.children].map((card) => [card, card.getBoundingClientRect()]));
  introPending = false;
  startupArrangement = undefined;
  destinationsReady = true;
  accordionMode = event.detail === 'stacked';

  if (accordionMode) {
    expandedProject = grid.firstElementChild?.dataset.project;
    restoreLayout();
    animateLayout(grid, origins, grid.querySelector('.card-accordion-toggle'));
    return;
  }

  if (event.detail === 'reset') {
    destinations.clear();
    startingOffsets.clear();
  }
  restoreLayout(event.detail);
  const focusTarget = grid.closest('.dashboard');
  animateLayout(grid, origins, focusTarget);
});

function animateLayout(grid, origins, focusTarget) {
  if (reducedMotion.matches || typeof Element.prototype.animate !== 'function') {
    focusTarget?.focus({ preventScroll: true });
    return;
  }
  introGrid = grid;
  grid.inert = true;
  const animations = animateCardLayout([...grid.children], origins);
  introAnimations = animations;
  Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
    if (introAnimations !== animations) return;
    stopIntro();
    focusTarget?.focus({ preventScroll: true });
  });
}

document.addEventListener('click', (event) => {
  const toggle = event.target.closest('.card-accordion-toggle');
  if (!accordionMode || !toggle) return;
  const card = toggle.closest(cardSelector);
  expandedProject = expandedProject === card.dataset.project ? null : card.dataset.project;
  updateAccordion(card.parentElement);
});

document.addEventListener('dragstart', (event) => {
  if (event.target.closest(cardSelector)) event.preventDefault();
});

document.addEventListener('pointerdown', (event) => {
  if (mobilePortfolio.matches || !event.isPrimary || event.button !== 0 || drag) return;
  if (event.pointerType === 'mouse') document.body.classList.add('is-left-button-held');
  suppressClick = false;
  const card = event.target.closest(cardSelector);
  if (!card || accordionMode || activeProjectBook || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

  drag = { card, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY };
});

document.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse' && !(event.buttons & 1)) {
    document.body.classList.remove('is-left-button-held');
  }
  if (!drag || event.pointerId !== drag.pointerId) return;
  const { card, startX, startY } = drag;
  const gridBounds = card.parentElement.getBoundingClientRect();
  if (!drag.active) {
    if (Math.hypot(event.clientX - startX, event.clientY - startY) < 6) return;
    const bounds = card.getBoundingClientRect();
    drag.originalTranslate = card.style.translate;
    card.style.removeProperty('translate');
    const slot = card.getBoundingClientRect();
    drag.originX = slot.left - gridBounds.left;
    drag.originY = slot.top - gridBounds.top;
    drag.offsetX = startX - bounds.left;
    drag.offsetY = startY - bounds.top;
    drag.width = bounds.width;
    drag.height = bounds.height;
    drag.active = true;
    card.classList.remove('is-highlighted');
    card.classList.add('is-dragging');
    card.setPointerCapture(event.pointerId);
    window.getSelection()?.removeAllRanges();
    suppressClick = true;
  }

  event.preventDefault();
  const area = availableArea();
  const left = clamp(event.clientX - drag.offsetX, 0, area.width - drag.width);
  const top = area.top + clamp(event.clientY - drag.offsetY - area.top, 0, area.height - drag.height);
  card.style.translate = `${left - gridBounds.left - drag.originX}px ${top - gridBounds.top - drag.originY}px`;
});

document.addEventListener('pointerup', (event) => {
  if (event.pointerType === 'mouse') document.body.classList.remove('is-left-button-held');
  if (drag?.pointerId === event.pointerId) endDrag(true);
});

document.addEventListener('pointercancel', (event) => {
  if (event.pointerType === 'mouse') document.body.classList.remove('is-left-button-held');
  if (drag?.pointerId === event.pointerId) endDrag();
});

window.addEventListener('blur', () => {
  document.body.classList.remove('is-left-button-held');
  endDrag();
});
window.addEventListener('resize', () => restoreLayout());
let artworkLayoutFrame;
document.addEventListener('load', (event) => {
  if (!destinationsReady || mobilePortfolio.matches || !event.target.matches?.(cardArtworkSelector)) return;
  cancelAnimationFrame(artworkLayoutFrame);
  artworkLayoutFrame = requestAnimationFrame(() => {
    if (!drag && !accordionMode && !introGrid) restoreLayout();
  });
}, { capture: true });

document.addEventListener('click', (event) => {
  if (!suppressClick || !event.detail) return;
  suppressClick = false;
  event.preventDefault();
  event.stopImmediatePropagation();
}, { capture: true });

document.addEventListener('portfolio:languagechange', () => restoreLayout());
window.addEventListener('pageshow', (event) => {
  if (event.persisted) restoreLayout();
});

document.addEventListener('keydown', (event) => {
  if (mobilePortfolio.matches) return;
  if (drag) {
    if (event.key === 'Escape') endDrag();
    return;
  }

  const link = event.target.closest('.project-detail-link');
  if (!link || accordionMode || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const directions = { ArrowUp: [0, -16], ArrowDown: [0, 16], ArrowLeft: [-16, 0], ArrowRight: [16, 0] };
  const direction = directions[event.key];
  if (!direction) return;
  event.preventDefault();

  const card = link.closest(cardSelector);
  const bounds = card.getBoundingClientRect();
  const area = availableArea();
  rememberManualPosition(card.dataset.project, {
    x: clamp(bounds.left + direction[0], 0, area.width - bounds.width),
    y: clamp(bounds.top - area.top + direction[1], 0, area.height - bounds.height),
    scale: Number(card.style.scale),
  });
  applyPlacements(card.parentElement);
  link.focus({ preventScroll: true });
});

restoreLayout();
document.addEventListener('DOMContentLoaded', async () => {
  const artwork = [...document.querySelectorAll(cardArtworkSelector)];
  await Promise.allSettled([document.fonts.ready, ...artwork.map((image) => image.decode())]);
  const grid = document.querySelector('.project-grid');
  const motion = introPending && !reducedMotion.matches;
  introPending = false;
  destinationsReady = true;
  if (mobilePortfolio.matches) return;
  if (accordionMode) {
    if (projectBookHistoryReturn) document.querySelector('.dashboard').scrollTop = projectBookHistoryReturn.scrollTop;
    return;
  }
  if (drag || !grid) return;
  stopIntro();
  const arrangement = startupArrangement;
  startupArrangement = undefined;
  applyPlacements(grid, motion ? 'animate' : undefined, arrangement);
});
