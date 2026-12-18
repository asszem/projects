const projectBookHistoryReturn = performance.getEntriesByType('navigation')[0]?.type === 'back_forward'
  ? history.state?.projectBookOrigin
  : null;
const projectBookDashboardUrl = location.href;
const contactRoute = 'contact/';
const projectBookPages = new Map();
let projectBookDashboard;
let projectBookDashboardScroll;
let activeProjectBook;
let projectBookBusy = false;
let projectBookDetail;

function canAnimateProjectBook() {
  return !matchMedia('(prefers-reduced-motion: reduce)').matches && typeof Element.prototype.animate === 'function';
}

function createProjectBook(card, detail, header, view) {
  const bounds = card.getBoundingClientRect();
  const viewportWidth = document.documentElement.clientWidth;
  const mobile = mobilePortfolio.matches;
  const width = mobile ? viewportWidth : bounds.width;
  const left = (viewportWidth - width) / 2;
  const top = mobile ? 0 : (document.documentElement.clientHeight - bounds.height) / 2;
  const origin = { x: bounds.left - left, y: bounds.top - top, width: bounds.width };
  const pageScale = width / view.width;
  const book = document.createElement('div');
  book.className = 'project-book';
  book.classList.toggle('project-book-mobile', mobile);
  book.inert = true;
  book.setAttribute('aria-hidden', 'true');
  Object.assign(book.style, {
    left: `${left}px`, top: `${top}px`,
    width: `${width}px`, height: `${bounds.height}px`,
  });

  const page = document.createElement('div');
  page.className = 'project-book-page';
  const pageClip = document.createElement('div');
  pageClip.className = 'project-book-page-clip';
  const preview = document.createElement('div');
  preview.className = 'project-book-preview';
  preview.style.width = `${view.width}px`;
  preview.style.transform = `scale(${pageScale})`;
  const content = detail.cloneNode(true);
  content.removeAttribute('id');
  for (const element of content.querySelectorAll('[id]')) element.removeAttribute('id');
  if (mobile) preview.append(header.cloneNode(true));
  preview.append(content);
  const backdrop = projectBookBackdrop();
  backdrop.style.transform = `scale(${pageScale}) translateY(${mobile ? 0 : -view.headerBottom}px)`;
  pageClip.append(backdrop, preview);
  page.append(pageClip);

  const cover = document.createElement('div');
  cover.className = 'project-book-cover';
  if (mobile) cover.classList.add('opens-down');
  const front = card.cloneNode(true);
  front.classList.remove('is-highlighted', 'is-placed', 'is-filter-match', 'is-filtered-out');
  front.classList.add('project-book-front');
  front.style.cssText = '';
  front.style.width = `${card.offsetWidth}px`;
  front.style.height = `${card.offsetHeight}px`;
  if (mobile) {
    front.style.width = '100%';
    front.style.maxWidth = 'none';
  }
  for (const element of front.querySelectorAll('[id]')) element.removeAttribute('id');
  for (const image of front.querySelectorAll('[src]')) {
    image.src = new URL(image.getAttribute('src'), projectBookDashboardUrl).href;
  }
  front.querySelector('.project-book-content').remove();
  const back = document.createElement('div');
  back.className = 'project-book-back';
  cover.append(front, back);
  book.append(page, cover);
  document.body.append(book);
  card.classList.add('is-opening');
  return {
    animate: (reverse) => animateProjectBook(
      { book, cover, page, preview, content, backdrop, origin, view }, reverse,
    ),
    remove() {
      book.remove();
      card.classList.remove('is-opening');
    },
  };
}

function projectBookBackdrop() {
  const starfield = document.querySelector('.galaxy-map');
  const snapshot = document.createElement('canvas');
  snapshot.className = 'project-book-backdrop';
  snapshot.width = starfield.width;
  snapshot.height = starfield.height;
  snapshot.style.width = `${starfield.clientWidth}px`;
  snapshot.style.height = `${starfield.clientHeight}px`;
  snapshot.style.backgroundImage = getComputedStyle(starfield).backgroundImage;
  snapshot.getContext('2d')?.drawImage(starfield, 0, 0);
  return snapshot;
}

