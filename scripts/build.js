import fs from 'fs-extra';
import path from 'path';
import { glob } from 'glob';
import matter from 'gray-matter';
import MarkdownIt from 'markdown-it';
import markdownItAnchor from 'markdown-it-anchor';
import hljs from 'highlight.js';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');

// Инициализация markdown-it с подсветкой синтаксиса
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  highlight: function (str, lang) {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return '<pre><code class="hljs language-' + lang + '">' +
               hljs.highlight(str, { language: lang, ignoreIllegals: true }).value +
               '</code></pre>';
      } catch (__) {}
    }
    return '<pre><code class="hljs">' + md.utils.escapeHtml(str) + '</code></pre>';
  }
}).use(markdownItAnchor, {
  permalink: false
});

// Утилиты
const formatDate = (dateStr) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('ru-RU', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

const slugify = (text) => {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

const readingTime = (content) => {
  const wordsPerMinute = 200;
  const wordCount = content.split(/\s+/).length;
  const minutes = Math.ceil(wordCount / wordsPerMinute);
  return minutes;
};

// Загрузка шаблонов
const loadTemplate = (name) => {
  const templatePath = path.join(ROOT, 'templates', `${name}.html`);
  return fs.readFileSync(templatePath, 'utf-8');
};

// Простой шаблонизатор
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const renderTemplate = (template, data) => {
  const nav = data.activeNav;
  const values = {...data,
    navHome: nav === 'home' || nav === 'posts' ? 'aria-current="page"' : '',
    navSnippets: nav === 'snippets' ? 'aria-current="page"' : '',
    navProjects: nav === 'projects' ? 'aria-current="page"' : ''
  };
  return template.replace(/{{\s*(\w+)\s*}}/g, (match, key) =>
    Object.hasOwn(values, key) ? String(values[key] ?? '') : match);
};
const cleanTag = tag => String(tag).replace(/^[^\p{L}\p{N}]+/u,'').trim();
const tagsFor = post => [...new Set(post.tags.map(cleanTag).filter(Boolean))];

// Загрузка всех постов
const loadPosts = async () => {
  const postFiles = await glob('content/posts/*.md', { cwd: ROOT });
  const posts = [];

  for (const file of postFiles) {
    const filePath = path.join(ROOT, file);
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    const { data, content } = matter(fileContent);

    const slug = path.basename(file, '.md');
    const html = md.render(content);

    posts.push({
      slug,
      title: data.title,
      date: data.date,
      tags: data.tags || [],
      excerpt: data.excerpt || '',
      content: html,
      readingTime: readingTime(content),
      rawContent: content
    });
  }

  // Сортировка по дате (новые первыми)
  posts.sort((a, b) => new Date(b.date) - new Date(a.date));
  return posts;
};

// Загрузка всех сниппетов
const loadSnippets = async () => {
  const snippetFiles = await glob('content/snippets/*.md', { cwd: ROOT });
  const snippets = [];

  for (const file of snippetFiles) {
    const filePath = path.join(ROOT, file);
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    const { data, content } = matter(fileContent);

    const slug = path.basename(file, '.md');
    const html = md.render(content);

    snippets.push({
      slug,
      title: data.title,
      category: data.category || 'Общее',
      tags: data.tags || [],
      language: data.language || 'bash',
      content: html,
      rawContent: content
    });
  }

  return snippets;
};

// Загрузка всех проектов
const loadProjects = async () => {
  const projectFiles = await glob('content/projects/*.md', { cwd: ROOT });
  const projects = [];

  for (const file of projectFiles) {
    const filePath = path.join(ROOT, file);
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    const { data, content } = matter(fileContent);

    const slug = path.basename(file, '.md');
    const html = md.render(content);

    projects.push({
      slug,
      title: data.title,
      icon: data.icon || '📦',
      tech: data.tech || [],
      github: data.github || '',
      demo: data.demo || '',
      description: html,
      rawContent: content
    });
  }

  return projects;
};

// Генерация карточек постов для главной страницы
const categories = [["Linux","linux|ubuntu|debian|ufw|ssh|fail2ban"],["Docker","docker|compose|container"],["Kubernetes","kubernetes|k8s|helm|ingress"],["CI/CD","ci/cd|gitlab|pipeline"],["Сети","networking|network|сеть|wifi|unifi|ubiquiti"],["Мониторинг","monitoring|zabbix|prometheus|grafana"],["Windows","windows|microsoft|office|kms|diskpart"],["Безопасность","security|безопасность|ufw|fail2ban"]];
const categoriesFor = post => {
  const subject = [post.title, post.slug, ...tagsFor(post)].join(' ').toLowerCase();
  return categories.filter(([,pattern]) => new RegExp(pattern,'i').test(subject)).map(([name])=>name);
};
const topicFor = post => {
  const slug = post.slug.toLowerCase();
  if (slug.includes('docker')) return 'docker';
  if (slug.includes('kubernetes')) return 'kubernetes';
  if (slug.includes('gitlab')) return 'gitlab';
  if (slug.includes('zabbix')) return 'zabbix';
  if (slug.includes('kms')) return 'kms';
  if (slug.includes('windows')) return 'windows';
  if (slug.includes('unifi')) return 'unifi';
  if (slug.includes('linux')) return 'linux';
  return 'default';
};
const generatePostCards = posts => posts.map(post => `
  <article class="post-card" data-title="${esc(post.title)}" data-date="${new Date(post.date).getTime()}" data-tags="${esc(JSON.stringify(tagsFor(post)))}" data-categories="${esc(JSON.stringify(categoriesFor(post)))}">
    <img class="post-thumb" src="./assets/topics/${topicFor(post)}.svg" alt="" width="98" height="98" loading="lazy">
    <div class="post-body"><h3 class="post-title"><a href="posts/${encodeURIComponent(post.slug)}.html">${esc(post.title)}</a></h3>
    <p class="post-excerpt">${esc(post.excerpt)}</p>
    <div class="post-tags">${tagsFor(post).map(tag => `<span class="tag">${esc(tag)}</span>`).join('')}</div>
    <div class="post-meta"><span>${esc(formatDate(post.date))}</span><span>${post.readingTime} мин. чтения</span></div></div>
  </article>`).join('\n');
const generateTagFilters = posts => [...new Set(posts.flatMap(tagsFor))]
  .sort((a,b) => a.localeCompare(b,'ru'))
  .map(tag => `<button type="button" class="filter" data-tag="${esc(tag)}" aria-pressed="false">${esc(tag)}</button>`).join('');
const generateCategoryFilters = posts => categories.map(([name]) => [name,posts.filter(p=>categoriesFor(p).includes(name)).length])
  .filter(([,count])=>count>0)
  .map(([name,count])=>`<button type="button" class="category" data-category="${esc(name)}" aria-pressed="false"><span>${esc(name)}</span><small>${count}</small></button>`).join('');

// Генерация карточек сниппетов
const generateSnippetCards = (snippets) => {
  return snippets.map((snippet, index) => `
    <article class="snippet-card">
      <div class="snippet-header">
        <div>
          <h3 class="snippet-title">${snippet.title}</h3>
          <p class="snippet-description">${snippet.category}</p>
        </div>
        <button class="copy-btn" onclick="copySnippet(this, 'snippet${index}')">
          <i data-lucide="copy" style="width: 16px; height: 16px;"></i>
          Копировать
        </button>
      </div>
      <div class="snippet-code" id="snippet${index}">
        ${snippet.content}
      </div>
      <div class="snippet-footer">
        ${snippet.tags.map(tag => `<span class="tag">${tag}</span>`).join('\n        ')}
      </div>
    </article>
  `).join('\n');
};

// Генерация карточек проектов
const generateProjectCards = (projects) => {
  return projects.map(project => `
    <article class="project-card">
      <div class="project-image">${project.icon}</div>
      <div class="project-content">
        <div class="project-header">
          <h3 class="project-title">${project.title}</h3>
        </div>
        ${project.description}
        <div class="tech-stack">
          ${project.tech.map(tech => `<span class="tech-tag">${tech}</span>`).join('\n          ')}
        </div>
        <div class="project-links">
          ${project.github ? `
          <a href="${project.github}" class="project-link" target="_blank">
            <i data-lucide="github" style="width: 16px; height: 16px;"></i>
            GitHub
          </a>` : ''}
          ${project.demo ? `
          <a href="${project.demo}" class="project-link demo">
            <i data-lucide="external-link" style="width: 16px; height: 16px;"></i>
            Демо
          </a>` : ''}
        </div>
      </div>
    </article>
  `).join('\n');
};

// Сборка
const build = async () => {
  console.log('🚀 Начинаем сборку...\n');

  // Очистка и создание dist/
  await fs.emptyDir(path.join(ROOT, 'dist'));
  console.log('✓ Очистили dist/');

  // Копирование статики
  await fs.copy(
    path.join(ROOT, 'src/styles'),
    path.join(ROOT, 'dist/styles')
  );
  console.log('✓ Скопировали стили');

  if (await fs.pathExists(path.join(ROOT, 'public'))) {
    await fs.copy(
      path.join(ROOT, 'public'),
      path.join(ROOT, 'dist')
    );
    console.log('✓ Скопировали public/');
  }

  // Загрузка контента
  const posts = await loadPosts();
  const snippets = await loadSnippets();
  const projects = await loadProjects();

  console.log(`✓ Загружено: ${posts.length} постов, ${snippets.length} сниппетов, ${projects.length} проектов\n`);

  // Загрузка шаблонов
  const baseTemplate = loadTemplate('base');
  const homeTemplate = loadTemplate('home');
  const postTemplate = loadTemplate('post');
  const snippetsTemplate = loadTemplate('snippets');
  const projectsTemplate = loadTemplate('projects');

  // Генерация главной страницы
  const homeContent = renderTemplate(homeTemplate, {
    postCards: generatePostCards(posts),
    postCount: posts.length,
    tagFilters: generateTagFilters(posts),
    categoryFilters: generateCategoryFilters(posts)
  });
  const homePage = renderTemplate(baseTemplate, {
    title: 'shbdk.ru — Заметки инженера',
    activeNav: 'home',
    basePath: '.',
    content: homeContent
  });
  await fs.writeFile(path.join(ROOT, 'dist/index.html'), homePage);
  console.log('✓ Создали index.html');

  // Генерация страниц постов
  await fs.ensureDir(path.join(ROOT, 'dist/posts'));
  for (const post of posts) {
    const relatedPosts = posts
      .filter(p => p.slug !== post.slug)
      .slice(0, 3);

    const postContent = renderTemplate(postTemplate, {
      title: esc(post.title),
      date: formatDate(post.date),
      readingTime: post.readingTime,
      tags: tagsFor(post).map(tag => `<span class="tag">${esc(tag)}</span>`).join('\n        '),
      content: post.content,
      relatedPosts: relatedPosts.map(p => `
        <a href="${encodeURIComponent(p.slug)}.html" class="related-card">
          <h3 class="related-card-title">${esc(p.title)}</h3>
          <p class="related-card-excerpt">${esc(p.excerpt)}</p>
        </a>
      `).join('\n')
    });

    const postPage = renderTemplate(baseTemplate, {
      title: `${esc(post.title)} — shbdk.ru`,
      activeNav: 'posts',
      basePath: '..',
      content: postContent
    });

    await fs.writeFile(
      path.join(ROOT, 'dist/posts', `${post.slug}.html`),
      postPage
    );
  }
  console.log(`✓ Создали ${posts.length} страниц постов`);

  // Генерация страницы сниппетов
  const snippetsContent = renderTemplate(snippetsTemplate, {
    snippetCards: generateSnippetCards(snippets)
  });
  const snippetsPage = renderTemplate(baseTemplate, {
    title: 'Сниппеты - Alexander Shalin',
    activeNav: 'snippets',
    basePath: '.',
    content: snippetsContent
  });
  await fs.writeFile(path.join(ROOT, 'dist/snippets.html'), snippetsPage);
  console.log('✓ Создали snippets.html');

  // Генерация страницы проектов
  const projectsContent = renderTemplate(projectsTemplate, {
    projectCards: generateProjectCards(projects)
  });
  const projectsPage = renderTemplate(baseTemplate, {
    title: 'Проекты - Alexander Shalin',
    activeNav: 'projects',
    basePath: '.',
    content: projectsContent
  });
  await fs.writeFile(path.join(ROOT, 'dist/projects.html'), projectsPage);
  console.log('✓ Создали projects.html');

  // Generate a root-relative 404 page for nested missing URLs.
  const winterErrors = [
  [
    403,
    "FORBIDDEN",
    "Сюда пока нельзя.",
    "Доступ к этой странице ограничен. Если у тебя должен быть доступ, обратись к администратору сервиса.",
    "Медведь с ключом у закрытой двери"
  ],
  [
    404,
    "NOT FOUND",
    "Кажется, мы свернули не туда.",
    "Такой страницы нет. Возможно, она переехала, была удалена или мы просто свернули на зимнюю тропу.",
    "Медведь с картой на развилке лесных троп"
  ],
  [
    429,
    "TOO MANY REQUESTS",
    "Слишком много запросов.",
    "Слишком много запросов за короткий промежуток времени. Подожди немного, прежде чем попробовать снова.",
    "Медведь за ноутбуком среди стопок писем"
  ],
  [
    500,
    "INTERNAL SERVER ERROR",
    "Что-то пошло не так.",
    "На сервере произошла внутренняя ошибка. Попробуй вернуться немного позже.",
    "Медведь ремонтирует серверную стойку"
  ],
  [
    502,
    "BAD GATEWAY",
    "Связь с сервисом потеряна.",
    "Шлюз не смог получить корректный ответ от сервиса. Возможно, тот перезапускается или временно недоступен.",
    "Медведь проверяет сетевой кабель"
  ],
  [
    503,
    "SERVICE UNAVAILABLE",
    "Берлога временно закрыта.",
    "Сервис временно недоступен: возможны технические работы или повышенная нагрузка. Попробуй зайти позже.",
    "Медведь отдыхает в кресле рядом с сервером"
  ],
  [
    504,
    "GATEWAY TIMEOUT",
    "Ответ где-то задержался.",
    "Сервис не успел ответить вовремя. Попробуй повторить запрос немного позже.",
    "Медведь ждёт ответа от сервера в украшенном к Новому году кабинете"
  ]
];
  const winterTemplate = loadTemplate('error-winter');
  for (const [code, reason, heading, description, alt] of winterErrors) {
    const errorPage = code === 404 && process.env.SHBDK_ERROR_THEME === 'classic'
      ? renderTemplate(loadTemplate('404'), {
          bearImage: fs.readFileSync(path.join(ROOT,'public/assets/dev-bear.webp')).toString('base64')
        })
      : renderTemplate(winterTemplate, {
          code, reason, heading, description, alt,
          bearImage: fs.readFileSync(path.join(ROOT,'assets/winter-errors',code+'.webp')).toString('base64')
        });
    await fs.writeFile(path.join(ROOT,'dist',code+'.html'), errorPage);
  }

  // Копирование VLESS инструкции
  const vlessSource = path.join(ROOT, 'vless_instructions.html');
  if (await fs.pathExists(vlessSource)) {
    await fs.ensureDir(path.join(ROOT, 'dist/instruct'));
    await fs.copy(vlessSource, path.join(ROOT, 'dist/instruct/index.html'));
    console.log('✓ Скопировали instruct/index.html');
  }

  console.log('\n✅ Сборка завершена! Результат в dist/\n');
};

// Запуск
build().catch(err => {
  console.error('❌ Ошибка сборки:', err);
  process.exit(1);
});
