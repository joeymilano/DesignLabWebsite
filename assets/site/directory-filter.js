// The journal and tools directories share category filters in both languages.
const filterBar = document.getElementById('filterBar');
const buttons = [...filterBar.querySelectorAll('[data-filter]')];
const cards = document.querySelectorAll('.card[data-category]');
const emptyState = document.getElementById('emptyState');
const otherEditions = document.querySelectorAll('a[hreflang]');

function applyFilter() {
  const url = new URL(location.href);
  const requested = url.searchParams.get('category');
  const category = buttons.some(button => button.dataset.filter === requested) ? requested : 'all';
  for (const button of buttons) {
    const active = button.dataset.filter === category;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  }
  let visible = 0;
  for (const card of cards) {
    const show = category === 'all' || card.dataset.category === category;
    card.style.display = show ? '' : 'none';
    if (show) visible++;
  }
  emptyState.style.display = visible ? 'none' : 'block';
  for (const link of otherEditions) {
    const alternate = new URL(link.href);
    if (category === 'all') alternate.searchParams.delete('category');
    else alternate.searchParams.set('category', category);
    link.href = alternate.href;
  }
}

filterBar.addEventListener('click', event => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  const url = new URL(location.href);
  if (button.dataset.filter === 'all') url.searchParams.delete('category');
  else url.searchParams.set('category', button.dataset.filter);
  history.replaceState(null, '', url);
  applyFilter();
});
addEventListener('pageshow', applyFilter);
applyFilter();
