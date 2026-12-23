function stackedCardPositions(cards, area) {
  let y = 0;
  return new Map(cards.map(({ slug, width, height }) => {
    const position = { x: (area.width - width) / 2, y };
    y += height + area.gap;
    return [slug, position];
  }));
}

function spreadCardPositions(cards, area) {
  const { width, gap } = area;
  // Find the shortest arrangement of rows while keeping project order.
  const remainingHeight = new Array(cards.length + 1).fill(Infinity);
  const nextRow = [];
  remainingHeight[cards.length] = 0;
  for (let start = cards.length - 1; start >= 0; start--) {
    let rowWidth = 0;
    let rowHeight = 0;
    for (let end = start; end < cards.length; end++) {
      rowWidth += cards[end].width + (end === start ? 0 : gap);
      if (end > start && rowWidth > width) break;
      rowHeight = Math.max(rowHeight, cards[end].height);
      const height = rowHeight + gap + remainingHeight[end + 1];
      if (height <= remainingHeight[start]) {
        remainingHeight[start] = height;
        nextRow[start] = { end: end + 1, width: rowWidth, height: rowHeight };
      }
    }
  }

  const rows = [];
  for (let start = 0; start < cards.length; start = nextRow[start].end) rows.push(nextRow[start]);
  const extraSpace = Math.max(0, area.height - (remainingHeight[0] - gap));
  const verticalSpace = Math.min(2 * gap, extraSpace / (rows.length + 1));
  const positions = new Map();
  let start = 0;
  let y = extraSpace / 2 - (rows.length - 1) * verticalSpace / 2;
  for (const row of rows) {
    let x = Math.max(0, (width - row.width) / 2);
    for (const card of cards.slice(start, row.end)) {
      positions.set(card.slug, { x, y });
      x += card.width + gap;
    }
    start = row.end;
    y += row.height + gap + verticalSpace;
  }
  return positions;
}

function circleCardPositions(cards, area) {
  const { width, gap } = area;
  const maxWidth = Math.max(...cards.map((card) => card.width));
  const maxRadius = Math.max(0, (width - maxWidth) / 2);
  const step = 2 * Math.PI / cards.length;
  let best;

  for (const fraction of [.7, .85, 1]) {
    const radiusX = maxRadius * fraction;
    for (let phase = 0; phase < 24; phase++) {
      // Start in the upper left and vary the angle to give neighboring cards room.
      const angle = -Math.PI + .1 + phase * (Math.PI / 2 - .2) / 24;
      const ring = cards.map((card, index) => {
        const theta = angle + index * step;
        return { ...card, x: (width - card.width) / 2 + radiusX * Math.cos(theta), sine: Math.sin(theta) };
      });
      let radiusY = radiusX * .55;
      for (let index = 0; index < ring.length; index++) {
        const first = ring[index];
        for (const second of ring.slice(index + 1)) {
          if (first.x + first.width + gap <= second.x || second.x + second.width + gap <= first.x) continue;
          const separation = Math.abs(first.sine - second.sine);
          radiusY = Math.max(radiusY, ((first.height + second.height) / 2 + gap) / separation);
        }
      }
      if (!Number.isFinite(radiusY)) continue;

      const top = Math.min(...ring.map((card) => card.sine * radiusY - card.height / 2));
      const bottom = Math.max(...ring.map((card) => card.sine * radiusY + card.height / 2));
      const height = bottom - top;
      if (!best || height < best.height) best = { ring, radiusY, top, height };
    }
  }

  const offset = Math.max(0, (area.height - best.height) / 2) - best.top;
  return new Map(best.ring.map(({ slug, x, height, sine }) => [
    slug, { x, y: offset + sine * best.radiusY - height / 2 },
  ]));
}

function animateCardLayout(cards, origins) {
  return cards.map((card) => {
    const before = origins.get(card);
    const after = card.getBoundingClientRect();
    const keyframes = before ? [
      { transform: `translate(${before.left - after.left}px, ${before.top - after.top}px)` },
      { transform: 'none' },
    ] : [{ opacity: 0 }, { opacity: 1 }];
    return card.animate(keyframes, { duration: 600, easing: 'cubic-bezier(.25,.65,.25,1)', fill: 'both' });
  });
}

