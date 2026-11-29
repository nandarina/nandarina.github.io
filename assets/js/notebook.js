(() => {
  const buttons = [...document.querySelectorAll('[data-filter]')];
  const search = document.getElementById('note-search');
  const params = new URLSearchParams(location.search);
  let topic = params.get('topic') || 'all';
  if (!buttons.some(b => b.dataset.filter === topic)) topic = 'all';
  search.value = params.get('q') || '';
  function update(sync = true) {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === topic)));
    document.querySelectorAll('[data-topic]').forEach(entry => {
      entry.hidden = (topic !== 'all' && entry.dataset.topic !== topic) || !entry.textContent.toLowerCase().includes(query);
      if (!entry.hidden) count++;
    });
    document.getElementById('empty-state').hidden = count > 0;
    document.getElementById('result-count').textContent = `${count} ${count === 1 ? 'note' : 'notes'}`;
    if (sync) {
      const url = new URL(location.href);
      if (topic === 'all') url.searchParams.delete('topic'); else url.searchParams.set('topic', topic);
      if (query) url.searchParams.set('q', search.value.trim()); else url.searchParams.delete('q');
      history.replaceState(null, '', url);
    }
  }
  buttons.forEach(b => b.addEventListener('click', () => { topic = b.dataset.filter; update(); }));
  search.addEventListener('input', () => update());
  document.getElementById('reset-search').addEventListener('click', () => { topic = 'all'; search.value = ''; update(); search.focus(); });
  document.addEventListener('notes-updated', () => update(false));
  update(false);
})();
