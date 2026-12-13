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

function createProjectBook(card, detail, previousView) {
  const bounds = card.getBoundingClientRect();
  const viewportWidth = document.documentElement.clientWidth;
  const pageScale = bounds.width / viewportWidth;
  const book = document.createElement('div');
  book.className = 'project-book';
  book.inert = true;
  book.setAttribute('aria-hidden', 'true');
  Object.assign(book.style, {
    left: `${bounds.left}px`, top: `${bounds.top}px`,
    width: `${bounds.width}px`, height: `${bounds.height}px`,
  });

  const page = document.createElement('div');
  page.className = 'project-book-page';
  const pageClip = document.createElement('div');
  pageClip.className = 'project-book-page-clip';
  const preview = document.createElement('div');
  preview.className = 'project-book-preview';
  preview.style.width = `${viewportWidth}px`;
  preview.style.transform = `scale(${pageScale})`;
  const content = detail.cloneNode(true);
  content.removeAttribute('id');
  for (const element of content.querySelectorAll('[id]')) element.removeAttribute('id');
  preview.append(content);
  pageClip.append(preview);
  page.append(pageClip);

  const cover = document.createElement('div');
  cover.className = 'project-book-cover';
  if (mobilePortfolio.matches) {
    const aboveMidpoint = bounds.top + bounds.height / 2 < window.innerHeight / 2;
    cover.classList.add(aboveMidpoint ? 'opens-down' : 'opens-up');
  }
  const front = card.cloneNode(true);
  front.classList.remove('is-highlighted', 'is-placed', 'is-filter-match', 'is-filtered-out');
  front.classList.add('project-book-front');
  front.style.cssText = '';
  front.style.width = `${card.offsetWidth}px`;
  front.style.height = `${card.offsetHeight}px`;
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
    animate: (reverse, prepare) => animateProjectBook(book, cover, page, preview, previousView, reverse, prepare),
    remove() {
      book.remove();
      card.classList.remove('is-opening');
    },
  };
}

async function animateProjectBook(book, cover, page, preview, previousView, reverse, prepare) {
  const options = {
    easing: 'cubic-bezier(.25,.65,.25,1)',
    fill: 'both',
    direction: reverse ? 'reverse' : 'normal',
  };
  const vertical = cover.matches('.opens-up, .opens-down');
  const axis = vertical ? 'X' : 'Y';
  const angle = cover.classList.contains('opens-up') ? 180 : -180;
  const turn = cover.animate([
    { transform: `perspective(1100px) rotate${axis}(0)` },
    { transform: `perspective(1100px) rotate${axis}(${angle}deg)` },
  ], { ...options, duration: 420 });
  if (reverse) turn.pause();
  else await turn.finished;

  prepare?.();
  const { headerBottom, width, scroll } = previousView ?? projectBookViewport();
  preview.style.width = `${width}px`;

  const scale = parseFloat(book.style.width) / width;
  const expansion = { ...options, duration: 320 };
  const animations = [
    book.animate([
      { left: book.style.left, top: book.style.top, width: book.style.width, height: book.style.height },
      { left: '0px', top: `${headerBottom}px`, width: `${width}px`, height: `calc(100% - ${headerBottom}px)` },
    ], expansion).finished,
    preview.animate([
      { transform: `scale(${scale})` },
      { transform: `translateY(${-scroll}px)` },
    ], expansion).finished,
    page.animate([
      { borderWidth: '1px', borderRadius: '.8125rem' },
      { borderWidth: '0px', borderRadius: '0px', boxShadow: 'none', backgroundColor: reverse ? 'var(--paper)' : 'transparent' },
    ], expansion).finished,
  ];
  if (reverse) {
    const starfield = document.querySelector('.galaxy-map');
    const snapshot = document.createElement('canvas');
    snapshot.className = 'project-book-backdrop';
    snapshot.width = starfield.width;
    snapshot.height = starfield.height;
    snapshot.style.width = `${starfield.clientWidth}px`;
    snapshot.style.height = `${starfield.clientHeight}px`;
    snapshot.style.backgroundImage = getComputedStyle(starfield).backgroundImage;
    snapshot.getContext('2d')?.drawImage(starfield, 0, 0);
    preview.before(snapshot);
    animations.push(snapshot.animate([
      { transform: `scale(${scale}) translateY(${-headerBottom}px)`, opacity: 0 },
      { transform: `translateY(${-headerBottom}px)`, opacity: 1 },
    ], expansion).finished);
  }
  await Promise.all(animations);

  if (reverse) {
    turn.play();
    await turn.finished;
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
      for (const element of [node, ...node.querySelectorAll('[href], [src], source[srcset]')]) {
        for (const attribute of ['href', 'src', 'srcset']) {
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
  const detail = page[document.documentElement.lang].nodes.find((node) => node.matches('main'));
  projectBookDashboardScroll = {
    page: window.scrollY,
    board: document.querySelector('.dashboard').scrollTop,
  };
  projectBookDetail = card?.dataset.project ?? contactRoute;
  const reveal = () => {
    if (href) history.pushState({ projectBookRoute: projectBookDetail }, '', href);
    showProjectBookDetail(page);
    if (!card) detail.focus({ preventScroll: true });
  };
  if (!card?.offsetWidth || !canAnimateProjectBook()) {
    reveal();
    return;
  }

  activeProjectBook = createProjectBook(card, detail);
  try {
    await activeProjectBook.animate(false, () => {
      detail.classList.add('is-book-revealing');
      reveal();
    });
  } finally {
    if (translations !== page) reveal();
    detail.classList.remove('is-book-revealing');
    activeProjectBook.remove();
    activeProjectBook = null;
  }
}

async function closeProjectBook() {
  const detail = document.querySelector('.detail-page');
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
  if (!card?.offsetWidth || !canAnimateProjectBook()) return;

  activeProjectBook = createProjectBook(card, detail, previousView);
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
      if (projectBookDetail === contactRoute) projectBookDashboardScroll = { page: 0, board: 0 };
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
