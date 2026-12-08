'use strict';
const input = document.getElementById('search');
const posts = document.getElementById('posts');
if (input && posts) {
  const cards = Array.from(posts.querySelectorAll('.post-card'));
  const filters = Array.from(document.querySelectorAll('[data-tag]'));
  const categories = Array.from(document.querySelectorAll('[data-category]'));
  const title = document.getElementById('catalog-title');
  const sort = document.getElementById('sort');
  const count = document.getElementById('note-count');
  const empty = document.getElementById('empty');
  let tag = '';
  let category = '';
  const norm = s => s.toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
  const render = () => {
    const words = norm(input.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const card of cards) {
      const match = (!category || JSON.parse(card.dataset.categories).includes(category)) &&
        (!tag || JSON.parse(card.dataset.tags).includes(tag)) &&
        words.every(word => norm(card.textContent).includes(word));
      card.hidden = !match;
      if (match) shown++;
    }
    const ordered = cards.slice().sort((a,b) => sort.value === 'name'
      ? a.dataset.title.localeCompare(b.dataset.title, 'ru')
      : (sort.value === 'old' ? 1 : -1) * (Number(a.dataset.date) - Number(b.dataset.date)));
    posts.append(...ordered);
    count.textContent = 'Показано ' + shown + ' из ' + cards.length;
    empty.hidden = shown !== 0;
    title.textContent = category || 'Все заметки';
    categories.forEach(btn=>{const active=btn.dataset.category===category;btn.classList.toggle('active',active);btn.setAttribute('aria-pressed',String(active));});
    filters.forEach(btn => {
      const active = btn.dataset.tag === tag;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  };
  filters.forEach(btn => btn.addEventListener('click', () => {tag = tag===btn.dataset.tag?'':btn.dataset.tag; render();}));
  categories.forEach(btn => btn.addEventListener('click',()=>{category=btn.dataset.category;tag='';render();}));
  input.addEventListener('input', render);
  sort.addEventListener('change', render);
  document.getElementById('reset').addEventListener('click', () => {input.value=''; tag=''; category=''; sort.value='new'; render(); input.focus();});
  render();
}
async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try { await navigator.clipboard.writeText(text); return; } catch {}
  }
  const area = document.createElement('textarea');
  area.value = text; area.style.position = 'fixed'; area.style.opacity = '0';
  document.body.append(area); area.select();
  let success; try {success = document.execCommand('copy');} finally {area.remove();}
  if (!success) throw new Error('copy failed');
}
async function copySnippet(btn, id) {
  const section = document.getElementById(id);
  const blocks = Array.from(section.querySelectorAll('pre code'));
  const value = blocks.length ? blocks.map(el=>el.textContent).join('\n\n') : section.textContent.trim();
  await feedback(btn,value);
}
async function feedback(btn,value) {
  const original = btn.textContent;
  btn.disabled = true;
  try {await copyText(value); btn.textContent='Скопировано';}
  catch {btn.textContent='Не удалось скопировать';}
  setTimeout(()=>{btn.textContent=original;btn.disabled=false;},1800);
}
document.querySelectorAll('.article-content pre').forEach(pre=>{
  const wrap = document.createElement('div'); wrap.className='code-wrap';
  pre.before(wrap); wrap.append(pre);
  const btn = document.createElement('button'); btn.type='button'; btn.className='copy-code'; btn.textContent='Копировать';
  wrap.prepend(btn); btn.addEventListener('click',()=>feedback(btn,pre.textContent));
});
