/* Read-only frontend for the independently hosted PHP API. No credentials. */
(() => {
  const host = document.querySelector('[data-api-list], [data-api-reader]');
  if (!host) return;
  const base = new URL(host.dataset.api);
  const status = document.getElementById('api-status');
  const reader = host.hasAttribute('data-api-reader');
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

  function node(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }
  async function get(route, params = {}) {
    const url = new URL(base);
    url.searchParams.set('route', route);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(15000) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Notes could not be loaded.');
    return data;
  }
  function entry(post) {
    const article = node('article', 'entry');
    article.dataset.topic = post.topic.toLowerCase();
    const link = node('a', 'entry-link');
    const url = new URL(host.dataset.reader, location.origin); url.searchParams.set('id', post.id); link.href = url;
    const date = new Date(post.published_at);
    const dates = node('div', 'entry-date');
    const time = node('time', '', date.toLocaleDateString('en-US', { month: 'short', day: '2-digit' }));
    time.dateTime = date.toISOString(); dates.append(time, node('span', '', String(date.getFullYear())));
    const copy = node('div'); copy.append(node('span', 'topic-label', post.topic), node('h3', '', post.title), node('p', '', post.summary));
    link.append(dates, copy, node('span', 'entry-reading', 'Read ↗')); article.append(link); return article;
  }
  async function load() {
    try {
      if (reader) {
        const id = new URLSearchParams(location.search).get('id');
        if (!/^[1-9][0-9]*$/.test(id || '')) throw new Error('Note not found.');
        const post = await get('posts/' + id);
        if (post.status !== 'published') throw new Error('Note not found.');
        document.getElementById('api-title').textContent = post.title;
        document.getElementById('api-topic').textContent = post.topic;
        const time = document.getElementById('api-date'), date = new Date(post.published_at);
        time.textContent = date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }); time.dateTime = date.toISOString();
        document.title = post.title + ' — Hyuna Park';
        const rendered = window.marked.parse(post.body, { gfm: true, breaks: false });
        document.getElementById('api-content').replaceChildren(...cleanHtml(rendered).childNodes);
        status.hidden = true;
        return;
      }
      const first = await get('posts', { per_page: 100 }); const posts = [...first.posts];
      for (let page = 2; page <= first.pages; page++) posts.push(...(await get('posts', { page, per_page: 100 })).posts);
      const list = document.getElementById('note-list'), empty = document.getElementById('empty-state');
      document.querySelectorAll('#note-list [data-topic]').forEach(el => el.remove());
      posts.filter(p => p.status === 'published').forEach(post => list.insertBefore(entry(post), empty));
      status.textContent = posts.length ? 'Published notes' : 'The notebook is ready. New notes will appear here.';
      document.dispatchEvent(new Event('notes-updated'));
    } catch (error) {
      status.hidden = false;
      status.textContent = reader ? 'This note is unavailable. Return to the blog and try again.' : 'Live notes are not available yet. The sample notes below are for the design preview.';
      if (reader) document.getElementById('api-title').textContent = 'Note unavailable';
    }
  }
  load();
})();
