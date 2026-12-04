import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Liquid } from 'liquidjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
};

function stripJsonComments(text) {
  let out = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      out += c;
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
    } else if (c === '"') {
      inStr = true;
      out += c;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
    } else if (c === '/' && text[i + 1] === '*') {
      i += 2;
      while (i + 1 < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i++;
    } else {
      out += c;
    }
  }
  return out;
}

function readJsonc(relPath) {
  const full = path.join(__dirname, relPath);
  if (!fs.existsSync(full)) return {};
  return JSON.parse(stripJsonComments(fs.readFileSync(full, 'utf8')));
}

function getNested(obj, dotted) {
  let cur = obj;
  for (const part of String(dotted).split('.')) {
    if (cur && typeof cur === 'object' && part in cur) cur = cur[part];
    else return undefined;
  }
  return cur;
}

function normalizeShopifyUrl(val) {
  if (typeof val !== 'string') return val;
  if (val.startsWith('shopify://collections/')) {
    return '/collections/' + val.slice('shopify://collections/'.length);
  }
  if (val.startsWith('shopify://pages/')) {
    return '/pages/' + val.slice('shopify://pages/'.length);
  }
  return val;
}

function normalizeSettings(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(normalizeSettings);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = typeof v === 'string' ? normalizeShopifyUrl(v) : normalizeSettings(v);
  }
  return out;
}

function createLiquidEngine(localeData, collectedStyles) {
  const engine = new Liquid({
    root: [path.join(__dirname, 'snippets'), path.join(__dirname, 'sections')],
    extname: '.liquid',
    strictFilters: false,
    strictVariables: false,
  });

  // Ignore Shopify-only metadata blocks
  for (const tagName of ['schema', 'doc']) {
    engine.registerTag(tagName, {
      parse(tagToken, remainTokens) {
        this.tpls = [];
        const stream = this.liquid.parser.parseStream(remainTokens);
        stream
          .on(`tag:end${tagName}`, () => stream.stop())
          .on('end', () => {});
        stream.start();
      },
      render() {
        return '';
      },
    });
  }

  // Capture {% stylesheet %} and {% style %} blocks into page <head>
  for (const tagName of ['stylesheet', 'style']) {
    engine.registerTag(tagName, {
      parse(tagToken, remainTokens) {
        this.raw = [];
        const stream = this.liquid.parser.parseStream(remainTokens);
        stream
          .on(`tag:end${tagName}`, () => stream.stop())
          .on('token', (token) => this.raw.push(token.getText()))
          .on('end', () => {});
        stream.start();
      },
      render() {
        const css = this.raw.join('').trim();
        if (css) collectedStyles.add(css);
        return '';
      },
    });
  }

  // Shopify {% form 'customer', class: '...' %} ... {% endform %}
  engine.registerTag('form', {
    parse(tagToken, remainTokens) {
      this.args = tagToken.args || '';
      this.tpls = [];
      const stream = this.liquid.parser.parseStream(remainTokens);
      stream
        .on('template', (tpl) => this.tpls.push(tpl))
        .on('tag:endform', () => stream.stop())
        .on('end', () => {});
      stream.start();
    },
    *render(ctx, emitter) {
      const clsMatch = this.args.match(/class:\s*['"]([^'"]+)['"]/);
      const clsAttr = clsMatch ? ` class="${clsMatch[1]}"` : '';
      emitter.write(`<form method="post" action="#form-preview" onsubmit="event.preventDefault(); this.dataset.submitted='true';" ${clsAttr}>`);
      yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
      emitter.write('</form>');
    },
  });

  // Shopify filters
  engine.registerFilter('asset_url', (filename) => `/assets/${String(filename || '').replace(/^\/+/, '')}`);

  engine.registerFilter('t', function (key, ...args) {
    let val = getNested(localeData, key);
    if (val === undefined) return String(key);
    if (typeof val !== 'string') return String(val);
    // Support named kwargs passed as array tuples by LiquidJS
    for (const arg of args) {
      if (Array.isArray(arg) && arg.length === 2) {
        val = val.replace(new RegExp(`\\{\\{\\s*${arg[0]}\\s*\\}\\}`, 'g'), String(arg[1]));
      } else if (arg && typeof arg === 'object') {
        for (const [k, v] of Object.entries(arg)) {
          val = val.replace(new RegExp(`\\{\\{\\s*${k}\\s*\\}\\}`, 'g'), String(v));
        }
      }
    }
    return val;
  });

  engine.registerFilter('money', (cents) => {
    const n = Number(cents || 0) / 100;
    return `${n.toFixed(2).replace('.', ',')} €`;
  });

  engine.registerFilter('remove_last', (str, sub) => {
    const s = String(str || '');
    const t = String(sub || '');
    return s.endsWith(t) ? s.slice(0, -t.length) : s;
  });

  engine.registerFilter('placeholder_svg_tag', (name, cls) => {
    return `<div class="${cls || ''}" style="background:#FFF6EE;min-height:240px;"></div>`;
  });

  engine.registerFilter('image_url', (img) => (typeof img === 'string' ? img : ''));
  engine.registerFilter('image_tag', (url, ...args) => {
    if (!url) return '';
    return `<img src="${url}" loading="lazy">`;
  });
  engine.registerFilter('default_errors', (e) => String(e || ''));

  return engine;
}

