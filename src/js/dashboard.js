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
const manualPositions = new Map();
const startingOffsets = new Map(projectBookHistoryReturn?.startingOffsets ?? []);
const introOffsets = new Map();
const positionGridSize = 3;
let layoutMode = projectBookHistoryReturn?.layoutMode
  ?? (projectBookHistoryReturn?.accordionMode ? 'stacked' : initialCardLoading.toLowerCase());
let introPending = !mobilePortfolio.matches && !projectBookHistoryReturn && !reducedMotion.matches;
let introGrid;
let introAnimations = [];
let drag;
let suppressClick = false;

const savedPositions = projectBookHistoryReturn?.manualPositions
  ?? projectBookHistoryReturn?.destinations?.filter((entry) => entry?.[1]?.manual);
for (const entry of savedPositions ?? []) {
  if (!Array.isArray(entry)) continue;
  const [slug, position] = entry;
  if (typeof slug === 'string' && Number.isFinite(position?.x) && Number.isFinite(position.y)) {
    manualPositions.set(slug, { x: position.x, y: position.y });
  }
}

function captureProjectBookLayout() {
  const board = document.querySelector('.dashboard');
  return {
    layoutMode,
    scrollTop: board.scrollTop,
    pageScroll: window.scrollY,
    startingOffsets: [...startingOffsets],
    manualPositions: [...manualPositions],
  };
}

function rememberManualPosition(slug, position) {
  manualPositions.delete(slug);
  manualPositions.set(slug, position);
}

function availableArea(grid) {
  const board = grid.parentElement;
  const style = getComputedStyle(board);
  return {
    width: grid.clientWidth,
    height: Math.max(1, board.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)),
    gap: parseFloat(getComputedStyle(grid).rowGap),
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max));
}

function positionInSquare(card, area, square, offsets) {
  const column = square % positionGridSize;
  const row = Math.floor(square / positionGridSize);
  const cellWidth = area.width / positionGridSize;
  const cellHeight = area.height / positionGridSize;
  if (!offsets.has(card.slug)) offsets.set(card.slug, [Math.random(), Math.random()]);
  const [offsetX, offsetY] = offsets.get(card.slug);
  function cellStart(index, cellSize, cardSize, offset, boardSize) {
    const room = cellSize - cardSize;
    const inset = room > 0 ? room * (.15 + .7 * offset) : room / 2;
    return clamp(index * cellSize + inset, 0, boardSize - cardSize);
  }
  return {
    x: cellStart(column, cellWidth, card.width, offsetX, area.width),
    y: cellStart(row, cellHeight, card.height, offsetY, area.height),
  };
}

function stopIntro() {
  for (const animation of introAnimations) animation.cancel();
  introAnimations = [];
  if (introGrid) introGrid.inert = false;
  introGrid = null;
}

function visibleProjectCards(grid) {
  return [...grid.querySelectorAll(':scope > .project-card:not(.is-category-hidden)')];
}

function captureCardBounds(grid) {
  return new Map(visibleProjectCards(grid).map((card) => [card, card.getBoundingClientRect()]));
}

function applyPlacements(grid, stageIntro) {
  grid.classList.add('is-positioned');
  const area = availableArea(grid);
  const cards = visibleProjectCards(grid).map((element) => ({
    element, slug: element.dataset.project, width: element.offsetWidth, height: element.offsetHeight,
  }));
  if (!cards.length) {
    grid.style.setProperty('--board-height', '0px');
    return;
  }
  const maxHeight = Math.max(...cards.map((card) => card.height));
  const initialArea = { ...area, height: Math.max(area.height, (maxHeight + area.gap) * positionGridSize) };
  const arrange = {
    spread: spreadCardPositions,
    circle: circleCardPositions,
    stacked: stackedCardPositions,
  }[layoutMode];
  const positions = arrange ? arrange(cards, area) : new Map(cards.map((card) => [
    card.slug, positionInSquare(card, initialArea, Number(card.element.dataset.initialPosition) - 1, startingOffsets),
  ]));
  const layers = new Map([...manualPositions.keys()].map((slug, index) => [slug, index + 1]));
  let boardHeight = layoutMode === 'initial' ? initialArea.height : area.height;
  grid.style.setProperty('--card-layer-count', grid.children.length + 1);
  for (const card of cards) {
    const { element, slug } = card;
    const saved = manualPositions.get(slug);
    const position = saved ?? positions.get(slug);
    const x = clamp(position.x, 0, area.width - card.width);
    const y = Math.max(0, position.y);
    boardHeight = Math.max(boardHeight, y + card.height);
    const origin = stageIntro ? positionInSquare(card, area, 4, introOffsets) : { x, y };
    element.style.translate = `${origin.x}px ${origin.y}px`;
    element.style.setProperty('--placement-layer', layers.get(slug) ?? 0);
    element.classList.toggle('is-placed', Boolean(saved));
  }
  grid.style.setProperty('--board-height', `${boardHeight}px`);
  if (stageIntro) {
    introGrid = grid;
    grid.inert = true;
  }
}

