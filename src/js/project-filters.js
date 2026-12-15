{
  const filtersByLanguage = new Map();

  function selectedFilters() {
    const language = document.documentElement.lang;
    if (!filtersByLanguage.has(language)) {
      filtersByLanguage.set(language, { category: new Set(), status: new Set() });
    }
    return filtersByLanguage.get(language);
  }

  function updateFilters(animateMatches) {
    const selected = selectedFilters();
    const categoryActive = selected.category.size > 0;
    const statusActive = selected.status.size > 0;
    for (const button of document.querySelectorAll('button[data-project-filter]')) {
      button.setAttribute('aria-pressed', selected[button.dataset.projectFilter].has(button.value));
    }
    const grid = document.querySelector('.project-grid');
    if (!grid) return;
    let origins;
    for (const card of grid.children) {
      const hidden = categoryActive && !selected.category.has(card.dataset.category);
      const dimmed = statusActive && !selected.status.has(card.dataset.status);
      const emphasized = (categoryActive || statusActive) && !hidden && !dimmed;
      const newlyEmphasized = emphasized && !card.classList.contains('is-filter-match');
      if (hidden !== card.classList.contains('is-category-hidden')) {
        origins ??= captureCardBounds(grid);
        card.classList.toggle('is-category-hidden', hidden);
      }
      card.classList.toggle('is-filtered-out', dimmed);
      card.classList.toggle('is-filter-match', emphasized);
      if (animateMatches && statusActive && newlyEmphasized) wiggleProjectCard(card);
    }
    if (origins) relayoutFilteredCards(grid, origins);
  }

  document.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-project-filter]');
    if (!button) return;
    const field = button.dataset.projectFilter;
    const values = selectedFilters()[field];
    if (values.has(button.value)) values.delete(button.value);
    else values.add(button.value);
    updateFilters(field === 'status');
  });

  document.addEventListener('portfolio:languagechange', () => updateFilters(true));
}