function buildSectionContext(sectionId, sectionConfig) {
  const blocks = [];
  const blockOrder = sectionConfig.block_order || Object.keys(sectionConfig.blocks || {});
  for (const bId of blockOrder) {
    const bCfg = sectionConfig.blocks?.[bId];
    if (!bCfg) continue;
    blocks.push({
      id: bId,
      type: bCfg.type,
      settings: normalizeSettings(bCfg.settings || {}),
      shopify_attributes: `data-shopify-editor-block='{"id":"${bId}","type":"${bCfg.type}"}'`,
    });
  }
  return {
    id: sectionId,
    type: sectionConfig.type,
    settings: normalizeSettings(sectionConfig.settings || {}),
    blocks,
  };
}

function renderAnnouncementBar(headerGroup, globalSettings) {
  const ann = headerGroup.sections?.header_announcements_sf;
  if (!ann) return '';
  const ship = `${globalSettings.free_shipping_threshold || 49} €`;
  const gift = `${globalSettings.free_gift_threshold || 69} €`;
  const giftLabel = globalSettings.free_gift_label || "Rosa all'uncinetto";
  const order = ann.block_order || [];
  const firstBlock = ann.blocks?.[order[0]];
  const text = (firstBlock?.settings?.text || 'Spedizione gratuita in Italia da {shipping_threshold}')
    .replace('{shipping_threshold}', ship)
    .replace('{gift_threshold}', gift)
    .replace('{gift_label}', giftLabel);
  const secondBlock = ann.blocks?.[order[1]];
  const text2 = secondBlock
    ? (secondBlock.settings.text || '')
        .replace('{shipping_threshold}', ship)
        .replace('{gift_threshold}', gift)
        .replace('{gift_label}', giftLabel)
    : '';
  return `
    <div class="sf-preview-announcement" role="region" aria-label="Annunci">
      <div class="sf-preview-announcement__inner">
        <span>${text}</span>
        ${text2 ? `<span aria-hidden="true">·</span><span>${text2}</span>` : ''}
      </div>
    </div>
  `;
}

function renderHeader(isItalian, currentPath) {
  const links = isItalian
    ? [
        { label: 'Kit principianti', href: '/collections/all' },
        { label: 'Bundle Tris', href: '/#sf-bundle-builder' },
        { label: 'Video tutorial', href: '/pages/inizia' },
        { label: 'Chi siamo', href: '/pages/chi-siamo' },
        { label: 'Contatti', href: '/pages/contact' },
      ]
    : [
        { label: 'Starter kits', href: '/collections/all' },
        { label: 'Bundle Trio', href: '/#sf-bundle-builder' },
        { label: 'Video tutorials', href: '/pages/inizia?lang=en' },
        { label: 'About us', href: '/pages/chi-siamo?lang=en' },
        { label: 'Contact', href: '/pages/contact?lang=en' },
      ];

  const langToggleHref = isItalian
    ? `${currentPath}${currentPath.includes('?') ? '&' : '?'}lang=en`
    : currentPath.replace(/[?&]lang=en/, '') || '/';

  return `
    <header id="header-component" class="sf-preview-header">
      <div class="sf-preview-header__inner">
        <a href="${isItalian ? '/' : '/?lang=en'}" class="sf-preview-header__logo" aria-label="Selfiko Italia">
          <img src="/assets/sf-logo-header.webp" alt="Selfiko" height="36" width="132" style="height:36px;width:auto;display:block;">
        </a>
        <nav class="sf-preview-header__nav" aria-label="Navigazione principale">
          ${links
            .map(
              (l) =>
                `<a href="${l.href}" class="menu-list__link"><span class="menu-list__link-title">${l.label}</span></a>`
            )
            .join('')}
        </nav>
        <div class="sf-preview-header__actions">
          <a href="${langToggleHref}" class="sf-preview-lang" title="Switch language">${isItalian ? 'IT / EN' : 'EN / IT'}</a>
          <a href="/#sf-bundle-builder" class="sf-preview-cart" aria-label="Carrello">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 8h12l-1 12H7L6 8Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
              <path d="M9 8V6a3 3 0 0 1 6 0v2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            <span class="sf-preview-cart__count sf-tabular" data-sf-preview-cart-count>0</span>
          </a>
        </div>
      </div>
    </header>
  `;
}