async function animateProjectBook({ book, cover, page, preview, content, backdrop, origin, view }, reverse) {
  const options = {
    easing: 'cubic-bezier(.25,.65,.25,1)',
    fill: 'both',
    direction: reverse ? 'reverse' : 'normal',
  };
  const vertical = cover.classList.contains('opens-down');
  const speed = reverse
    ? { centerMs: 280, turnMs: 420, holdMs: 0, expandMs: 520 }
    : JSON.parse(document.querySelector('.project-grid').dataset.projectCardOpeningAnimation)[vertical ? 'mobile' : 'desktop'];
  const { centerMs, turnMs, holdMs, expandMs } = speed;
  const axis = vertical ? 'X' : 'Y';
  const rotation = (degrees) => `perspective(1100px) rotate${axis}(${degrees}deg)`;
  const openCover = rotation(-180);
  const turnEnd = turnMs / (turnMs + holdMs);
  const downwardEasing = 'cubic-bezier(.42,0,.58,1)';
  const turnFrames = [
    { transform: rotation(0), easing: vertical ? downwardEasing : options.easing },
    // Let the front foreshorten before the cover crosses the edge-on position.
    ...(vertical ? [
      { transform: rotation(-82), offset: turnEnd * .68, easing: downwardEasing },
      { transform: rotation(-90), offset: turnEnd * .82, easing: downwardEasing },
    ] : []),
    { transform: openCover, offset: turnEnd },
    { transform: openCover },
  ];
  const turn = () => cover.animate(turnFrames, {
    ...options, easing: 'linear', duration: turnMs + holdMs,
  }).finished;
  const move = () => {
    const movement = { ...options, duration: centerMs };
    const animations = [book.animate([
      { transform: `translate(${origin.x}px, ${origin.y}px)`, width: `${origin.width}px` },
      { transform: 'none', width: book.style.width },
    ], movement).finished];
    if (vertical) {
      const front = cover.querySelector('.project-book-front');
      const { borderRadius, borderColor } = getComputedStyle(front);
      animations.push(front.animate([
        { borderRadius, borderColor },
        { borderRadius: '0px', borderColor: 'transparent' },
      ], movement).finished);
    }
    return Promise.all(animations);
  };

  if (reverse) {
    if (vertical) book.classList.add('is-covering-header');
    cover.style.transform = openCover;
  } else {
    await move();
    if (vertical) book.classList.add('is-covering-header');
    await turn();
  }

  const { width, scroll } = view;
  const headerBottom = vertical ? 0 : view.headerBottom;

  const scale = parseFloat(book.style.width) / width;
  const expansion = { ...options, easing: 'cubic-bezier(.35,0,.2,1)', duration: expandMs };
  const startTime = document.timeline.currentTime;
  const expand = (element, frames) => {
    const animation = element.animate(frames, expansion);
    if (startTime !== null) animation.startTime = startTime;
    return animation.finished;
  };
  const backdropPosition = `translateY(${-headerBottom}px)`;
  const animations = [
    expand(book, [
      { left: book.style.left, top: book.style.top, width: book.style.width, height: book.style.height },
      { left: '0px', top: `${headerBottom}px`, width: `${width}px`, height: `calc(100% - ${headerBottom}px)` },
    ]),
    expand(preview, [
      { transform: `scale(${scale}) translateY(0px)` },
      { transform: `scale(1) translateY(${vertical ? 0 : -scroll}px)` },
    ]),
    expand(cover, [
      { opacity: 1 },
      { offset: .5, opacity: 0 },
      { opacity: 0 },
    ]),
    expand(page, [
      { borderWidth: vertical ? '0px' : '1px', borderRadius: vertical ? '0px' : '.8125rem' },
      { borderWidth: '0px', borderRadius: '0px', boxShadow: 'none' },
    ]),
    expand(backdrop, [
      { transform: `scale(${scale}) ${backdropPosition}`, opacity: 1 },
      { transform: `scale(1) ${backdropPosition}`, opacity: 1 },
    ]),
  ];
  if (vertical && scroll) {
    animations.push(expand(content, [{ transform: 'none' }, { transform: `translateY(${-scroll}px)` }]));
  }
  await Promise.all(animations);

  if (reverse) {
    await turn();
    book.classList.remove('is-covering-header');
    await move();
  }
}

function projectBookViewport() {
  const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
  return {
    headerBottom: Math.max(0, headerBottom),
    width: document.documentElement.clientWidth,
    scroll: window.scrollY + Math.min(0, headerBottom),
  };
}

function measureProjectBookPage(header, detail) {
  // Measure the destination without replacing the board under the animation.
  const viewport = document.createElement('div');
  viewport.className = 'project-book-measure';
  viewport.inert = true;
  viewport.append(header.cloneNode(true), detail.cloneNode(true));
  document.body.append(viewport);
  const size = {
    headerBottom: viewport.firstElementChild.getBoundingClientRect().bottom,
    width: viewport.clientWidth,
    scroll: 0,
  };
  viewport.remove();
  return size;
}

function getProjectBookPage(slug, href) {
  if (projectBookPages.has(slug)) return projectBookPages.get(slug);

  const page = Object.fromEntries(Object.entries(translations).map(([locale, translation]) => {
    const dashboard = translation.nodes.find((node) => node.matches('.dashboard'));
    const template = slug === contactRoute
      ? dashboard.querySelector('.contact-page-content')
      : [...dashboard.querySelectorAll('.project-card')].find((item) => item.dataset.project === slug)
        .querySelector('.project-book-content');
    const nodes = [...template.content.cloneNode(true).children];
    for (const node of nodes) {
      for (const element of [node, ...node.querySelectorAll('[href], [src], [poster], source[srcset]')]) {
        for (const attribute of ['href', 'src', 'poster', 'srcset']) {
          const value = element.getAttribute(attribute);
          if (value && !value.startsWith('#')) element.setAttribute(attribute, new URL(value, href).href);
        }
      }
    }
    return [locale, { nodes, title: template.dataset.title, description: template.dataset.description }];
  }));
  projectBookPages.set(slug, page);
  return page;
}