{
  let menu;
  let previousFocus;
  let gridOverlay;
  let overlayFrame;
  let contextMenuGrid = false;
  let editorGrid = false;

  function drawPlacementGrid() {
    const grid = document.querySelector('.project-grid');
    if (!grid) {
      gridOverlay.hidden = true;
      overlayFrame = requestAnimationFrame(drawPlacementGrid);
      return;
    }
    gridOverlay.hidden = false;
    const area = availableArea(grid);
    const { left, top } = grid.getBoundingClientRect();
    const height = document.documentElement.clientHeight;
    const scale = window.devicePixelRatio || 1;
    const viewportWidth = document.documentElement.clientWidth;
    const pixelWidth = Math.round(viewportWidth * scale);
    const pixelHeight = Math.round(height * scale);
    if (gridOverlay.width !== pixelWidth) gridOverlay.width = pixelWidth;
    if (gridOverlay.height !== pixelHeight) gridOverlay.height = pixelHeight;
    const context = gridOverlay.getContext('2d');
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, viewportWidth, height);

    const cellWidth = area.width / positionGridSize;
    const boardHeight = layoutMode === 'initial' ? grid.clientHeight : area.height;
    const cellHeight = boardHeight / positionGridSize;
    context.strokeStyle = '#b8ccff';
    context.beginPath();
    context.rect(left + .5, top + .5, area.width - 1, boardHeight - 1);
    for (let index = 1; index < positionGridSize; index++) {
      const x = left + index * cellWidth;
      const y = top + index * cellHeight;
      context.moveTo(x, top);
      context.lineTo(x, top + boardHeight);
      context.moveTo(left, y);
      context.lineTo(left + area.width, y);
    }
    context.stroke();

    function dot(x, y, radius, color) {
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fillStyle = color;
      context.fill();
    }

    const bounds = visibleProjectCards(grid).map((card) => card.getBoundingClientRect());
    for (const box of bounds) {
      dot(box.left + box.width / 2, box.top + box.height / 2, 7, '#ff2929');
    }
    for (const box of bounds) {
      dot(box.left, box.top, 4, '#ffe600');
    }
    overlayFrame = requestAnimationFrame(drawPlacementGrid);
  }

  function updatePlacementGrid() {
    if (editorGrid || contextMenuGrid) {
      if (gridOverlay) return;
      gridOverlay = document.createElement('canvas');
      gridOverlay.className = 'card-placement-overlay';
      gridOverlay.setAttribute('aria-hidden', 'true');
      document.body.append(gridOverlay);
      drawPlacementGrid();
    } else if (gridOverlay) {
      cancelAnimationFrame(overlayFrame);
      gridOverlay.remove();
      gridOverlay = null;
    }
  }

  document.addEventListener('portfolio:editor-guides', (event) => {
    editorGrid = event.detail;
    updatePlacementGrid();
  });

  function closeMenu(restoreFocus = false) {
    if (!menu) return;
    menu.hidden = true;
    menu = null;
    if (restoreFocus && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  function showMenu(board, x, y) {
    closeMenu();
    previousFocus = document.activeElement;
    menu = board.querySelector('.project-layout-menu');
    menu.hidden = false;
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(0, Math.min(x, document.documentElement.clientWidth - width))}px`;
    menu.style.top = `${Math.max(0, Math.min(y, document.documentElement.clientHeight - height))}px`;
    menu.querySelector('button').focus({ preventScroll: true });
  }

  document.addEventListener('contextmenu', (event) => {
    if (mobilePortfolio.matches) return;
    const board = event.target.closest('.dashboard');
    if (!board) return;
    if (event.ctrlKey) {
      event.preventDefault();
      closeMenu();
      contextMenuGrid = !contextMenuGrid;
      updatePlacementGrid();
      return;
    }
    if (event.target.closest('.project-url')) return;
    event.preventDefault();
    showMenu(board, event.clientX, event.clientY);
  });

  document.addEventListener('pointerdown', (event) => {
    if (menu && !menu.contains(event.target)) closeMenu();
  });

  document.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-project-layout]');
    if (!button || !menu?.contains(button)) return;
    const layout = button.dataset.projectLayout;
    closeMenu(true);
    document.dispatchEvent(new CustomEvent('portfolio:layout', { detail: layout }));
  });

  document.addEventListener('keydown', (event) => {
    if (mobilePortfolio.matches) return;
    const board = event.target.closest('.dashboard');
    if (board && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
      event.preventDefault();
      const bounds = event.target.getBoundingClientRect();
      showMenu(board, bounds.left + 12, bounds.top + 12);
      return;
    }
    if (!menu) return;

    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault();
      closeMenu(true);
      return;
    }

    const items = [...menu.querySelectorAll('button')];
    const current = items.indexOf(document.activeElement);
    const next = {
      ArrowDown: (current + 1) % items.length,
      ArrowUp: (current + items.length - 1) % items.length,
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[next].focus({ preventScroll: true });
  });

  document.addEventListener('portfolio:languagechange', () => closeMenu());
  window.addEventListener('resize', () => closeMenu(true));
  mobilePortfolio.addEventListener('change', () => {
    if (mobilePortfolio.matches) {
      contextMenuGrid = false;
      updatePlacementGrid();
    }
  });
}