function renderFooter(isItalian) {
  return `
    <footer class="sf-preview-footer">
      <div class="sf-preview-footer__inner">
        <div class="sf-preview-footer__brand">
          <img src="/assets/sf-logo-footer.webp" alt="Selfiko" height="40" width="146" style="height:40px;width:auto;display:block;">
          <p>
            ${
              isItalian
                ? 'Kit amigurumi per principianti con filato tubolare che non si sfilaccia, anello iniziale pronto e video guida passo-passo. Distribuzione ufficiale Italia ed Europa: Gugoltex Group S.r.l., Salò (BS).'
                : 'Beginner amigurumi crochet kits with split-free tubular yarn, pre-started magic circle, and step-by-step video lessons. Official EU distributor: Gugoltex Group S.r.l., Salò (Italy).'
            }
          </p>
        </div>
        <div class="sf-preview-footer__col">
          <h3>${isItalian ? 'Esplora' : 'Explore'}</h3>
          <a href="/collections/all">${isItalian ? 'Kit principianti' : 'Starter kits'}</a>
          <a href="/#sf-bundle-builder">${isItalian ? 'Crea il tuo Tris' : 'Build your Trio'}</a>
          <a href="/pages/inizia">${isItalian ? 'Video tutorial' : 'Video tutorials'}</a>
          <a href="/pages/chi-siamo">${isItalian ? 'Chi siamo' : 'About us'}</a>
        </div>
        <div class="sf-preview-footer__col">
          <h3>${isItalian ? 'Assistenza e legale' : 'Support & legal'}</h3>
          <a href="/pages/contact">${isItalian ? 'Contatti e WhatsApp' : 'Contact & WhatsApp'}</a>
          <a href="/pages/rivenditori">${isItalian ? 'Diventa rivenditore' : 'Become a stockist'}</a>
          <a href="/pages/privacy-policy">Privacy Policy</a>
          <a href="/pages/cookie-policy">Cookie Policy</a>
        </div>
      </div>
      <div class="sf-preview-footer__bottom">
        <span>© ${new Date().getFullYear()} Selfiko Italia · Gugoltex Group S.r.l.</span>
      </div>
    </footer>
  `;
}

