(() => {
  const el = id => document.getElementById(id);
  const endpoint = new URL('../index.php', location.href);
  let csrf = '', current = null, dirty = false, busy = false, slugEdited = false;
  function message(value, error = false) { el('message').textContent = value; el('message').classList.toggle('error', error); }
  function setBusy(value) {
    busy = value; el('save').disabled = value;
    document.querySelectorAll('#editor-form input, #editor-form textarea, #editor-form select, #new-note, #logout').forEach(field => { field.disabled = value; });
  }
  async function api(route, method = 'GET', payload) {
    const url = new URL(endpoint); url.searchParams.set('route', route);
    const headers = {};
    if (method !== 'GET') headers['X-CSRF-Token'] = csrf;
    const options = { method, credentials: 'same-origin', headers };
    if (payload instanceof FormData) options.body = payload;
    else if (payload !== undefined) { headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(payload); }
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) {
      if (response.status === 401) showLogin();
      throw new Error(data.error || 'The request failed.');
    }
    return data;
  }
  function showLogin() { el('workspace').hidden = true; el('logout').hidden = true; el('login-panel').hidden = false; }
  async function refreshSession() {
    const session = await api('session'); csrf = session.csrf;
    if (session.authenticated) await showWorkspace(); else { showLogin(); message('Sign in to your notebook.'); }
  }
  async function showWorkspace() {
    el('workspace').hidden = false; el('logout').hidden = false; el('login-panel').hidden = true;
    await list(); message('Your private writing workspace is ready.');
  }
  // Keep query parameters separate from the route; avoid URL rewriting requirements on shared hosting.
  async function allPosts() {
    const posts = []; let pages = 1;
    for (let page = 1; page <= pages; page++) {
      const url = new URL(endpoint); url.searchParams.set('route', 'admin/posts'); url.searchParams.set('page', page); url.searchParams.set('per_page', 100);
      const response = await fetch(url, { credentials: 'same-origin' }); const data = await response.json();
      if (!response.ok) { if (response.status === 401) showLogin(); throw new Error(data.error || 'Cannot load notes.'); }
      posts.push(...data.posts); pages = data.pages;
    }
    return posts;
  }
  async function list() {
    const posts = await allPosts(); const ul = el('notes-list'); ul.replaceChildren();
    if (!posts.length) { const li = document.createElement('li'); li.textContent = 'No notes yet. Start with + New.'; ul.append(li); }
    for (const post of posts) {
      const li = document.createElement('li'), button = document.createElement('button'), title = document.createElement('strong'), meta = document.createElement('span');
      title.textContent = post.title; meta.textContent = `${post.status} / ${post.topic}`; button.type = 'button';
      if (current?.id === post.id) button.setAttribute('aria-current', 'true');
      button.append(title, meta); button.addEventListener('click', () => open(post.id)); li.append(button); ul.append(li);
    }
  }
  function canLeave() { return !busy && (!dirty || window.confirm('Discard your unsaved changes?')); }
  function fill(post = null) {
    current = post; dirty = false; slugEdited = Boolean(post);
    for (const field of ['title', 'slug', 'summary', 'body']) el(field).value = post?.[field] || '';
    el('topic').value = post?.topic || 'Study'; el('visibility').value = post?.status || 'draft';
    el('editor-heading').textContent = post ? 'Edit note' : 'New note';
    el('save-state').textContent = post ? `Saved ${new Date(post.updated_at).toLocaleString()}` : 'Not saved yet.';
    el('view-note').hidden = !post || post.status !== 'published';
    if (post) el('view-note').href = `https://nandarina.github.io/blog/read/?id=${post.id}`;
    updateSaveLabel();
  }
  async function open(id) {
    if (!canLeave()) return;
    try { fill(await api('admin/posts/' + id)); message('Note loaded.'); }
    catch (error) { message(error.message, true); }
  }
  function updateSaveLabel() { el('save').textContent = el('visibility').value === 'published' ? 'Publish changes' : el('visibility').value === 'archived' ? 'Save as archived' : 'Save draft'; }
  el('login-form').addEventListener('submit', async event => {
    event.preventDefault(); const button = event.submitter; if (button) button.disabled = true;
    try {
      const fields = new FormData(event.target);
      const session = await api('login', 'POST', { username: fields.get('username'), password: fields.get('password') });
      csrf = session.csrf; event.target.reset(); await showWorkspace();
    } catch (error) { message(error.message, true); }
    finally { if (button) button.disabled = false; }
  });
  el('logout').addEventListener('click', async () => {
    if (!canLeave()) return;
    try { await api('logout', 'POST', {}); fill(); await refreshSession(); } catch (error) { message(error.message, true); }
  });
  el('new-note').addEventListener('click', () => { if (canLeave()) { fill(); message('New private draft.'); el('title').focus(); } });
  el('editor-form').addEventListener('input', () => { dirty = true; el('save-state').textContent = 'Unsaved changes.'; updateSaveLabel(); });
  el('slug').addEventListener('input', () => { slugEdited = true; });
  el('title').addEventListener('input', () => { if (!current && !slugEdited) el('slug').value = el('title').value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 160); });
  el('editor-form').addEventListener('submit', async event => {
    event.preventDefault(); if (busy) return; setBusy(true);
    try {
      const data = Object.fromEntries(['title', 'slug', 'summary', 'body', 'topic'].map(id => [id, el(id).value]));
      data.status = el('visibility').value; if (current) data.revision = current.revision;
      const saved = await api(current ? 'admin/posts/' + current.id : 'admin/posts', current ? 'PUT' : 'POST', data);
      fill(saved); await list(); message(saved.status === 'published' ? 'Published. Refresh the portfolio blog to see this note.' : 'Saved privately.');
    } catch (error) { message(error.message, true); }
    finally { setBusy(false); }
  });
  el('image').addEventListener('change', async event => {
    const file = event.target.files[0]; if (!file || busy) return;
    if (file.size > 2 * 1024 * 1024) { message('Choose an image no larger than 2 MB.', true); event.target.value = ''; return; }
    setBusy(true);
    try {
      const form = new FormData(); form.append('image', file); const uploaded = await api('admin/upload', 'POST', form);
      const body = el('body'), at = body.selectionStart; body.value = body.value.slice(0, at) + `\n![Image description](${uploaded.url})\n` + body.value.slice(body.selectionEnd);
      dirty = true; el('save-state').textContent = 'Unsaved changes.'; message('Image inserted. Replace “Image description” with useful alt text, then save the note.');
    } catch (error) { message(error.message, true); }
    finally { event.target.value = ''; setBusy(false); }
  });
  window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
  fill(); refreshSession().catch(error => message(error.message, true));
})();
