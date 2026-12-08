import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root = new URL('../dist/', import.meta.url);
const read = file => fs.readFileSync(new URL(file,root),'utf8');
const posts = fs.readdirSync(new URL('posts/',root)).filter(p=>p.endsWith('.html'));
const home = read('index.html');
assert.equal((home.match(/class="post-card"/g)||[]).length,posts.length,'Every note must appear on home');
assert.ok(home.includes('id="search"') && home.includes('id="filters"'));
assert.ok(read('404.html').includes('href="/index.html"'));
assert.ok(read('404.html').includes('<style>') && read('404.html').includes('src="data:image/webp;base64,'));
assert.ok(!read('404.html').includes('rel="stylesheet"'),'404 must render without external CSS');
assert.ok(home.includes('data-category=""') && home.includes('class="post-thumb"'));
for (const file of ['index.html','snippets.html','projects.html','404.html',...posts.map(p=>'posts/'+p)]) {
  const html = read(file);
  assert.ok(html.includes('id="main"'),file);
  for (const [,url] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (!/^(?:\.\.?\/|\/)(?!\/)/.test(url)) continue;
    const rel=url.split(/[?#]/)[0];
    const dest=rel.startsWith('/')?rel.slice(1):path.posix.normalize(path.posix.join(path.posix.dirname(file),rel));
    // Check generated assets and navigation; article markdown may link to external resources.
    if (!/^(?:assets\/|styles\/|scripts\/|posts\/|index\.html$|snippets\.html$|projects\.html$|404\.html$)/.test(dest)) continue;
    assert.ok(fs.existsSync(new URL(dest,root)),file+' -> '+dest);
  }
}
console.log('Smoke test passed: '+posts.length+' notes, navigation, static assets and 404.');

for(const code of [403,404,429,500,502,503,504]){
  const html=read(code+'.html');
  assert.ok(html.includes('<style>') && html.includes('src="data:image/webp;base64,'), code+' must be self-contained');
  assert.ok(!html.includes('rel="stylesheet"'), code+' must not depend on external CSS');
  assert.ok(html.includes('href="/index.html"'));
}