async function renderPage(reqUrl) {
  const url = new URL(reqUrl, `http://localhost:${PORT}`);
  const isItalian = url.searchParams.get('lang') !== 'en';
  const localeData = readJsonc(isItalian ? 'locales/it.json' : 'locales/en.default.json');
  const settingsData = readJsonc('config/settings_data.json');
  const headerGroup = readJsonc('sections/header-group.json');
  const globalSettings = normalizeSettings(settingsData.current || {});

  // Map URL path to Shopify template JSON
  let templateRel = 'templates/index.json';
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  if (pathname === '/pages/inizia') templateRel = 'templates/page.inizia.json';
  else if (pathname === '/pages/chi-siamo') templateRel = 'templates/page.chi-siamo.json';
  else if (pathname === '/pages/contact') templateRel = 'templates/page.contact.json';
  else if (pathname === '/pages/rivenditori') templateRel = 'templates/page.rivenditori.json';
  else if (pathname === '/pages/advertorial') templateRel = 'templates/page.advertorial.json';
  else if (pathname === '/pages/privacy-policy') templateRel = 'templates/page.privacy-policy.json';
  else if (pathname === '/pages/cookie-policy') templateRel = 'templates/page.cookie-policy.json';

  const templateJson = readJsonc(templateRel);
  const collectedStyles = new Set();
  const engine = createLiquidEngine(localeData, collectedStyles);

  const baseScope = {
    settings: globalSettings,
    request: {
      locale: { iso_code: isItalian ? 'it' : 'en', direction: 'ltr' },
      design_mode: false,
      page_type: pathname === '/' ? 'index' : 'page',
    },
    routes: {
      root_url: isItalian ? '/' : '/?lang=en',
      all_products_collection_url: '/collections/all',
      cart_url: '/cart',
      cart_add_url: '/cart/add',
    },
    collections: { all: { products: [], products_count: 0, url: '/collections/all' } },
    shop: { name: 'Selfiko Italia' },
    page: { title: 'Selfiko Italia', content: '' },
    form: { email: '', posted_successfully: false, errors: null },
  };

  // Render global Selfiko design tokens snippet to collect root tokens CSS
  const tokensPath = path.join(__dirname, 'snippets/sf-design-tokens.liquid');
  if (fs.existsSync(tokensPath)) {
    await engine.parseAndRender(fs.readFileSync(tokensPath, 'utf8'), baseScope);
  }

  // Render every section in template order
  const renderedSections = [];
  const sectionOrder = templateJson.order || Object.keys(templateJson.sections || {});
  for (const secId of sectionOrder) {
    const secCfg = templateJson.sections?.[secId];
    if (!secCfg || !secCfg.type) continue;
    const secFile = path.join(__dirname, 'sections', `${secCfg.type}.liquid`);
    if (!fs.existsSync(secFile)) continue;

    // Strip any Horizon-only snippet renders that aren't needed in preview
    let rawLiquid = fs.readFileSync(secFile, 'utf8');
    rawLiquid = rawLiquid.replace(/\{%-?\s*render\s+'(quick-add-modal-styles|quantity-selector-styles|add-to-cart-button-styles|fly-to-cart-styles|quick-add)'[^%]*%\}/g, '');

    const secContext = buildSectionContext(secId, secCfg);
    try {
      const html = await engine.parseAndRender(rawLiquid, {
        ...baseScope,
        section: secContext,
      });
      renderedSections.push(`<div id="shopify-section-${secId}" class="shopify-section">${html}</div>`);
    } catch (err) {
      renderedSections.push(
        `<div class="shopify-section" style="padding:24px;color:#C23B2B;">Section ${secCfg.type} error: ${err.message}</div>`
      );
    }
  }

  const isAdvertorial = pathname === '/pages/advertorial';

  return `<!doctype html>
<html lang="${isItalian ? 'it' : 'en'}" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Selfiko Italia — Kit amigurumi per principianti</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400..500&family=Plus+Jakarta+Sans:wght@500;600&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background-color: #FAF7F4;
      color: #24232A;
      font-family: 'DM Sans', sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .visually-hidden {
      position: absolute !important;
      width: 1px; height: 1px;
      padding: 0; margin: -1px;
      overflow: hidden; clip: rect(0, 0, 0, 0);
      white-space: nowrap; border: 0;
    }
    .list-unstyled { list-style: none; padding: 0; margin: 0; }
    .spacing-style {
      padding-block-start: var(--padding-block-start, 0px);
      padding-block-end: var(--padding-block-end, 0px);
    }
    .sf-preview-announcement {
      background-color: #24232A;
      color: #FAF7F4;
      font-size: 0.75rem;
      font-weight: 500;
      padding: 8px 24px;
      text-align: center;
    }
    .sf-preview-announcement__inner {
      max-width: 86rem;
      margin-inline: auto;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 6px 12px;
    }
    .sf-preview-header {
      position: sticky;
      top: 0;
      z-index: 40;
      background-color: #FAF7F4;
      border-block-end: 1px solid #E7DFD8;
      padding: 12px 24px;
    }
    @media (min-width: 960px) {
      .sf-preview-header { padding-inline: 32px; }
    }
    .sf-preview-header__inner {
      max-width: 86rem;
      margin-inline: auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
    }
    .sf-preview-header__logo {
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
      text-decoration: none;
    }
    .sf-preview-header__nav {
      display: none;
      align-items: center;
      gap: 28px;
    }
    @media (min-width: 900px) {
      .sf-preview-header__nav { display: flex; }
    }
    .sf-preview-header__nav a {
      color: #24232A;
      text-decoration: none;
      font-size: 0.9375rem;
      font-weight: 500;
      white-space: nowrap;
    }
    .sf-preview-header__actions {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      flex-shrink: 0;
    }
    .sf-preview-lang {
      font-size: 0.8125rem;
      font-weight: 500;
      color: #24232A;
      text-decoration: none;
      padding: 6px 10px;
      border: 1px solid #E7DFD8;
      border-radius: 8px;
      background: #FFFFFF;
      white-space: nowrap;
    }
    .sf-preview-lang:hover { background: #FFF6EE; border-color: #24232A; }
    .sf-preview-cart {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      border-radius: 9999px;
      color: #24232A;
      text-decoration: none;
    }
    .sf-preview-cart__count {
      position: absolute;
      top: 2px;
      right: 0;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      border-radius: 9999px;
      background-color: #FF914D;
      color: #24232A;
      font-size: 0.6875rem;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .sf-preview-footer {
      background-color: #24232A;
      color: #FAF7F4;
      padding: 56px 24px 32px;
    }
    @media (min-width: 960px) {
      .sf-preview-footer { padding-inline: 32px; }
    }
    .sf-preview-footer__inner {
      max-width: 86rem;
      margin-inline: auto;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 32px;
      padding-block-end: 36px;
      border-block-end: 1px solid rgb(255 255 255 / 0.14);
    }
    @media (min-width: 900px) {
      .sf-preview-footer__inner {
        grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1fr);
        gap: 48px;
      }
    }
    .sf-preview-footer__brand p {
      margin: 16px 0 0;
      font-size: 0.9375rem;
      line-height: 1.6;
      color: rgb(250 247 244 / 0.78);
      max-width: 44ch;
    }
    .sf-preview-footer__col {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .sf-preview-footer__col h3 {
      margin: 0 0 4px;
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.9375rem;
      font-weight: 600;
      color: #FFFFFF;
    }
    .sf-preview-footer__col a {
      color: rgb(250 247 244 / 0.78);
      text-decoration: none;
      font-size: 0.875rem;
    }
    .sf-preview-footer__col a:hover { color: #FF914D; }
    .sf-preview-footer__bottom {
      max-width: 86rem;
      margin: 20px auto 0;
      font-size: 0.75rem;
      color: rgb(250 247 244 / 0.62);
    }
    ${Array.from(collectedStyles).join('\n\n')}
  </style>
  <script src="/assets/sf-motion.js" type="module" defer></script>
  <script>
    window.measureHeaderHeights = function () {
      var ann = document.querySelector('.sf-preview-announcement');
      var hdr = document.querySelector('.sf-preview-header');
      var h = (ann ? ann.getBoundingClientRect().height : 0) + (hdr ? hdr.getBoundingClientRect().height : 0);
      if (h > 0) {
        document.body.style.setProperty('--header-group-height', Math.round(h) + 'px');
        document.body.style.setProperty('--header-height', Math.round(hdr ? hdr.getBoundingClientRect().height : h) + 'px');
      }
    };
  </script>
</head>
<body>
  ${isAdvertorial ? '' : renderAnnouncementBar(headerGroup, globalSettings)}
  ${isAdvertorial ? '' : renderHeader(isItalian, pathname)}
  <script>window.measureHeaderHeights(); window.addEventListener('resize', window.measureHeaderHeights);</script>
  <main id="MainContent" role="main">
    ${renderedSections.join('\n')}
  </main>
  ${isAdvertorial ? '' : renderFooter(isItalian)}
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://localhost:${PORT}`);
    const pathname = decodeURIComponent(url.pathname);

    if (pathname.startsWith('/assets/')) {
      const safeRel = path.normalize(pathname.slice('/assets/'.length)).replace(/^(\.\.(\/|\\|$))+/, '');
      const filePath = path.join(__dirname, 'assets', safeRel);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache',
        });
        fs.createReadStream(filePath).pipe(res);
        return;
      }
      res.writeHead(404);
      res.end('Asset not found');
      return;
    }

    if (pathname === '/cart/add.js' && req.method === 'POST') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ status: 'ok', items: [] }));
      return;
    }

    const html = await renderPage(req.url || '/');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Preview server error: ${err.message}`);
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Selfiko Shopify Theme Preview running on http://0.0.0.0:${PORT}`);
});