function endDrag(commit = false) {
  if (!drag) return;
  const { card, pointerId, active, originalTranslate, position } = drag;
  drag = null;

  if (!active) return;
  card.classList.remove('is-dragging');
  if (card.hasPointerCapture(pointerId)) card.releasePointerCapture(pointerId);
  if (!commit) {
    card.style.translate = originalTranslate;
    return;
  }

  rememberManualPosition(card.dataset.project, position);
  applyPlacements(card.parentElement);
}

function restoreLayout() {
  endDrag();
  stopIntro();
  const grid = document.querySelector('.project-grid');
  if (!grid) return;
  if (!mobilePortfolio.matches) {
    applyPlacements(grid, introPending);
    return;
  }
  introPending = false;
  grid.classList.remove('is-positioned');
  for (const name of ['--board-height', '--card-layer-count']) grid.style.removeProperty(name);
  for (const card of grid.children) {
    card.classList.remove('is-placed', 'is-highlighted');
    card.style.removeProperty('translate');
    card.style.removeProperty('--placement-layer');
  }
}

document.addEventListener('portfolio:layout', (event) => {
  const grid = document.querySelector('.project-grid');
  if (mobilePortfolio.matches || !grid) return;

  const origins = captureCardBounds(grid);
  introPending = false;
  layoutMode = event.detail === 'reset' ? 'initial' : event.detail;
  manualPositions.clear();
  if (event.detail === 'reset') startingOffsets.clear();
  grid.parentElement.scrollTop = 0;
  restoreLayout();
  animateLayout(grid, origins, grid.parentElement);
});

function relayoutFilteredCards(grid, origins) {
  introPending = false;
  restoreLayout();
  animateLayout(grid, origins);
}

function animateLayout(grid, origins, focusTarget) {
  const cards = visibleProjectCards(grid);
  if (!cards.length || reducedMotion.matches || typeof Element.prototype.animate !== 'function') {
    focusTarget?.focus({ preventScroll: true });
    return;
  }
  introGrid = grid;
  grid.inert = true;
  const animations = animateCardLayout(cards, origins);
  introAnimations = animations;
  Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
    if (introAnimations !== animations) return;
    stopIntro();
    focusTarget?.focus({ preventScroll: true });
  });
}

document.addEventListener('dragstart', (event) => {
  if (event.target.closest(cardSelector)) event.preventDefault();
});

document.addEventListener('pointerdown', (event) => {
  if (mobilePortfolio.matches || !event.isPrimary || event.button !== 0 || drag) return;
  if (event.pointerType === 'mouse') document.body.classList.add('is-left-button-held');
  suppressClick = false;
  const card = event.target.closest(cardSelector);
  if (!card || layoutMode === 'stacked' || activeProjectBook || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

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
  drag.position = {
    x: clamp(event.clientX - drag.offsetX - gridBounds.left, 0, gridBounds.width - drag.width),
    y: clamp(event.clientY - drag.offsetY - gridBounds.top, 0, gridBounds.height - drag.height),
  };
  card.style.translate = `${drag.position.x}px ${drag.position.y}px`;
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
  if (introPending || mobilePortfolio.matches || !event.target.matches?.(cardArtworkSelector)) return;
  cancelAnimationFrame(artworkLayoutFrame);
  artworkLayoutFrame = requestAnimationFrame(() => {
    if (!drag && !introGrid) restoreLayout();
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
  if (!link || layoutMode === 'stacked' || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const directions = { ArrowUp: [0, -16], ArrowDown: [0, 16], ArrowLeft: [-16, 0], ArrowRight: [16, 0] };
  const direction = directions[event.key];
  if (!direction) return;
  event.preventDefault();

  const card = link.closest(cardSelector);
  const bounds = card.getBoundingClientRect();
  const grid = card.parentElement;
  const boardBounds = grid.getBoundingClientRect();
  rememberManualPosition(card.dataset.project, {
    x: clamp(bounds.left - boardBounds.left + direction[0], 0, boardBounds.width - bounds.width),
    y: clamp(bounds.top - boardBounds.top + direction[1], 0, boardBounds.height - bounds.height),
  });
  applyPlacements(grid);
  card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  link.focus({ preventScroll: true });
});

restoreLayout();
document.addEventListener('DOMContentLoaded', async () => {
  const artwork = [...document.querySelectorAll(cardArtworkSelector)];
  await Promise.allSettled([document.fonts.ready, ...artwork.map((image) => image.decode())]);
  const grid = document.querySelector('.project-grid');
  const motion = introPending && !reducedMotion.matches;
  introPending = false;
  if (!grid || drag) return;
  const origins = motion && captureCardBounds(grid);
  restoreLayout();
  if (projectBookHistoryReturn) {
    grid.parentElement.scrollTop = projectBookHistoryReturn.scrollTop;
    window.scrollTo(0, projectBookHistoryReturn.pageScroll ?? 0);
  }
  if (origins && !mobilePortfolio.matches) animateLayout(grid, origins);
});
