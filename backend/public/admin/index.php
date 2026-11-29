<?php
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
header('Cache-Control: no-store');
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <title>Notebook admin — Hyuna Park</title>
  <link rel="stylesheet" href="admin.css">
  <script src="admin.js" defer></script>
</head>
<body>
  <header><a href="https://nandarina.github.io/">Hyuna Park.</a><span>notebook / admin</span><button id="logout" hidden>Sign out</button></header>
  <main>
    <p id="message" role="status" aria-live="polite">Connecting…</p>
    <section id="login-panel" hidden>
      <p class="eyebrow">PRIVATE WORKSPACE</p><h1>A place to write.</h1><p>Sign in to manage your notes.</p>
      <form id="login-form">
        <label>Username<input name="username" autocomplete="username" required maxlength="100"></label>
        <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
        <button type="submit">Sign in</button>
      </form>
    </section>
    <section id="workspace" hidden>
      <aside class="notes-panel"><div class="panel-heading"><h2>Your notes</h2><button id="new-note">+ New</button></div><p class="hint">Drafts stay private. Archive a published note to remove it from the blog.</p><ul id="notes-list"></ul></aside>
      <div class="editor-panel">
        <form id="editor-form">
          <div class="panel-heading"><h1 id="editor-heading">New note</h1><button id="save" type="submit">Save draft</button></div>
          <label>Title<input id="title" required maxlength="200" placeholder="What did you learn?"></label>
          <div class="field-row"><label>URL slug<input id="slug" required maxlength="160" pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="understanding-bfs"></label><label>Topic<select id="topic"><option>AI</option><option>Math</option><option>Algorithms</option><option>Development</option><option>Certification</option><option selected>Study</option></select></label></div>
          <label>Summary<textarea id="summary" rows="2" maxlength="600" placeholder="A short description for the blog list."></textarea></label>
          <div class="body-heading"><label for="body">Body <span class="hint">Markdown</span></label><label class="upload-label">Insert image<input id="image" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label></div>
          <textarea id="body" rows="20" required spellcheck="true" placeholder="## What I learned&#10;&#10;Start with one question…"></textarea>
          <p class="hint">Use ## headings, **bold**, [links](https://…), and fenced code blocks. Images: JPEG, PNG, WebP or GIF, up to 2 MB.</p>
          <div class="field-row"><label>Visibility<select id="visibility"><option value="draft">Draft — private</option><option value="published">Published — public</option><option value="archived">Archived — private</option></select></label><a id="view-note" href="https://nandarina.github.io/blog/" target="_blank" rel="noopener" hidden>View published note ↗</a></div>
          <p id="save-state" class="hint">Not saved yet.</p>
        </form>
      </div>
    </section>
  </main>
</body>
</html>
