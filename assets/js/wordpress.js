/* Public reads only. Authentication and editing stay in WordPress. */
(() => {
  const host = document.querySelector('[data-wordpress-list], [data-wordpress-reader]');
  if (!host) return;
  const base = new URL(host.dataset.api);
  const status = document.getElementById('wordpress-status');
  const reader = host.hasAttribute('data-wordpress-reader');

  function text(html) {
    return new DOMParser().parseFromString(html || '', 'text/html').body.textContent || '';
  }
  function safeUrl(value) {
    if (!value) return null;
    try {
      const url = new URL(value, base);
      if (url.protocol === 'http:' && url.hostname === base.hostname) url.protocol = 'https:';
      return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : null;
    } catch { return null; }
  }
  function cleanHtml(html) {
    const doc = new DOMParser().parseFromString(html || '', 'text/html');
    const allowed = new Set('p br hr h2 h3 h4 h5 h6 ul ol li blockquote pre code strong em b i del s a img figure figcaption table thead tbody tr th td span div sub sup details summary'.split(' '));
    doc.querySelectorAll('script,style,iframe,object,embed,form,input,button,template,svg,math').forEach(el => el.remove());
    for (const el of [...doc.body.querySelectorAll('*')]) {
      if (!allowed.has(el.localName)) { el.replaceWith(...el.childNodes); continue; }
      const values = Object.fromEntries([...el.attributes].map(a => [a.name, a.value]));
      for (const attr of [...el.attributes]) el.removeAttribute(attr.name);
      if (el.localName === 'a') {
        const href = safeUrl(values.href);
        if (href) el.setAttribute('href', href);
        el.setAttribute('rel', 'noopener noreferrer');
      }
      if (el.localName === 'img') {
        const src = safeUrl(values.src);
        if (!src || !/^https?:/.test(src)) { el.remove(); continue; }
        el.setAttribute('src', src);
        el.setAttribute('alt', values.alt || '');
        el.setAttribute('loading', 'lazy');
      }
      for (const attr of ['colspan', 'rowspan']) {
        if (/^[1-9][0-9]?$/.test(values[attr] || '')) el.setAttribute(attr, values[attr]);
      }
    }
    return doc.body;
  }
  async function get(route, params = {}) {
    const url = new URL(base);
    url.searchParams.set('rest_route', '/wp/v2/' + route);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('Published content could not be loaded.');
    return { data: await response.json(), pages: Number(response.headers.get('X-WP-TotalPages') || 1) };
  }
  const topics = new Map([
    ['ai', 'AI'], ['artificial intelligence', 'AI'], ['인공지능', 'AI'],
    ['math', 'Math'], ['수학', 'Math'], ['algorithms', 'Algorithms'], ['algorithm', 'Algorithms'],
    ['백준', 'Algorithms'], ['development', 'Development'], ['개발', 'Development'],
    ['certification', 'Certification'], ['자격증', 'Certification'], ['study', 'Study'], ['공부', 'Study']
  ]);
  function topic(post) {
    for (const term of (post._embedded?.['wp:term'] || []).flat()) {
      const result = topics.get((term.slug || '').toLowerCase()) || topics.get((term.name || '').toLowerCase());
      if (result) return result;
    }
    return 'Study';
  }
  function element(tag, cls, value) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (value) el.textContent = value;
    return el;
  }
  function date(post) {
    return new Date(post.date_gmt ? post.date_gmt + 'Z' : post.date);
  }
  function entry(post) {
    const article = element('article', 'entry');
    article.dataset.topic = topic(post).toLowerCase();
    article.dataset.wordpress = String(post.id);
    const link = element('a', 'entry-link');
    const url = new URL(host.dataset.reader, location.origin);
    url.searchParams.set('id', post.id);
    link.href = url.href;
    const dates = element('div', 'entry-date');
    const time = element('time', '', date(post).toLocaleDateString('en-US', { month: 'short', day: '2-digit' }));
    time.dateTime = date(post).toISOString();
    dates.append(time, element('span', '', String(date(post).getFullYear())));
    const copy = element('div');
    copy.append(element('span', 'topic-label', topic(post)), element('h3', '', text(post.title?.rendered) || 'Untitled note'), element('p', '', text(post.excerpt?.rendered).slice(0, 220)));
    link.append(dates, copy, element('span', 'entry-reading', 'Read ↗'));
    article.append(link);
    return article;
  }
  async function load() {
    try {
      const categories = (await get('categories', { slug: host.dataset.category })).data;
      if (!Array.isArray(categories) || !categories.length) {
        if (reader) throw new Error('This note is not available.');
        status.textContent = 'Sample notes are shown while the notebook is being set up.';
        return;
      }
      const category = categories[0].id;
      if (reader) {
        const id = new URLSearchParams(location.search).get('id');
        if (!/^[1-9][0-9]*$/.test(id || '')) throw new Error('This note is not available.');
        const post = (await get('posts/' + id, { _embed: 'wp:term' })).data;
        if (post.status !== 'publish' || post.content?.protected || !post.categories?.includes(category)) throw new Error('This note is not available.');
        const title = text(post.title?.rendered) || 'Untitled note';
        document.getElementById('wp-title').textContent = title;
        document.getElementById('wp-topic').textContent = topic(post);
        const time = document.getElementById('wp-date');
        time.textContent = date(post).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        time.dateTime = date(post).toISOString();
        document.title = title + ' — Hyuna Park';
        document.getElementById('wp-content').replaceChildren(...cleanHtml(post.content.rendered).childNodes);
        status.hidden = true;
        return;
      }
      const params = { status: 'publish', categories: category, per_page: 100, _embed: 'wp:term' };
      const first = await get('posts', params);
      const posts = [...first.data];
      for (let page = 2; page <= first.pages; page++) posts.push(...(await get('posts', { ...params, page })).data);
      const published = posts.filter(p => p.status === 'publish' && !p.content?.protected);
      // Replace demo rows only after all API requests have succeeded.
      if (published.length) {
        document.querySelectorAll('#note-list [data-topic]').forEach(el => el.remove());
        const list = document.getElementById('note-list');
        const empty = document.getElementById('empty-state');
        for (const post of published) list.insertBefore(entry(post), empty);
        status.textContent = 'Published notes';
      } else {
        status.textContent = 'Sample notes are shown until the first note is published.';
      }
      document.dispatchEvent(new Event('notes-updated'));
    } catch (error) {
      status.hidden = false;
      status.textContent = reader ? 'This note is unavailable. Please return to the blog and try again.' : 'Live notes could not be loaded. Sample notes are shown below.';
      if (reader) document.getElementById('wp-title').textContent = 'Note unavailable';
    }
  }
  load();
})();
