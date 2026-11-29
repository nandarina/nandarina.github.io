const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const { parseHTML, DOMParser: Parser } = require('../preview/node_modules/linkedom');
const { marked } = require('../preview/node_modules/marked');
const script = fs.readFileSync('assets/js/blog-api.js', 'utf8');
const DOMParser = class {
  parseFromString(value) { return new Parser().parseFromString('<html><body>' + value + '</body></html>', 'text/html'); }
};
const fixture = {
  id: 101, title: 'BFS and queues', summary: 'A small note.', topic: 'Algorithms',
  status: 'published', published_at: '2026-11-29T03:00:00Z',
  body: '## A heading\n\n**A useful idea.**\n\n<script>bad()</script><img src="http://nandarina7.cafe24.com/photo.png" onerror="bad()"><a href="javascript:bad()">Unsafe link</a><iframe src="https://example.com"></iframe>',
};
async function run({ reader = false, posts = [fixture], pages = 1, fail = false, query = '?id=101' } = {}) {
  const markup = reader
    ? '<article data-api-reader data-api="https://nandarina7.cafe24.com/portfolio-api/index.php"><h1 id="api-title"></h1><p id="api-topic"></p><time id="api-date"></time><div id="api-content"></div></article>'
    : '<div data-api-list data-api="https://nandarina7.cafe24.com/portfolio-api/index.php" data-reader="/blog/read/"></div><div id="note-list"><article id="demo" data-topic="ai"></article><div id="empty-state"></div></div>';
  const { document, Event } = parseHTML('<html><body>' + markup + '<p id="api-status"></p></body></html>');
  const calls = [];
  const context = {
    document, Event, URL, URLSearchParams, DOMParser, AbortSignal,
    location: { origin: 'http://localhost:4173', search: query }, window: { marked },
    fetch: async (url, options) => {
      calls.push(String(url)); assert.equal(options.credentials, 'omit');
      if (fail) throw new Error('offline');
      const route = new URL(url).searchParams.get('route');
      const payload = route === 'posts' ? { posts, pages } : posts[0];
      return { ok: true, json: async () => payload };
    },
  };
  vm.runInNewContext(script, context);
  for (let i = 0; i < 40; i++) await new Promise(setImmediate);
  return { document, calls };
}
(async () => {
  let result = await run();
  assert(!result.document.getElementById('demo'));
  assert.equal(result.document.querySelector('[data-topic]').dataset.topic, 'algorithms');
  assert(result.document.querySelector('.entry-link').href.includes('id=101'));
  result = await run({ pages: 2 });
  assert.equal(result.document.querySelectorAll('.entry').length, 2);
  assert(result.calls[1].includes('page=2'));
  result = await run({ posts: [] });
  assert(!result.document.getElementById('demo'));
  assert(result.document.getElementById('api-status').textContent.includes('New notes'));
  result = await run({ fail: true });
  assert(result.document.getElementById('demo'));
  assert(result.document.getElementById('api-status').textContent.includes('sample'));
  result = await run({ reader: true });
  const body = result.document.getElementById('api-content');
  assert.equal(body.querySelector('h2').textContent, 'A heading');
  assert(!body.querySelector('script,iframe,[onerror]'));
  assert(!body.querySelector('a').hasAttribute('href'));
  assert(body.querySelector('img').src.startsWith('https:'));
  result = await run({ reader: true, posts: [{ ...fixture, status: 'draft' }] });
  assert.equal(result.document.getElementById('api-title').textContent, 'Note unavailable');
  result = await run({ reader: true, query: '?id=not-a-number' });
  assert.equal(result.calls.length, 0);
  console.log('PASS: PHP frontend adapter, pagination, empty/error states, Markdown sanitation and private-note rejection.');
})().catch(error => { console.error(error); process.exitCode = 1; });
