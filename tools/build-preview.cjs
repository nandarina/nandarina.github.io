const fs = require('fs');
const path = require('path');
const { Liquid } = require('../preview/node_modules/liquidjs');
const YAML = require('../preview/node_modules/yaml');
const { marked } = require('../preview/node_modules/marked');
const root = path.resolve(__dirname, '..');
const engine = new Liquid();
engine.registerFilter('relative_url', value => value);
engine.registerFilter('date', (value, format) => {
 const d = value === 'now' ? new Date() : new Date(value);
 const fields = {'%Y':String(d.getFullYear()), '%b':d.toLocaleString('en-US',{month:'short'}), '%B':d.toLocaleString('en-US',{month:'long'}), '%d':String(d.getDate()).padStart(2,'0')};
 return String(format).replace(/%[YbBd]/g, key => fields[key]);
});
engine.registerFilter('date_to_xmlschema', value => new Date(value).toISOString());
function read(name) { return fs.readFileSync(path.join(root, name), 'utf8'); }
function document(name) {
 const text=read(name); const match=text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
 return match ? { ...YAML.parse(match[1]), body:match[2] } : {body:text};
}
function preprocess(text) {
 return text.replace(/{% seo %}/g,'<title>{{ page.title | escape }} — Hyuna Park</title><meta name="description" content="{{ page.description | default: site.description | escape }}">')
 .replace(/{% include ([\w.-]+) %}/g, (_,name) => preprocess(read('_includes/'+name)));
}
async function render(text,context) { return engine.parseAndRender(preprocess(text),context); }
async function page(doc, url, site) {
 let content = doc.markdown ? marked.parse(doc.body) : await render(doc.body,{site,page:doc});
 let layout=doc.layout;
 while(layout) {const wrapper=document('_layouts/'+layout+'.html');content=await render(wrapper.body,{site,page:doc,content});layout=wrapper.layout;}
 const dest=path.join(root,'preview',url.replace(/^\//,'')+(url.endsWith('/')?'index.html':''));
 fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,content);
 return dest;
}
(async()=>{
 const config=YAML.parse(read('_config.yml'));
 const posts=fs.readdirSync(path.join(root,'_posts')).filter(x=>/\.(md|markdown)$/.test(x)).map(name=>{
  const doc=document('_posts/'+name);return {...doc,date:new Date(name.slice(0,10)+'T12:00:00+09:00'),url:doc.permalink,layout:'note',markdown:true};
 }).sort((a,b)=>b.date-a.date);
 const projects=fs.readdirSync(path.join(root,'_projects')).filter(x=>/\.(md|markdown)$/.test(x)).map(name=>({...document('_projects/'+name),url:'/projects/'+name.replace(/\.(md|markdown)$/,'')+'/',layout:'project',markdown:true}));
 const site={...config,posts,projects};let count=0;
 for (const name of ['index.html','blog.html','projects.html','blog-post.html','404.html']) {const doc=document(name);await page(doc,doc.permalink || '/',site);count++;}
 for (const doc of [...posts,...projects]) {await page(doc,doc.url,site);count++;}
 for(const dir of ['css','js','lib'])fs.cpSync(path.join(root,'assets',dir),path.join(root,'preview/assets',dir),{recursive:true});
 console.log(`Rendered ${count} pages with Liquid and Markdown. This preview does not replace a Jekyll build.`);
})().catch(e=>{console.error(e);process.exitCode=1;});
