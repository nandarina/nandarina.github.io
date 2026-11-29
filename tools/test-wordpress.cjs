const fs=require('fs'),vm=require('vm'),assert=require('assert');
const {parseHTML,DOMParser:Parser}=require('../preview/node_modules/linkedom');
const script=fs.readFileSync('assets/js/wordpress.js','utf8');
const docParser=class {parseFromString(value){return new Parser().parseFromString('<html><body>'+value+'</body></html>','text/html')}};
const fixture={id:100,status:'publish',categories:[9],date_gmt:'2026-11-29T03:00:00',title:{rendered:'BFS &amp; queues'},excerpt:{rendered:'<p>Test note</p>'},content:{rendered:'<p onclick="bad()">Safe <a href="javascript:alert(1)">link</a></p><script>bad()</script><img src="http://nandarina7.cafe24.com/test.png" onerror="bad()"><iframe src="https://example.com"></iframe>'},_embedded:{'wp:term':[[{slug:'algorithms'}]]}};
async function run({reader=false,category=true,fail=false,post=fixture,pages=1}={}){
 const html=reader?'<article data-wordpress-reader data-api="https://nandarina7.cafe24.com/" data-category="portfolio-blog"><h1 id="wp-title"></h1><p id="wp-topic"></p><time id="wp-date"></time><div id="wp-content"></div></article>':'<div data-wordpress-list data-api="https://nandarina7.cafe24.com/" data-category="portfolio-blog" data-reader="/blog/read/"></div><div id="note-list"><article data-topic="ai" id="sample"></article><div id="empty-state"></div></div>';
 const {document,Event}=parseHTML('<html><body>'+html+'<p id="wordpress-status"></p></body></html>');let calls=[];
 const context={document,DOMParser:docParser,URL,URLSearchParams,AbortSignal,Event,location:{origin:'http://localhost:4173',search:'?id=100'},fetch:async(url,options)=>{
  assert.equal(options.credentials,'omit');calls.push(String(url));if(fail)throw Error('offline');let data;
  const u=new URL(url),route=u.searchParams.get('rest_route');
  if(route.endsWith('/categories'))data=category?[{id:9}]:[];else if(route.endsWith('/posts/100'))data=post;else data=u.searchParams.get('page')?[{...post,id:101}]:[post];
  return {ok:true,json:async()=>data,headers:{get:()=>String(pages)}};
 }};
 vm.runInNewContext(script,context);for(let i=0;i<30;i++)await new Promise(setImmediate);return {document,calls};
}
(async()=>{
 let r=await run();assert(!r.document.getElementById('sample'));assert.equal(r.document.querySelector('[data-wordpress]').dataset.topic,'algorithms');assert(r.document.querySelector('.entry-link').href.includes('id=100'));
 r=await run({category:false});assert(r.document.getElementById('sample'));assert(r.document.getElementById('wordpress-status').textContent.includes('set up'));
 r=await run({fail:true});assert(r.document.getElementById('sample'));assert(r.document.getElementById('wordpress-status').textContent.includes('could not'));
 r=await run({pages:2});assert.equal(r.document.querySelectorAll('[data-wordpress]').length,2);
 r=await run({reader:true});const body=r.document.getElementById('wp-content');assert(!body.querySelector('script,iframe'));assert(!body.querySelector('[onclick],[onerror]'));assert(!body.querySelector('a').hasAttribute('href'));assert(body.querySelector('img').src.startsWith('https:'));assert.equal(r.document.getElementById('wp-title').textContent,'BFS & queues');
 for(const post of [{...fixture,status:'draft'},{...fixture,categories:[1]},{...fixture,content:{protected:true}}]){r=await run({reader:true,post});assert.equal(r.document.getElementById('wp-title').textContent,'Note unavailable');assert.equal(r.document.getElementById('wp-content').textContent,'');}
 console.log('PASS: live list, pagination, missing category, API failure, safe body rendering, draft/protected/wrong-category exclusion.');
})().catch(e=>{console.error(e);process.exitCode=1});