function showProjectBookDetail(page) {
  showPortfolioPage(page);
  window.scrollTo(0, 0);
}

async function openProjectBook(card, page, href) {
  const { nodes } = page[document.documentElement.lang];
  const detail = nodes.find((node) => node.matches('main'));
  projectBookDashboardScroll = {
    page: window.scrollY,
    board: document.querySelector('.dashboard').scrollTop,
  };
  projectBookDetail = card?.dataset.project ?? contactRoute;
  const reveal = () => {
    if (href) {
      // Keep the dashboard's favicon URL stable when history changes the document URL.
      const icon = document.querySelector('link[rel="icon"]');
      if (icon) icon.href = icon.href;
      history.pushState({ projectBookRoute: projectBookDetail }, '', href);
    }
    showProjectBookDetail(page);
    detail.focus({ preventScroll: true });
  };
  if (!card?.offsetWidth || !canAnimateProjectBook()) {
    reveal();
    return;
  }

  const header = nodes.find((node) => node.matches('.site-header'));
  activeProjectBook = createProjectBook(card, detail, header, measureProjectBookPage(header, detail));
  try {
    await activeProjectBook.animate(false);
  } finally {
    reveal();
    activeProjectBook.remove();
    activeProjectBook = null;
  }
}

async function closeProjectBook() {
  const detail = document.querySelector('.detail-page');
  const header = document.querySelector('.site-header');
  const previousView = projectBookViewport();
  const slug = projectBookDetail;
  projectBookDetail = null;
  window.scrollTo(0, 0);
  showPortfolioPage(projectBookDashboard);
  window.scrollTo(0, projectBookDashboardScroll.page);
  document.querySelector('.dashboard').scrollTop = projectBookDashboardScroll.board;
  if (slug === contactRoute) {
    document.querySelector('.header-nav [data-contact-link]')?.focus({ preventScroll: true });
    return;
  }
  const card = [...document.querySelectorAll('.project-grid > .project-card')]
    .find((candidate) => candidate.dataset.project === slug);
  card?.querySelector('.project-detail-link')?.focus({ preventScroll: true });
  if (!card?.offsetWidth || !canAnimateProjectBook()) return;

  activeProjectBook = createProjectBook(card, detail, header, previousView);
  try {
    await activeProjectBook.animate(true);
  } finally {
    activeProjectBook.remove();
    activeProjectBook = null;
  }
}

document.addEventListener('click', async (event) => {
  if (event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  if (event.target.closest('.subpage-header .back-link') && history.state?.projectBookRoute) {
    event.preventDefault();
    if (!projectBookBusy) {
      projectBookDashboardScroll = { page: 0, board: 0 };
      history.back();
    }
    return;
  }

  const projectLink = event.target.closest('.project-grid .project-detail-link');
  const contactLink = document.querySelector('.dashboard')
    ? event.target.closest('[data-contact-link]')
    : null;
  const link = projectLink ?? contactLink;
  if (!link) return;
  const card = projectLink?.closest('.project-card');
  const selection = window.getSelection();
  if (card && selection && !selection.isCollapsed && selection.containsNode(card, true)) {
    event.preventDefault();
    return;
  }

  event.preventDefault();
  if (projectBookBusy) return;
  projectBookBusy = true;
  try {
    projectBookDashboard = translations;
    history.scrollRestoration = 'manual';
    const href = link.href;
    const page = getProjectBookPage(card?.dataset.project ?? contactRoute, href);
    history.replaceState({
      ...history.state,
      projectBookOrigin: captureProjectBookLayout(),
    }, '');
    await openProjectBook(card, page, href);
  } catch {
    location.assign(link.href);
  } finally {
    projectBookBusy = false;
    await syncProjectBookHistory();
  }
});

async function syncProjectBookHistory() {
  if (!projectBookDashboard || projectBookBusy) return;
  const slug = history.state?.projectBookRoute;
  if ((slug ?? null) === (projectBookDetail ?? null)) return;

  projectBookBusy = true;
  try {
    if (!slug) {
      await closeProjectBook();
    } else {
      const card = [...document.querySelectorAll('.project-grid > .project-card')]
        .find((candidate) => candidate.dataset.project === slug);
      const page = projectBookPages.get(slug);
      if (page && (card || slug === contactRoute)) await openProjectBook(card, page);
      else if (page) {
        projectBookDetail = slug;
        showProjectBookDetail(page);
      } else {
        location.reload();
        return;
      }
    }
  } finally {
    projectBookBusy = false;
  }
  if ((history.state?.projectBookRoute ?? null) !== (projectBookDetail ?? null)) {
    await syncProjectBookHistory();
  }
}

window.addEventListener('popstate', syncProjectBookHistory);
