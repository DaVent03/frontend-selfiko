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

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMoney(cents) {
  const n = Number(cents || 0) / 100;
  return `${n.toFixed(2).replace('.', ',')} €`;
}

/**
 * Local preview catalog strictly for inspecting real Shopify Liquid sections
 * (cards, carousel arrows, swatches, PDP specs, tutorial deep-links) without
 * hardcoding any sample data inside Liquid theme files.
 */
function buildPreviewCatalog(isItalian) {
  const makeMedia = (src, alt) => ({
    src,
    alt,
    media_type: 'image',
    preview_image: { src, alt, width: 800, height: 800 },
  });

  const products = [
    {
      id: 1001,
      handle: 'kit-amigurumi-pinguino',
      title: isItalian ? 'Pengu · Kit Pinguino' : 'Pengu · Penguin Kit',
      type: 'Kit Amigurumi',
      url: `/products/kit-amigurumi-pinguino${isItalian ? '' : '?lang=en'}`,
      available: true,
      price: 2490,
      compare_at_price: 0,
      tags: ['kit', 'principianti', 'video-tutorial'],
      description: isItalian
        ? 'Kit completo per creare il tuo primo amigurumi anche partendo da zero. Include filato tubolare facile da vedere punto per punto, anello magico pre-avviato, imbottitura, accessori e video tutorial passo-passo per destrorsi e mancini.'
        : 'Complete beginner kit to crochet your first amigurumi from scratch. Includes split-free tubular yarn, pre-started magic ring, stuffing, tools, and step-by-step video lessons for right- and left-handed crafters.',
      featured_media: makeMedia('/assets/sf-hero-pengu.jpg', 'Pengu — Kit amigurumi Pinguino'),
      media: [
        makeMedia('/assets/sf-hero-pengu.jpg', 'Pengu — vista frontale'),
        makeMedia('/assets/ky-cat-kit.jpg', 'Contenuto completo del kit Selfiko'),
        makeMedia('/assets/ky-cat-filati.jpg', 'Filato tubolare anti-sfilacciamento'),
      ],
      metafields: {
        custom: {
          livello: { value: isItalian ? 'Principiante assoluto' : 'Complete beginner' },
          tempo_stimato: { value: isItalian ? '2–3 ore' : '2–3 hours' },
          eta_consigliata: { value: '12+' },
          contenuto_kit: {
            value: isItalian
              ? 'Filato tubolare, anello avviato, imbottitura, uncinetto, ago, marcapunti e video guida'
              : 'Tubular yarn, pre-started ring, stuffing, hook, needle, stitch markers & video guide',
          },
          tutorial_slug: { value: 'pinguino' },
        },
      },
      options_with_values: [
        {
          name: isItalian ? 'Colore' : 'Color',
          values: [
            { name: isItalian ? 'Azzurro Ghiaccio' : 'Ice Blue', swatch: { color: '#7FA9C9' } },
            { name: isItalian ? 'Arancio Selfiko' : 'Selfiko Orange', swatch: { color: '#FF914D' } },
            { name: isItalian ? 'Antracite' : 'Charcoal', swatch: { color: '#24232A' } },
          ],
        },
      ],
      variants: [
        {
          id: 10011,
          title: isItalian ? 'Azzurro Ghiaccio' : 'Ice Blue',
          available: true,
          price: 2990,
          featured_media: makeMedia('/assets/ky-cat-amigurumi.jpg', 'Azzurro Ghiaccio'),
        },
        {
          id: 10012,
          title: isItalian ? 'Arancio Selfiko' : 'Selfiko Orange',
          available: true,
          price: 2990,
          featured_media: makeMedia('/assets/ky-cat-kit.jpg', 'Arancio Selfiko'),
        },
        {
          id: 10013,
          title: isItalian ? 'Antracite' : 'Charcoal',
          available: true,
          price: 2990,
          featured_media: makeMedia('/assets/ky-cat-filati.jpg', 'Antracite'),
        },
      ],
    },
    {
      id: 1002,
      handle: 'kit-amigurumi-froggo',
      title: isItalian ? 'Froggo · Kit Ranocchio' : 'Froggo · Frog Kit',
      type: 'Kit Amigurumi',
      url: `/products/kit-amigurumi-froggo${isItalian ? '' : '?lang=en'}`,
      available: true,
      price: 2490,
      compare_at_price: 0,
      tags: ['kit', 'principianti', 'video-tutorial'],
      description: isItalian
        ? 'Il ranocchio amigurumi perfetto per iniziare: filato tubolare anti-sfilacciamento, anello iniziale già pronto e video lezioni divise in brevi capitoli.'
        : 'The beginner frog amigurumi kit with split-free tubular yarn, pre-started magic ring, and bite-sized video chapters.',
      featured_media: makeMedia('/assets/sf-hero-froggo.jpg', 'Froggo — Kit amigurumi Ranocchio'),
      media: [
        makeMedia('/assets/sf-hero-froggo.jpg', 'Froggo — Kit amigurumi Ranocchio'),
        makeMedia('/assets/ky-cat-amigurumi.jpg', 'Dettaglio punti amigurumi'),
      ],
      metafields: {
        custom: {
          livello: { value: isItalian ? 'Principiante' : 'Beginner' },
          tempo_stimato: { value: isItalian ? '3 ore' : '3 hours' },
          eta_consigliata: { value: '12+' },
          contenuto_kit: {
            value: isItalian
              ? 'Filato tubolare, anello avviato, imbottitura, accessori e video tutorial'
              : 'Tubular yarn, pre-started ring, stuffing, accessories & video tutorial',
          },
          tutorial_slug: { value: 'volpe' },
        },
      },
      options_with_values: [
        {
          name: isItalian ? 'Colore' : 'Color',
          values: [
            { name: isItalian ? 'Ruggine' : 'Rust', swatch: { color: '#C85A26' } },
            { name: isItalian ? 'Panna' : 'Cream', swatch: { color: '#EFE5D8' } },
          ],
        },
      ],
      variants: [
        {
          id: 10021,
          title: isItalian ? 'Ruggine' : 'Rust',
          available: true,
          price: 2990,
          featured_media: makeMedia('/assets/ky-cat-kit.jpg', 'Ruggine'),
        },
        {
          id: 10022,
          title: isItalian ? 'Panna' : 'Cream',
          available: true,
          price: 2990,
          featured_media: makeMedia('/assets/ky-cat-amigurumi.jpg', 'Panna'),
        },
      ],
    },
    {
      id: 1003,
      handle: 'kit-amigurumi-bunnyko',
      title: isItalian ? 'Bunnyko · Kit Coniglietto' : 'Bunnyko · Bunny Kit',
      type: 'Kit Amigurumi',
      url: `/products/kit-amigurumi-bunnyko${isItalian ? '' : '?lang=en'}`,
      available: true,
      price: 2490,
      compare_at_price: 0,
      tags: ['kit', 'principianti', 'video-tutorial'],
      description: isItalian
        ? 'Ideale come primissimo progetto o idea regalo: punti regolari facili da contare e video tutorial guidato.'
        : 'Ideal as your very first project or gift: easy-to-count stitches and guided video tutorial.',
      featured_media: makeMedia('/assets/sf-hero-bunnyko.jpg', 'Bunnyko — Kit amigurumi Coniglietto'),
      media: [
        makeMedia('/assets/sf-hero-bunnyko.jpg', 'Bunnyko — Kit amigurumi Coniglietto'),
        makeMedia('/assets/ky-cat-fettucce.jpg', 'Dettaglio filato tubolare'),
      ],
      metafields: {
        custom: {
          livello: { value: isItalian ? 'Principiante assoluto' : 'Complete beginner' },
          tempo_stimato: { value: isItalian ? '2 ore' : '2 hours' },
          eta_consigliata: { value: '10+' },
          contenuto_kit: {
            value: isItalian
              ? 'Filato tubolare, anello avviato, imbottitura, accessori e video tutorial'
              : 'Tubular yarn, pre-started ring, stuffing, accessories & video tutorial',
          },
          tutorial_slug: { value: 'balena' },
        },
      },
      options_with_values: [
        {
          name: isItalian ? 'Colore' : 'Color',
          values: [
            { name: isItalian ? 'Blu Mare' : 'Sea Blue', swatch: { color: '#3E6B89' } },
            { name: isItalian ? 'Salvia' : 'Sage', swatch: { color: '#7D9B84' } },
            { name: isItalian ? 'Rosa Cipria' : 'Blush', swatch: { color: '#E2A6A0' } },
          ],
        },
      ],
      variants: [
        {
          id: 10031,
          title: isItalian ? 'Blu Mare' : 'Sea Blue',
          available: true,
          price: 2890,
          featured_media: makeMedia('/assets/ky-cat-filati.jpg', 'Blu Mare'),
        },
        {
          id: 10032,
          title: isItalian ? 'Salvia' : 'Sage',
          available: true,
          price: 2890,
          featured_media: makeMedia('/assets/ky-cat-fettucce.jpg', 'Salvia'),
        },
        {
          id: 10033,
          title: isItalian ? 'Rosa Cipria' : 'Blush',
          available: true,
          price: 2890,
          featured_media: makeMedia('/assets/ky-cat-amigurumi.jpg', 'Rosa Cipria'),
        },
      ],
    },
    {
      id: 1004,
      handle: 'kit-amigurumi-capybaby',
      title: isItalian ? 'Capybaby · Kit Capibara' : 'Capybaby · Capybara Kit',
      type: 'Kit Amigurumi',
      url: `/products/kit-amigurumi-capybaby${isItalian ? '' : '?lang=en'}`,
      available: true,
      price: 2490,
      compare_at_price: 0,
      tags: ['kit', 'principianti', 'video-tutorial'],
      description: isItalian
        ? 'Un progetto rilassante con tutto il necessario nella busta, pensato per completare il tuo personaggio al tuo ritmo.'
        : 'A relaxing project with everything in the pouch, designed to finish your character at your own pace.',
      featured_media: makeMedia('/assets/sf-hero-capybaby.jpg', 'Capybaby — Kit amigurumi Capibara'),
      media: [
        makeMedia('/assets/sf-hero-capybaby.jpg', 'Capybaby — Kit amigurumi Capibara'),
        makeMedia('/assets/ky-social-1.jpg', 'Creazione completata'),
      ],
      metafields: {
        custom: {
          livello: { value: isItalian ? 'Principiante assoluto' : 'Complete beginner' },
          tempo_stimato: { value: isItalian ? '2 ore' : '2 hours' },
          eta_consigliata: { value: '10+' },
          tutorial_slug: { value: 'pulcino' },
        },
      },
      options_with_values: [
        {
          name: isItalian ? 'Colore' : 'Color',
          values: [
            { name: isItalian ? 'Giallo Sole' : 'Sun Yellow', swatch: { color: '#F2C14E' } },
            { name: isItalian ? 'Pesca' : 'Peach', swatch: { color: '#F39C6B' } },
          ],
        },
      ],
      variants: [
        {
          id: 10041,
          title: isItalian ? 'Giallo Sole' : 'Sun Yellow',
          available: true,
          price: 2890,
          featured_media: makeMedia('/assets/ky-cat-fettucce.jpg', 'Giallo Sole'),
        },
        {
          id: 10042,
          title: isItalian ? 'Pesca' : 'Peach',
          available: true,
          price: 2890,
          featured_media: makeMedia('/assets/ky-social-1.jpg', 'Pesca'),
        },
      ],
    },
    {
      id: 1005,
      handle: 'kit-amigurumi-dinosauro',
      title: isItalian ? 'Kit amigurumi Dinosauro' : 'Dinosaur Amigurumi Kit',
      type: 'Kit Amigurumi',
      url: `/products/kit-amigurumi-dinosauro${isItalian ? '' : '?lang=en'}`,
      available: true,
      price: 3190,
      compare_at_price: 0,
      tags: ['kit', 'principianti', 'video-tutorial'],
      description: isItalian
        ? 'Kit amigurumi completo con dettagli divertenti e spiegazione video punto per punto.'
        : 'Complete amigurumi kit with playful details and stitch-by-stitch video guidance.',
      featured_media: makeMedia('/assets/ky-social-2.jpg', 'Kit amigurumi Dinosauro'),
      media: [
        makeMedia('/assets/ky-social-2.jpg', 'Kit amigurumi Dinosauro'),
        makeMedia('/assets/ky-cat-kit.jpg', 'Scatola completa del kit'),
      ],
      metafields: {
        custom: {
          livello: { value: isItalian ? 'Principiante' : 'Beginner' },
          tempo_stimato: { value: isItalian ? '3–4 ore' : '3–4 hours' },
          eta_consigliata: { value: '12+' },
          tutorial_slug: { value: 'dinosauro' },
        },
      },
      options_with_values: [
        {
          name: isItalian ? 'Colore' : 'Color',
          values: [
            { name: isItalian ? 'Verde Bosco' : 'Forest Green', swatch: { color: '#4E7A5B' } },
            { name: isItalian ? 'Ocra' : 'Ochre', swatch: { color: '#D49A3A' } },
          ],
        },
      ],
      variants: [
        {
          id: 10051,
          title: isItalian ? 'Verde Bosco' : 'Forest Green',
          available: true,
          price: 3190,
          featured_media: makeMedia('/assets/ky-social-2.jpg', 'Verde Bosco'),
        },
        {
          id: 10052,
          title: isItalian ? 'Ocra' : 'Ochre',
          available: true,
          price: 3190,
          featured_media: makeMedia('/assets/ky-cat-kit.jpg', 'Ocra'),
        },
      ],
    },
    {
      id: 1006,
      handle: 'kit-amigurumi-orso',
      title: isItalian ? 'Kit amigurumi Orsetto' : 'Bear Amigurumi Kit',
      type: 'Kit Amigurumi',
      url: `/products/kit-amigurumi-orso${isItalian ? '' : '?lang=en'}`,
      available: true,
      price: 2990,
      compare_at_price: 0,
      tags: ['kit', 'principianti', 'video-tutorial'],
      description: isItalian
        ? 'Un grande classico morbido da regalare o tenere sulla scrivania, completo di filato guidato e video tutorial.'
        : 'A soft classic to gift or keep on your desk, complete with guided yarn and video tutorial.',
      featured_media: makeMedia('/assets/ky-social-3.jpg', 'Kit amigurumi Orsetto'),
      media: [
        makeMedia('/assets/ky-social-3.jpg', 'Kit amigurumi Orsetto'),
        makeMedia('/assets/ky-cat-amigurumi.jpg', 'Dettaglio lavorazione'),
      ],
      metafields: {
        custom: {
          livello: { value: isItalian ? 'Principiante' : 'Beginner' },
          tempo_stimato: { value: isItalian ? '3 ore' : '3 hours' },
          eta_consigliata: { value: '12+' },
          tutorial_slug: { value: 'orso' },
        },
      },
      options_with_values: [
        {
          name: isItalian ? 'Colore' : 'Color',
          values: [
            { name: isItalian ? 'Caramello' : 'Caramel', swatch: { color: '#A97142' } },
            { name: isItalian ? 'Sabbia' : 'Sand', swatch: { color: '#D6C1A3' } },
          ],
        },
      ],
      variants: [
        {
          id: 10061,
          title: isItalian ? 'Caramello' : 'Caramel',
          available: true,
          price: 2990,
          featured_media: makeMedia('/assets/ky-social-3.jpg', 'Caramello'),
        },
        {
          id: 10062,
          title: isItalian ? 'Sabbia' : 'Sand',
          available: true,
          price: 2990,
          featured_media: makeMedia('/assets/ky-cat-amigurumi.jpg', 'Sabbia'),
        },
      ],
    },
  ];

  for (const p of products) {
    p.selected_or_first_available_variant = p.variants[0];
  }
  return products;
}

function prepareLiquidForPreview(raw) {
  return String(raw || '')
    .replace(/\{%-?\s*doc\s*-?%\}[\s\S]*?\{%-?\s*enddoc\s*-?%\}/g, '')
    .replace(/\{%-?\s*schema\s*-?%\}[\s\S]*?\{%-?\s*endschema\s*-?%\}/g, '')
    .replace(
      /\{%-?\s*render\s+'(quick-add-modal-styles|quantity-selector-styles|add-to-cart-button-styles|fly-to-cart-styles|quick-add)'[^%]*%\}/g,
      ''
    );
}

function createLiquidEngine(localeData, collectedStyles) {
  const engine = new Liquid({
    root: [
      path.join(__dirname, 'snippets'),
      path.join(__dirname, 'sections'),
      path.join(__dirname, 'blocks'),
    ],
    extname: '.liquid',
    strictFilters: false,
    strictVariables: false,
  });

  engine.registerTag('content_for', {
    parse() {},
    render() {
      return '';
    },
  });

  for (const tagName of ['schema', 'doc']) {
    engine.registerTag(tagName, {
      parse(_tagToken, remainTokens) {
        const stream = this.liquid.parser.parseStream(remainTokens);
        stream.on(`tag:end${tagName}`, () => stream.stop()).on('end', () => {});
        stream.start();
      },
      render() {
        return '';
      },
    });
  }

  for (const tagName of ['stylesheet', 'style']) {
    engine.registerTag(tagName, {
      parse(_tagToken, remainTokens) {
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
      const isProductForm = /['"]product['"]/.test(this.args);
      if (isProductForm) {
        emitter.write(`<form method="post" action="/cart/add" data-type="add-to-cart-form" data-sf-preview-atc${clsAttr}>`);
      } else {
        emitter.write(`<form method="post" action="#form-preview" onsubmit="event.preventDefault(); this.dataset.submitted='true'; var s=this.querySelector('[data-sf-form-status]'); if(s){s.hidden=false;}"${clsAttr}>`);
      }
      yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
      emitter.write('</form>');
    },
  });

  engine.registerFilter('asset_url', (filename) => `/assets/${String(filename || '').replace(/^\/+/, '')}`);

  engine.registerFilter('t', function (key, ...args) {
    let val = getNested(localeData, key);
    if (val === undefined) return String(key);
    if (typeof val !== 'string') return String(val);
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

  engine.registerFilter('money', (cents) => formatMoney(cents));
  engine.registerFilter('money_without_trailing_zeros', (cents) =>
    formatMoney(cents).replace(',00 €', ' €')
  );

  engine.registerFilter('remove_last', (str, sub) => {
    const s = String(str || '');
    const t = String(sub || '');
    return s.endsWith(t) ? s.slice(0, -t.length) : s;
  });

  engine.registerFilter('placeholder_svg_tag', (_name, cls) => {
    return `<div class="${cls || ''}" style="background:#FFF6EE;min-height:240px;"></div>`;
  });

  engine.registerFilter('image_url', (img) => {
    if (!img) return '';
    if (typeof img === 'string') return img;
    if (typeof img === 'object') return img.src || img.preview_image?.src || '';
    return '';
  });

  engine.registerFilter('image_tag', (url, ...args) => {
    const src = typeof url === 'string' ? url : url?.src || url?.preview_image?.src || '';
    if (!src) return '';
    let cls = '';
    let alt = '';
    for (const arg of args) {
      if (Array.isArray(arg) && arg.length === 2) {
        if (arg[0] === 'class') cls = String(arg[1]);
        if (arg[0] === 'alt') alt = String(arg[1]);
      }
    }
    return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" class="${escapeHtml(cls)}" loading="lazy">`;
  });

  engine.registerFilter('default_errors', (e) => String(e || ''));
  engine.registerFilter('handleize', (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
  );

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

function renderBrandWordmark(variant = 'default', size = 'header') {
  const color = variant === 'inverse' ? '#FFFFFF' : '#FF914D';
  const height = size === 'footer' ? '38px' : '32px';
  return `<span class="ky-brand-logo ky-brand-logo--${size}" style="color:${color};display:inline-flex;align-items:center;line-height:0;" aria-label="Selfiko">
    <svg viewBox="0 0 184 44" width="184" height="44" style="height:${height};width:auto;display:block;overflow:visible;" role="img" aria-hidden="true">
      <text x="0" y="33" fill="currentColor" font-family="'Plus Jakarta Sans','DM Sans',system-ui,sans-serif" font-size="36" font-weight="700" letter-spacing="-0.04em">selfiko</text>
      <circle cx="144" cy="8.5" r="3.4" fill="currentColor" opacity="0.92"></circle>
    </svg>
  </span>`;
}

function renderAnnouncementBar(headerGroup, globalSettings) {
  const sections = headerGroup.sections || {};
  const ann = Object.values(sections).find((s) => s.type === 'header-announcements');
  if (!ann) return '';
  const shipNum = Number(globalSettings.free_shipping_threshold || 0);
  const giftNum = Number(globalSettings.free_gift_threshold || 0);
  const giftLabel = String(globalSettings.free_gift_label || '').trim();
  const order = ann.block_order || Object.keys(ann.blocks || {});
  const messages = [];

  for (const bId of order) {
    const raw = String(ann.blocks?.[bId]?.settings?.text || '').trim();
    if (!raw) continue;
    if (raw.includes('{shipping_threshold}') && shipNum <= 0) continue;
    if (raw.includes('{gift_threshold}') && (giftNum <= 0 || !giftLabel)) continue;
    const resolved = raw
      .replace('{shipping_threshold}', String(shipNum))
      .replace('{gift_threshold}', String(giftNum))
      .replace('{gift_label}', giftLabel);
    messages.push(resolved);
  }
  if (messages.length === 0) return '';

  return `
    <div class="sf-preview-announcement" role="region" aria-label="Annunci">
      <div class="sf-preview-announcement__inner">
        <span>${escapeHtml(messages[0])}</span>
        ${messages[1] ? `<span class="sf-preview-announcement__extra" aria-hidden="true">·</span><span class="sf-preview-announcement__extra">${escapeHtml(messages[1])}</span>` : ''}
      </div>
    </div>
  `;
}

function renderHeader(isItalian, currentPath) {
  const q = isItalian ? '' : '?lang=en';
  const links = isItalian
    ? [
        { label: 'Catalogo', href: '/collections/all' },
        { label: 'Video tutorial', href: '/pages/inizia' },
        { label: 'Chi siamo', href: '/pages/chi-siamo' },
        { label: 'Contatti', href: '/pages/contact' },
        { label: 'Rivenditori', href: '/pages/rivenditori' },
      ]
    : [
        { label: 'Catalog', href: `/collections/all${q}` },
        { label: 'Video tutorials', href: `/pages/inizia${q}` },
        { label: 'About us', href: `/pages/chi-siamo${q}` },
        { label: 'Contact', href: `/pages/contact${q}` },
        { label: 'Stockists', href: `/pages/rivenditori${q}` },
      ];

  const langToggleHref = isItalian
    ? `${currentPath}${currentPath.includes('?') ? '&' : '?'}lang=en`
    : currentPath.replace(/[?&]lang=en/, '') || '/';

  return `
    <header id="header-component" class="sf-preview-header">
      <div class="sf-preview-header__inner">
        <div class="sf-preview-header__start">
          <button
            type="button"
            class="sf-preview-menu-btn"
            data-sf-mobile-menu-open
            aria-label="${isItalian ? 'Apri menu' : 'Open menu'}"
            aria-controls="sf-mobile-drawer"
            aria-expanded="false"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            </svg>
          </button>
          <a href="${isItalian ? '/' : '/?lang=en'}" class="sf-preview-header__logo" aria-label="Selfiko Italia">
            ${renderBrandWordmark('default', 'header')}
          </a>
        </div>
        <nav class="sf-preview-header__nav" aria-label="${isItalian ? 'Navigazione principale' : 'Main navigation'}">
          ${links
            .map(
              (l) =>
                `<a href="${l.href}" class="menu-list__link${currentPath === l.href.split('?')[0] ? ' is-current' : ''}"><span class="menu-list__link-title">${escapeHtml(l.label)}</span></a>`
            )
            .join('')}
        </nav>
        <div class="sf-preview-header__actions">
          <a href="${langToggleHref}" class="sf-preview-lang" title="Switch language">${isItalian ? 'IT / EN' : 'EN / IT'}</a>
          <button type="button" class="sf-preview-cart" data-sf-cart-open aria-label="${isItalian ? 'Apri carrello' : 'Open cart'}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 8h12l-1 12H7L6 8Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
              <path d="M9 8V6a3 3 0 0 1 6 0v2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            <span class="sf-preview-cart__count" data-sf-preview-cart-count>0</span>
          </button>
        </div>
      </div>
    </header>

    <dialog id="sf-mobile-drawer" class="sf-mobile-drawer" aria-label="${isItalian ? 'Menu di navigazione' : 'Navigation menu'}">
      <div class="sf-mobile-drawer__panel">
        <div class="sf-mobile-drawer__head">
          <a href="${isItalian ? '/' : '/?lang=en'}" class="sf-preview-header__logo" aria-label="Selfiko Italia">
            ${renderBrandWordmark('default', 'header')}
          </a>
          <button type="button" class="sf-mobile-drawer__close" data-sf-mobile-menu-close aria-label="${isItalian ? 'Chiudi menu' : 'Close menu'}">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <nav class="sf-mobile-drawer__nav" aria-label="${isItalian ? 'Menu mobile' : 'Mobile menu'}">
          ${links
            .map((l) => `<a href="${l.href}" class="sf-mobile-drawer__link" data-sf-drawer-link>${escapeHtml(l.label)}</a>`)
            .join('')}
        </nav>
        <div class="sf-mobile-drawer__foot">
          <a href="${langToggleHref}" class="sf-mobile-drawer__lang">
            ${isItalian ? 'Passa a English (EN)' : 'Switch to Italiano (IT)'}
          </a>
        </div>
      </div>
    </dialog>
  `;
}

function renderCartDrawer(isItalian, globalSettings) {
  const shipThreshold = Number(globalSettings.free_shipping_threshold || 0);
  return `
    <dialog id="sf-preview-cart-drawer" class="sf-cart-drawer" aria-label="${isItalian ? 'Carrello' : 'Shopping cart'}">
      <div class="sf-cart-drawer__panel">
        <div class="sf-cart-drawer__head">
          <h2 class="sf-cart-drawer__title">${isItalian ? 'Il tuo carrello' : 'Your cart'}</h2>
          <button type="button" class="sf-mobile-drawer__close" data-sf-cart-close aria-label="${isItalian ? 'Chiudi carrello' : 'Close cart'}">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        ${
          shipThreshold > 0
            ? `<div class="sf-cart-drawer__ship" data-sf-ship-bar data-threshold="${shipThreshold}">
                <p data-sf-ship-msg></p>
                <div class="sf-cart-drawer__track"><div class="sf-cart-drawer__fill" data-sf-ship-fill></div></div>
              </div>`
            : ''
        }
        <div class="sf-cart-drawer__body" data-sf-cart-items></div>
        <div class="sf-cart-drawer__foot">
          <div class="sf-cart-drawer__row">
            <span>${isItalian ? 'Subtotale' : 'Subtotal'}</span>
            <strong data-sf-cart-subtotal>0,00 €</strong>
          </div>
          <p class="sf-cart-drawer__note">
            ${
              isItalian
                ? 'Spedizione e imposte calcolate al checkout · Diritto di recesso legale di 14 giorni su kit integri.'
                : 'Shipping and taxes calculated at checkout · 14-day legal withdrawal right on intact kits.'
            }
          </p>
          <a href="/collections/all${isItalian ? '' : '?lang=en'}" class="sf-cart-drawer__cta" data-sf-cart-checkout>
            ${isItalian ? 'Procedi al checkout' : 'Proceed to checkout'}
          </a>
        </div>
      </div>
    </dialog>
  `;
}

function renderFooter(isItalian, globalSettings) {
  const q = isItalian ? '' : '?lang=en';
  const waNum = String(globalSettings.whatsapp_number || '390365517097').replace(/[^0-9]/g, '');
  const email = String(globalSettings.support_email || 'info@gugoltex.com');
  return `
    <footer class="sf-preview-footer">
      <div class="sf-preview-footer__inner">
        <div class="sf-preview-footer__brand">
          ${renderBrandWordmark('inverse', 'footer')}
          <p>
            ${
              isItalian
                ? 'Kit amigurumi per principianti con filato tubolare anti-sfilacciamento, anello iniziale pronto e video guida passo-passo. Distribuzione ufficiale Italia ed Europa: Gugoltex Group S.r.l., Salò (BS).'
                : 'Beginner amigurumi crochet kits with split-free tubular yarn, pre-started magic ring, and step-by-step video lessons. Official EU distributor: Gugoltex Group S.r.l., Salò (Italy).'
            }
          </p>
        </div>
        <div class="sf-preview-footer__cols">
          <div class="sf-preview-footer__col">
            <h3>${isItalian ? 'Esplora' : 'Explore'}</h3>
            <a href="/collections/all${q}">${isItalian ? 'Catalogo kit' : 'Kit catalog'}</a>
            <a href="/pages/inizia${q}">${isItalian ? 'Video tutorial' : 'Video tutorials'}</a>
            <a href="/pages/chi-siamo${q}">${isItalian ? 'Chi siamo' : 'About us'}</a>
            <a href="/pages/rivenditori${q}">${isItalian ? 'Diventa rivenditore' : 'Become a stockist'}</a>
          </div>
          <div class="sf-preview-footer__col">
            <h3>${isItalian ? 'Assistenza e legale' : 'Support & legal'}</h3>
            <a href="/pages/contact${q}">${isItalian ? 'Contatti' : 'Contact'}</a>
            ${waNum ? `<a href="https://wa.me/${waNum}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}
            <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>
            <a href="/pages/privacy-policy${q}">Privacy Policy</a>
            <a href="/pages/cookie-policy${q}">Cookie Policy</a>
          </div>
        </div>
      </div>
      <div class="sf-preview-footer__bottom">
        <span>© ${new Date().getFullYear()} Selfiko Italia · Gugoltex Group S.r.l. · Salò (BS)</span>
      </div>
    </footer>
  `;
}

function renderPreviewCatalogGrid(products, isItalian) {
  return `
    <section class="sf-preview-grid-section">
      <div class="sf-preview-grid-section__inner">
        <div class="sf-preview-grid-section__bar">
          <span class="sf-preview-grid-section__count">${products.length} ${isItalian ? 'kit disponibili' : 'kits available'}</span>
        </div>
        <div class="sf-preview-grid">
          ${products
            .map((p) => {
              const v0 = p.variants[0];
              const level = p.metafields?.custom?.livello?.value || '';
              return `
                <article class="ky-gv-card" data-ky-gv-card>
                  <div class="ky-gv-card__media">
                    <a href="${p.url}" class="ky-gv-card__link" aria-label="${escapeHtml(p.title)}">
                      <img src="${escapeHtml(p.featured_media.src)}" alt="${escapeHtml(p.title)}" class="ky-gv-card__img ky-gv-card__img--primary" data-ky-gv-primary loading="lazy">
                    </a>
                    ${level ? `<span class="ky-gv-card__badge">${escapeHtml(level)}</span>` : ''}
                    <form method="post" action="/cart/add" data-type="add-to-cart-form" data-sf-preview-atc class="sf-card-quick-add">
                      <input type="hidden" name="id" value="${v0.id}">
                      <input type="hidden" name="title" value="${escapeHtml(p.title)}">
                      <input type="hidden" name="price" value="${p.price}">
                      <input type="hidden" name="image" value="${escapeHtml(p.featured_media.src)}">
                      <button type="submit" class="sf-card-quick-add__btn" aria-label="${isItalian ? 'Aggiungi al carrello' : 'Add to cart'}: ${escapeHtml(p.title)}">
                        <span>+</span>
                      </button>
                    </form>
                  </div>
                  <div class="ky-gv-card__body">
                    <a href="${p.url}" class="ky-gv-card__title">${escapeHtml(p.title)}</a>
                    <div class="ky-gv-card__price">${formatMoney(p.price)}</div>
                    <div class="ky-gv-card__swatches">
                      ${p.options_with_values[0].values
                        .map((val, idx) => {
                          const v = p.variants[idx] || v0;
                          return `<button type="button" class="ky-gv-swatch${idx === 0 ? ' is-active' : ''}" style="--swatch-color:${val.swatch.color}" title="${escapeHtml(val.name)}" aria-label="${escapeHtml(val.name)}" aria-pressed="${idx === 0 ? 'true' : 'false'}" data-ky-gv-swatch data-variant-id="${v.id}" data-variant-image="${escapeHtml(v.featured_media.src)}" data-variant-available="true"></button>`;
                        })
                        .join('')}
                    </div>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </div>
    </section>
  `;
}

async function renderPreviewPdp(engine, baseScope, product, isItalian) {
  const productTemplate = readJsonc('templates/product.json');
  const mainSec = productTemplate.sections?.main || {};
  const detailsBlocks = mainSec.blocks?.['product-details']?.blocks || {};

  // Render real blocks/ky-yarn-specs.liquid and blocks/ky-pdp-extras.liquid via LiquidJS!
  const specsFile = path.join(__dirname, 'blocks/ky-yarn-specs.liquid');
  const extrasFile = path.join(__dirname, 'blocks/ky-pdp-extras.liquid');
  let specsHtml = '';
  let extrasHtml = '';

  const pdpScope = {
    ...baseScope,
    product,
    closest: { product },
    section: { id: 'pdp-preview', settings: {} },
  };

  if (fs.existsSync(specsFile)) {
    const specsCfg = detailsBlocks.ky_yarn_specs || { id: 'ky_yarn_specs', settings: {} };
    specsHtml = await engine.parseAndRender(fs.readFileSync(specsFile, 'utf8'), {
      ...pdpScope,
      block: { id: 'ky_yarn_specs', settings: normalizeSettings(specsCfg.settings || {}), shopify_attributes: '' },
    });
  }

  if (fs.existsSync(extrasFile)) {
    const extrasCfg = detailsBlocks.ky_pdp_extras || { id: 'ky_pdp_extras', settings: {} };
    extrasHtml = await engine.parseAndRender(fs.readFileSync(extrasFile, 'utf8'), {
      ...pdpScope,
      block: { id: 'ky_pdp_extras', settings: normalizeSettings(extrasCfg.settings || {}), shopify_attributes: '' },
    });
  }

  // Extract accordion rows directly from templates/product.json
  const accBlock = detailsBlocks.accordion_fP797L;
  const accRows = [];
  if (accBlock?.blocks) {
    const rowOrder = accBlock.block_order || Object.keys(accBlock.blocks);
    for (const rId of rowOrder) {
      const r = accBlock.blocks[rId];
      if (!r?.settings?.heading) continue;
      const innerText = Object.values(r.blocks || {})
        .map((b) => b?.settings?.text || '')
        .join('');
      accRows.push({
        heading: r.settings.heading,
        content: innerText,
        open: Boolean(r.settings.open_by_default),
      });
    }
  }

  const v0 = product.variants[0];
  const mediaList = product.media || [product.featured_media];

  return `
    <section class="sf-pdp">
      <div class="sf-pdp__inner">
        <a href="/collections/all${isItalian ? '' : '?lang=en'}" class="sf-pdp__back">
          ← ${isItalian ? 'Torna al catalogo' : 'Back to catalog'}
        </a>
        <div class="sf-pdp__grid">
          <div class="sf-pdp__media" data-sf-pdp-gallery>
            <div class="sf-pdp__stage">
              <img src="${escapeHtml(mediaList[0].src)}" alt="${escapeHtml(product.title)}" class="sf-pdp__main-img" data-sf-pdp-main>
              ${
                mediaList.length > 1
                  ? `<button type="button" class="sf-pdp__arrow sf-pdp__arrow--prev" data-sf-pdp-prev aria-label="${isItalian ? 'Foto precedente' : 'Previous photo'}">‹</button>
                     <button type="button" class="sf-pdp__arrow sf-pdp__arrow--next" data-sf-pdp-next aria-label="${isItalian ? 'Foto successiva' : 'Next photo'}">›</button>`
                  : ''
              }
            </div>
            ${
              mediaList.length > 1
                ? `<div class="sf-pdp__thumbs">
                    ${mediaList
                      .map(
                        (m, i) =>
                          `<button type="button" class="sf-pdp__thumb${i === 0 ? ' is-active' : ''}" data-sf-pdp-thumb="${i}" data-src="${escapeHtml(m.src)}" aria-label="${escapeHtml(m.alt)}">
                            <img src="${escapeHtml(m.src)}" alt="${escapeHtml(m.alt)}">
                          </button>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
          </div>

          <div class="sf-pdp__info">
            <h1 class="sf-pdp__title">${escapeHtml(product.title)}</h1>
            <div class="sf-pdp__price">${formatMoney(product.price)}</div>
            <p class="sf-pdp__desc">${escapeHtml(product.description)}</p>

            ${specsHtml}

            <form method="post" action="/cart/add" data-type="add-to-cart-form" data-sf-preview-atc class="sf-pdp__form">
              <input type="hidden" name="id" value="${v0.id}" data-sf-pdp-variant-id>
              <input type="hidden" name="title" value="${escapeHtml(product.title)}">
              <input type="hidden" name="price" value="${product.price}">
              <input type="hidden" name="image" value="${escapeHtml(product.featured_media.src)}">

              <div class="sf-pdp__swatches">
                <div class="sf-pdp__swatch-label">
                  ${escapeHtml(product.options_with_values[0].name)}:
                  <strong data-sf-pdp-selected-opt>${escapeHtml(v0.title)}</strong>
                </div>
                <div class="sf-pdp__swatch-list">
                  ${product.options_with_values[0].values
                    .map((val, idx) => {
                      const v = product.variants[idx] || v0;
                      return `<button type="button" class="ky-gv-swatch ky-gv-swatch--lg${idx === 0 ? ' is-active' : ''}" style="--swatch-color:${val.swatch.color}" title="${escapeHtml(val.name)}" aria-label="${escapeHtml(val.name)}" aria-pressed="${idx === 0 ? 'true' : 'false'}" data-sf-pdp-swatch data-variant-id="${v.id}" data-variant-title="${escapeHtml(v.title)}" data-variant-image="${escapeHtml(v.featured_media.src)}"></button>`;
                    })
                    .join('')}
                </div>
              </div>

              <div class="sf-pdp__buy-row">
                <div class="sf-pdp__qty">
                  <button type="button" data-sf-qty-dec aria-label="−">−</button>
                  <input type="number" name="quantity" value="1" min="1" max="20" readonly data-sf-qty-input>
                  <button type="button" data-sf-qty-inc aria-label="+">+</button>
                </div>
                <button type="submit" class="sf-pdp__atc">
                  ${isItalian ? 'Aggiungi al carrello' : 'Add to cart'}
                </button>
              </div>
            </form>

            ${extrasHtml}

            ${
              accRows.length > 0
                ? `<div class="sf-pdp__accordions">
                    ${accRows
                      .map(
                        (row) => `<details class="sf-pdp__acc"${row.open ? ' open' : ''}>
                          <summary>${escapeHtml(row.heading)}</summary>
                          <div class="sf-pdp__acc-body">${row.content}</div>
                        </details>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
          </div>
        </div>
      </div>
    </section>
  `;
}

async function renderPage(reqUrl) {
  const url = new URL(reqUrl, `http://localhost:${PORT}`);
  const isItalian = url.searchParams.get('lang') !== 'en';
  const localeData = readJsonc(isItalian ? 'locales/it.json' : 'locales/en.default.json');
  const settingsData = readJsonc('config/settings_data.json');
  const headerGroup = readJsonc('sections/header-group.json');
  const globalSettings = normalizeSettings(settingsData.current || {});
  const previewProducts = buildPreviewCatalog(isItalian);

  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  let templateRel = 'templates/index.json';
  let pageType = 'index';
  let activeProduct = null;

  if (pathname === '/pages/inizia') {
    templateRel = 'templates/page.inizia.json';
    pageType = 'page';
  } else if (pathname === '/pages/chi-siamo') {
    templateRel = 'templates/page.chi-siamo.json';
    pageType = 'page';
  } else if (pathname === '/pages/contact') {
    templateRel = 'templates/page.contact.json';
    pageType = 'page';
  } else if (pathname === '/pages/rivenditori') {
    templateRel = 'templates/page.rivenditori.json';
    pageType = 'page';
  } else if (pathname === '/pages/advertorial') {
    templateRel = 'templates/page.advertorial.json';
    pageType = 'page';
  } else if (pathname === '/pages/privacy-policy') {
    templateRel = 'templates/page.privacy-policy.json';
    pageType = 'page';
  } else if (pathname === '/pages/cookie-policy') {
    templateRel = 'templates/page.cookie-policy.json';
    pageType = 'page';
  } else if (pathname.startsWith('/collections/')) {
    templateRel = 'templates/collection.json';
    pageType = 'collection';
  } else if (pathname.startsWith('/products/')) {
    const handle = pathname.slice('/products/'.length);
    activeProduct = previewProducts.find((p) => p.handle === handle) || previewProducts[0];
    pageType = 'product';
  }

  const collectedStyles = new Set();
  const engine = createLiquidEngine(localeData, collectedStyles);

  const allCollection = {
    handle: 'all',
    title: isItalian ? 'Tutti i kit Selfiko' : 'All Selfiko kits',
    description: isItalian
      ? 'Kit amigurumi completi per principianti con filato tubolare anti-sfilacciamento, anello iniziale pronto e video tutorial passo-passo.'
      : 'Complete beginner amigurumi kits with split-free tubular yarn, pre-started magic ring, and step-by-step video tutorials.',
    products: previewProducts,
    products_count: previewProducts.length,
    url: `/collections/all${isItalian ? '' : '?lang=en'}`,
  };

  const baseScope = {
    settings: globalSettings,
    request: {
      locale: { iso_code: isItalian ? 'it' : 'en', direction: 'ltr' },
      design_mode: false,
      page_type: pageType,
    },
    routes: {
      root_url: isItalian ? '/' : '/?lang=en',
      all_products_collection_url: `/collections/all${isItalian ? '' : '?lang=en'}`,
      cart_url: '/cart',
      cart_add_url: '/cart/add',
    },
    collections: {
      all: allCollection,
      'kit-principianti': allCollection,
      'kit-completi': allCollection,
      kit: allCollection,
      amigurumi: allCollection,
    },
    collection: allCollection,
    shop: { name: 'Selfiko Italia' },
    page: { title: 'Selfiko Italia', content: '' },
    form: { email: '', posted_successfully: false, errors: null },
  };

  // Load real Selfiko design tokens CSS from snippets/ky-design-tokens.liquid
  const tokensPath = path.join(__dirname, 'snippets/ky-design-tokens.liquid');
  if (fs.existsSync(tokensPath)) {
    await engine.parseAndRender(prepareLiquidForPreview(fs.readFileSync(tokensPath, 'utf8')), baseScope);
  }

  const renderedSections = [];

  if (pageType === 'product' && activeProduct) {
    renderedSections.push(await renderPreviewPdp(engine, baseScope, activeProduct, isItalian));
    // Also render related carousel from index.json so users can browse other kits
    const indexTpl = readJsonc('templates/index.json');
    const relSec = indexTpl.sections?.ky_gv_bestsellers;
    if (relSec) {
      const secFile = path.join(__dirname, 'sections', `${relSec.type}.liquid`);
      if (fs.existsSync(secFile)) {
        const rawLiquid = prepareLiquidForPreview(fs.readFileSync(secFile, 'utf8'));
        const secContext = buildSectionContext('pdp_related', {
          ...relSec,
          settings: {
            ...relSec.settings,
            heading: isItalian ? 'Altri kit che potrebbero piacerti' : 'More kits you may like',
          },
        });
        const html = await engine.parseAndRender(rawLiquid, { ...baseScope, section: secContext });
        renderedSections.push(`<div id="shopify-section-pdp_related" class="shopify-section">${html}</div>`);
      }
    }
  } else {
    const templateJson = readJsonc(templateRel);
    const sectionOrder = templateJson.order || Object.keys(templateJson.sections || {});
    for (const secId of sectionOrder) {
      const secCfg = templateJson.sections?.[secId];
      if (!secCfg || !secCfg.type) continue;

      // For collection page main grid, render our real-style card grid
      if (pageType === 'collection' && secCfg.type === 'main-collection') {
        renderedSections.push(renderPreviewCatalogGrid(previewProducts, isItalian));
        continue;
      }

      const secFile = path.join(__dirname, 'sections', `${secCfg.type}.liquid`);
      if (!fs.existsSync(secFile)) continue;

      const rawLiquid = prepareLiquidForPreview(fs.readFileSync(secFile, 'utf8'));

      const secContext = buildSectionContext(secId, secCfg);
      try {
        const html = await engine.parseAndRender(rawLiquid, {
          ...baseScope,
          section: secContext,
        });
        renderedSections.push(`<div id="shopify-section-${secId}" class="shopify-section">${html}</div>`);
      } catch (err) {
        renderedSections.push(
          `<div class="shopify-section" style="padding:24px;color:#B84D0E;">Section ${secCfg.type} error: ${escapeHtml(err.message)}</div>`
        );
      }
    }
  }

  const isAdvertorial = pathname === '/pages/advertorial';

  return `<!doctype html>
<html lang="${isItalian ? 'it' : 'en'}" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${activeProduct ? `${escapeHtml(activeProduct.title)} — ` : ''}Selfiko Italia</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400..600&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    :root { --spacing-scale: 0.65; }
    @media (min-width: 750px) { :root { --spacing-scale: 1; } }
    html, body {
      margin: 0;
      padding: 0;
      background-color: #FAF7F4;
      color: #24232A;
      font-family: 'DM Sans', sans-serif;
      -webkit-font-smoothing: antialiased;
      overflow-x: clip;
    }
    .visually-hidden {
      position: absolute !important;
      width: 1px; height: 1px; padding: 0; margin: -1px;
      overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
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
      line-height: 1.35;
      padding: 7px 16px;
      text-align: center;
    }
    @media (min-width: 750px) { .sf-preview-announcement { padding: 8px 24px; } }
    .sf-preview-announcement__inner {
      max-width: 86rem;
      margin-inline: auto;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 4px 10px;
    }
    .sf-preview-announcement__extra { display: none; }
    @media (min-width: 640px) { .sf-preview-announcement__extra { display: inline; } }

    .sf-preview-header {
      position: sticky;
      top: 0;
      z-index: 40;
      background-color: #FAF7F4;
      border-block-end: 1px solid #E7DFD8;
      padding: 8px 16px;
    }
    @media (min-width: 750px) { .sf-preview-header { padding: 12px 24px; } }
    @media (min-width: 960px) { .sf-preview-header { padding-inline: 32px; } }
    .sf-preview-header__inner {
      max-width: 86rem;
      margin-inline: auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .sf-preview-header__start { display: inline-flex; align-items: center; gap: 8px; min-width: 0; }
    .sf-preview-menu-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 44px; height: 44px;
      margin-inline-start: -8px;
      border: 0; border-radius: 8px;
      background: transparent; color: #24232A; cursor: pointer;
    }
    @media (min-width: 900px) { .sf-preview-menu-btn { display: none; } }
    .sf-preview-header__logo { display: inline-flex; align-items: center; flex-shrink: 0; text-decoration: none; }
    .sf-preview-header__nav { display: none; align-items: center; gap: 28px; }
    @media (min-width: 900px) { .sf-preview-header__nav { display: flex; } }
    .sf-preview-header__nav a {
      color: #24232A;
      text-decoration: none;
      font-size: 0.9375rem;
      font-weight: 500;
      white-space: nowrap;
      padding-block: 4px;
      border-bottom: 2px solid transparent;
    }
    .sf-preview-header__nav a:hover,
    .sf-preview-header__nav a.is-current { color: #B84D0E; border-bottom-color: #FF914D; }
    .sf-preview-header__actions { display: inline-flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .sf-preview-lang {
      display: inline-flex; align-items: center; min-height: 36px;
      font-size: 0.8125rem; font-weight: 500; color: #24232A;
      text-decoration: none; padding: 0 10px;
      border: 1px solid #E7DFD8; border-radius: 8px; background: #FFFFFF; white-space: nowrap;
    }
    .sf-preview-lang:hover { background: #FFF6EE; border-color: #24232A; }
    .sf-preview-cart {
      appearance: none; border: 0; background: transparent; cursor: pointer;
      position: relative; display: inline-flex; align-items: center; justify-content: center;
      width: 44px; height: 44px; border-radius: 9999px; color: #24232A;
    }
    .sf-preview-cart__count {
      position: absolute; top: 4px; right: 2px; min-width: 18px; height: 18px;
      padding: 0 5px; border-radius: 9999px; background-color: #FF914D; color: #24232A;
      font-size: 0.6875rem; font-weight: 700; font-variant-numeric: tabular-nums;
      display: inline-flex; align-items: center; justify-content: center;
    }

    .sf-mobile-drawer, .sf-cart-drawer {
      margin: 0; padding: 0; border: 0;
      width: min(380px, 92vw); max-width: none; height: 100dvh; max-height: none;
      background-color: #FAF7F4; color: #24232A;
      box-shadow: 0 16px 40px rgb(36 35 42 / 0.22);
    }
    .sf-cart-drawer { margin-inline-start: auto; }
    .sf-mobile-drawer::backdrop, .sf-cart-drawer::backdrop {
      background: rgb(36 35 42 / 0.5); backdrop-filter: blur(4px);
    }
    .sf-mobile-drawer__panel, .sf-cart-drawer__panel {
      display: flex; flex-direction: column; height: 100%; padding: 18px;
    }
    .sf-mobile-drawer__head, .sf-cart-drawer__head {
      display: flex; align-items: center; justify-content: space-between;
      padding-block-end: 14px; border-block-end: 1px solid #E7DFD8;
    }
    .sf-cart-drawer__title { margin: 0; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 1.125rem; font-weight: 600; }
    .sf-mobile-drawer__close {
      appearance: none; width: 40px; height: 40px; border: 1px solid #E7DFD8; border-radius: 8px;
      background: #FFFFFF; color: #24232A; display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .sf-mobile-drawer__nav { display: flex; flex-direction: column; padding-block: 8px; flex: 1 1 auto; overflow-y: auto; }
    .sf-mobile-drawer__link {
      display: flex; align-items: center; min-height: 48px; padding-inline: 4px;
      color: #24232A; text-decoration: none; font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 1.0625rem; font-weight: 500; border-block-end: 1px solid #E7DFD8;
    }
    .sf-mobile-drawer__foot { padding-block-start: 16px; }
    .sf-mobile-drawer__lang {
      display: inline-flex; align-items: center; justify-content: center; width: 100%;
      min-height: 44px; padding: 0 16px; border-radius: 8px; background: #24232A; color: #FFFFFF;
      text-decoration: none; font-size: 0.875rem; font-weight: 500;
    }

    .sf-cart-drawer__ship { padding: 12px 0; border-block-end: 1px solid #E7DFD8; font-size: 0.8125rem; }
    .sf-cart-drawer__ship p { margin: 0 0 8px; }
    .sf-cart-drawer__track { height: 6px; border-radius: 9999px; background: #E7DFD8; overflow: hidden; }
    .sf-cart-drawer__fill { height: 100%; width: 0%; background: #FF914D; transition: width 0.25s ease; }
    .sf-cart-drawer__body { flex: 1 1 auto; overflow-y: auto; padding-block: 14px; display: flex; flex-direction: column; gap: 12px; }
    .sf-cart-item { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 12px; padding: 10px; background: #FFFFFF; border: 1px solid #E7DFD8; border-radius: 10px; }
    .sf-cart-item img { width: 64px; height: 64px; object-fit: cover; border-radius: 6px; }
    .sf-cart-item__title { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 0.875rem; font-weight: 600; margin: 0 0 4px; }
    .sf-cart-item__meta { display: flex; align-items: center; justify-content: space-between; font-size: 0.8125rem; font-variant-numeric: tabular-nums; }
    .sf-cart-item__qty { display: inline-flex; align-items: center; gap: 8px; border: 1px solid #E7DFD8; border-radius: 6px; padding: 2px 6px; }
    .sf-cart-item__qty button { appearance: none; border: 0; background: transparent; cursor: pointer; font-weight: 600; color: #24232A; padding: 2px 4px; }
    .sf-cart-drawer__foot { border-block-start: 1px solid #E7DFD8; padding-block-start: 14px; display: flex; flex-direction: column; gap: 10px; }
    .sf-cart-drawer__row { display: flex; justify-content: space-between; font-size: 1rem; font-variant-numeric: tabular-nums; }
    .sf-cart-drawer__note { margin: 0; font-size: 0.75rem; color: rgb(36 35 42 / 0.72); line-height: 1.45; }
    .sf-cart-drawer__cta {
      display: inline-flex; align-items: center; justify-content: center; min-height: 46px;
      border-radius: 8px; background: #FF914D; color: #24232A; font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.9375rem; font-weight: 600; text-decoration: none;
    }

    /* Catalog grid matching Knit your SELF proven card styling in Selfiko palette */
    .sf-preview-grid-section { padding: 24px 16px 64px; }
    @media (min-width: 750px) { .sf-preview-grid-section { padding: 32px 24px 80px; } }
    .sf-preview-grid-section__inner { max-width: 86rem; margin-inline: auto; }
    .sf-preview-grid-section__bar { margin-block-end: 20px; font-size: 0.875rem; color: rgb(36 35 42 / 0.72); font-variant-numeric: tabular-nums; }
    .sf-preview-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
    @media (min-width: 900px) { .sf-preview-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 22px; } }
    .sf-preview-grid .ky-gv-card { background: #FFFFFF; border: 1px solid #E7DFD8; border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; }
    .sf-preview-grid .ky-gv-card__media { position: relative; aspect-ratio: 1 / 1; background: #FFF6EE; overflow: hidden; }
    .sf-preview-grid .ky-gv-card__img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.35s ease; }
    .sf-preview-grid .ky-gv-card:hover .ky-gv-card__img { transform: scale(1.03); }
    .sf-preview-grid .ky-gv-card__badge { position: absolute; top: 10px; left: 10px; background: rgb(255 255 255 / 0.94); border: 1px solid #E7DFD8; color: #24232A; font-size: 0.75rem; font-weight: 500; padding: 3px 8px; border-radius: 6px; }
    .sf-card-quick-add { position: absolute; bottom: 10px; right: 10px; margin: 0; }
    .sf-card-quick-add__btn { appearance: none; width: 38px; height: 38px; border-radius: 9999px; border: 1px solid #E7DFD8; background: #FFFFFF; color: #24232A; font-size: 1.25rem; line-height: 1; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 4px 12px rgb(36 35 42 / 0.12); }
    .sf-card-quick-add__btn:hover { background: #FF914D; border-color: #FF914D; }
    .sf-preview-grid .ky-gv-card__body { padding: 14px; display: flex; flex-direction: column; gap: 6px; }
    .sf-preview-grid .ky-gv-card__title { color: #24232A; text-decoration: none; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 0.9375rem; font-weight: 600; line-height: 1.3; }
    .sf-preview-grid .ky-gv-card__price { font-size: 0.9375rem; font-weight: 600; font-variant-numeric: tabular-nums; color: #24232A; }
    .sf-preview-grid .ky-gv-card__swatches { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 4px; }
    .ky-gv-swatch { width: 20px; height: 20px; border-radius: 9999px; border: 1px solid rgb(36 35 42 / 0.2); background: var(--swatch-color, #FF914D); cursor: pointer; padding: 0; }
    .ky-gv-swatch.is-active { outline: 2px solid #24232A; outline-offset: 2px; }
    .ky-gv-swatch--lg { width: 32px; height: 32px; }

    /* PDP layout */
    .sf-pdp { padding: 24px 16px 56px; }
    @media (min-width: 750px) { .sf-pdp { padding: 32px 24px 72px; } }
    .sf-pdp__inner { max-width: 82rem; margin-inline: auto; }
    .sf-pdp__back { display: inline-flex; align-items: center; gap: 6px; margin-block-end: 18px; color: #24232A; text-decoration: none; font-size: 0.875rem; font-weight: 500; }
    .sf-pdp__back:hover { color: #B84D0E; }
    .sf-pdp__grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; align-items: start; }
    @media (min-width: 900px) { .sf-pdp__grid { grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); gap: 48px; } }
    .sf-pdp__stage { position: relative; aspect-ratio: 1 / 1; background: #FFFFFF; border: 1px solid #E7DFD8; border-radius: 14px; overflow: hidden; }
    .sf-pdp__main-img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .sf-pdp__arrow { position: absolute; top: 50%; transform: translateY(-50%); width: 42px; height: 42px; border-radius: 9999px; border: 1px solid #E7DFD8; background: rgb(255 255 255 / 0.94); color: #24232A; font-size: 1.5rem; line-height: 1; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
    .sf-pdp__arrow--prev { left: 12px; }
    .sf-pdp__arrow--next { right: 12px; }
    .sf-pdp__thumbs { display: flex; gap: 10px; margin-top: 12px; }
    .sf-pdp__thumb { width: 68px; height: 68px; padding: 3px; border-radius: 8px; border: 1px solid #E7DFD8; background: #FFFFFF; cursor: pointer; overflow: hidden; }
    .sf-pdp__thumb.is-active { border-color: #24232A; box-shadow: 0 0 0 1px #24232A; }
    .sf-pdp__thumb img { width: 100%; height: 100%; object-fit: cover; border-radius: 5px; display: block; }
    .sf-pdp__info { display: flex; flex-direction: column; gap: 16px; }
    .sf-pdp__title { margin: 0; font-family: 'Plus Jakarta Sans', sans-serif; font-size: clamp(1.75rem, 3vw, 2.35rem); font-weight: 600; letter-spacing: -0.02em; line-height: 1.15; }
    .sf-pdp__price { font-size: 1.375rem; font-weight: 600; font-variant-numeric: tabular-nums; }
    .sf-pdp__desc { margin: 0; font-size: 0.96875rem; line-height: 1.6; color: rgb(36 35 42 / 0.82); }
    .sf-pdp__form { display: flex; flex-direction: column; gap: 16px; }
    .sf-pdp__swatch-label { font-size: 0.875rem; margin-bottom: 8px; }
    .sf-pdp__swatch-list { display: flex; flex-wrap: wrap; gap: 10px; }
    .sf-pdp__buy-row { display: flex; gap: 12px; align-items: stretch; }
    .sf-pdp__qty { display: inline-flex; align-items: center; border: 1px solid #E7DFD8; border-radius: 8px; background: #FFFFFF; }
    .sf-pdp__qty button { appearance: none; border: 0; background: transparent; width: 40px; height: 48px; font-size: 1.125rem; cursor: pointer; color: #24232A; }
    .sf-pdp__qty input { width: 38px; border: 0; text-align: center; font-family: inherit; font-size: 0.9375rem; font-weight: 600; font-variant-numeric: tabular-nums; background: transparent; }
    .sf-pdp__atc { flex: 1 1 auto; min-height: 48px; padding: 0 24px; border: 0; border-radius: 8px; background: #FF914D; color: #24232A; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 0.96875rem; font-weight: 600; cursor: pointer; }
    .sf-pdp__atc:hover { background: #E97C36; }
    .sf-pdp__accordions { border-top: 1px solid #E7DFD8; margin-top: 8px; }
    .sf-pdp__acc { border-bottom: 1px solid #E7DFD8; }
    .sf-pdp__acc summary { padding: 14px 0; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 0.96875rem; font-weight: 600; cursor: pointer; }
    .sf-pdp__acc-body { padding-bottom: 16px; font-size: 0.9rem; line-height: 1.6; color: rgb(36 35 42 / 0.84); }
    .sf-pdp__acc-body p { margin: 0 0 8px; }

    .sf-preview-footer { background-color: #24232A; color: #FAF7F4; padding: 40px 16px 28px; }
    @media (min-width: 750px) { .sf-preview-footer { padding: 56px 24px 32px; } }
    @media (min-width: 960px) { .sf-preview-footer { padding-inline: 32px; } }
    .sf-preview-footer__inner {
      max-width: 86rem; margin-inline: auto; display: grid; grid-template-columns: minmax(0, 1fr);
      gap: 28px; padding-block-end: 28px; border-block-end: 1px solid rgb(255 255 255 / 0.14);
    }
    @media (min-width: 900px) {
      .sf-preview-footer__inner { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1.6fr); gap: 48px; padding-block-end: 36px; }
    }
    .sf-preview-footer__brand p { margin: 14px 0 0; font-size: 0.9375rem; line-height: 1.6; color: rgb(250 247 244 / 0.78); max-width: 44ch; }
    .sf-preview-footer__cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
    .sf-preview-footer__col { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
    .sf-preview-footer__col h3 { margin: 0 0 4px; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 0.9375rem; font-weight: 600; color: #FFFFFF; }
    .sf-preview-footer__col a { display: inline-flex; align-items: center; min-height: 32px; color: rgb(250 247 244 / 0.78); text-decoration: none; font-size: 0.875rem; }
    .sf-preview-footer__col a:hover { color: #FF914D; }
    .sf-preview-footer__bottom { max-width: 86rem; margin: 20px auto 0; font-size: 0.75rem; color: rgb(250 247 244 / 0.62); }

    ${Array.from(collectedStyles).join('\n\n')}
  </style>
  <script src="/assets/ky-gv.js" type="module" defer></script>
  <script src="/assets/ky-motion.js" type="module" defer></script>
</head>
<body>
  ${isAdvertorial ? '' : renderAnnouncementBar(headerGroup, globalSettings)}
  ${isAdvertorial ? '' : renderHeader(isItalian, pathname)}
  ${isAdvertorial ? '' : renderCartDrawer(isItalian, globalSettings)}
  <main id="MainContent" role="main">
    ${renderedSections.join('\n')}
  </main>
  ${isAdvertorial ? '' : renderFooter(isItalian, globalSettings)}
  <script>
    (function () {
      var isIt = document.documentElement.lang === 'it';
      function fmt(cents) {
        return (Number(cents || 0) / 100).toFixed(2).replace('.', ',') + ' €';
      }

      // Mobile nav drawer
      var mDrawer = document.getElementById('sf-mobile-drawer');
      var mOpen = document.querySelector('[data-sf-mobile-menu-open]');
      var mClose = document.querySelector('[data-sf-mobile-menu-close]');
      if (mDrawer && mOpen) {
        mOpen.addEventListener('click', function () {
          if (!mDrawer.open) mDrawer.showModal();
          mOpen.setAttribute('aria-expanded', 'true');
        });
        if (mClose) mClose.addEventListener('click', function () { mDrawer.close(); });
        mDrawer.addEventListener('click', function (e) { if (e.target === mDrawer) mDrawer.close(); });
        mDrawer.addEventListener('close', function () { mOpen.setAttribute('aria-expanded', 'false'); });
      }

      // Preview cart drawer state
      var cart = [];
      try { cart = JSON.parse(sessionStorage.getItem('sf_preview_cart') || '[]'); } catch (e) {}
      var cDrawer = document.getElementById('sf-preview-cart-drawer');
      var cOpen = document.querySelector('[data-sf-cart-open]');
      var cClose = document.querySelector('[data-sf-cart-close]');
      var cCount = document.querySelector('[data-sf-preview-cart-count]');
      var cList = document.querySelector('[data-sf-cart-items]');
      var cSub = document.querySelector('[data-sf-cart-subtotal]');
      var shipBar = document.querySelector('[data-sf-ship-bar]');
      var shipMsg = document.querySelector('[data-sf-ship-msg]');
      var shipFill = document.querySelector('[data-sf-ship-fill]');

      function saveAndRenderCart() {
        try { sessionStorage.setItem('sf_preview_cart', JSON.stringify(cart)); } catch (e) {}
        var totalQty = cart.reduce(function (s, i) { return s + i.qty; }, 0);
        var totalCents = cart.reduce(function (s, i) { return s + i.price * i.qty; }, 0);
        if (cCount) cCount.textContent = String(totalQty);
        if (cSub) cSub.textContent = fmt(totalCents);
        if (shipBar && shipMsg && shipFill) {
          var th = Number(shipBar.dataset.threshold || 0) * 100;
          var pct = th > 0 ? Math.min(100, Math.round((totalCents / th) * 100)) : 0;
          shipFill.style.width = pct + '%';
          if (totalCents >= th) {
            shipMsg.textContent = isIt ? 'Spedizione gratuita sbloccata' : 'Free shipping unlocked';
          } else {
            shipMsg.textContent = (isIt ? 'Mancano ' : 'Add ') + fmt(th - totalCents) + (isIt ? ' alla spedizione gratuita' : ' for free shipping');
          }
        }
        if (!cList) return;
        if (cart.length === 0) {
          cList.innerHTML = '<p style="margin:24px 0;color:rgb(36 35 42 / 0.7);font-size:0.9rem;">' + (isIt ? 'Il carrello è vuoto. Aggiungi un kit per iniziare.' : 'Your cart is empty. Add a kit to get started.') + '</p>';
          return;
        }
        cList.innerHTML = cart.map(function (item, idx) {
          return '<div class="sf-cart-item">' +
            '<img src="' + item.image + '" alt="">' +
            '<div><p class="sf-cart-item__title">' + item.title + '</p>' +
            '<div class="sf-cart-item__meta">' +
              '<span class="sf-cart-item__qty"><button type="button" data-cart-dec="' + idx + '">−</button><span>' + item.qty + '</span><button type="button" data-cart-inc="' + idx + '">+</button></span>' +
              '<strong>' + fmt(item.price * item.qty) + '</strong>' +
            '</div></div></div>';
        }).join('');
      }

      if (cOpen && cDrawer) cOpen.addEventListener('click', function () { saveAndRenderCart(); if (!cDrawer.open) cDrawer.showModal(); });
      if (cClose && cDrawer) cClose.addEventListener('click', function () { cDrawer.close(); });
      if (cDrawer) {
        cDrawer.addEventListener('click', function (e) {
          if (e.target === cDrawer) cDrawer.close();
          var dec = e.target.closest('[data-cart-dec]');
          var inc = e.target.closest('[data-cart-inc]');
          if (dec) {
            var i = Number(dec.dataset.cartDec);
            cart[i].qty -= 1;
            if (cart[i].qty <= 0) cart.splice(i, 1);
            saveAndRenderCart();
          } else if (inc) {
            var j = Number(inc.dataset.cartInc);
            cart[j].qty += 1;
            saveAndRenderCart();
          }
        });
      }

      document.addEventListener('sf:bundle-added', function (e) {
        var added = (e.detail && e.detail.items) || [];
        added.forEach(function (item) {
          var existing = cart.find(function (x) { return x.id === String(item.id); });
          if (existing) existing.qty += 1;
          else cart.push({ id: String(item.id), title: item.title, price: Number(item.price || 2490), image: item.image || '/assets/sf-hero-pengu.jpg', qty: 1 });
        });
        saveAndRenderCart();
        if (cDrawer && !cDrawer.open) cDrawer.showModal();
      });

      document.addEventListener('submit', function (e) {
        var form = e.target.closest('[data-sf-preview-atc]');
        if (!form) return;
        e.preventDefault();
        var fd = new FormData(form);
        var id = String(fd.get('id') || '1');
        var title = String(fd.get('title') || 'Kit Selfiko');
        var price = Number(fd.get('price') || 2490);
        var image = String(fd.get('image') || '/assets/sf-hero-pengu.jpg');
        var qty = Math.max(1, Number(fd.get('quantity') || 1));
        var existing = cart.find(function (x) { return x.id === id; });
        if (existing) existing.qty += qty;
        else cart.push({ id: id, title: title, price: price, image: image, qty: qty });
        saveAndRenderCart();
        if (cDrawer && !cDrawer.open) cDrawer.showModal();
      });

      // PDP gallery & swatches
      var gallery = document.querySelector('[data-sf-pdp-gallery]');
      if (gallery) {
        var mainImg = gallery.querySelector('[data-sf-pdp-main]');
        var thumbs = Array.from(gallery.querySelectorAll('[data-sf-pdp-thumb]'));
        var idx = 0;
        function setSlide(n) {
          if (!thumbs.length) return;
          idx = (n + thumbs.length) % thumbs.length;
          thumbs.forEach(function (t, i) { t.classList.toggle('is-active', i === idx); });
          if (mainImg && thumbs[idx]) mainImg.src = thumbs[idx].dataset.src;
        }
        thumbs.forEach(function (t, i) { t.addEventListener('click', function () { setSlide(i); }); });
        var prev = gallery.querySelector('[data-sf-pdp-prev]');
        var next = gallery.querySelector('[data-sf-pdp-next]');
        if (prev) prev.addEventListener('click', function () { setSlide(idx - 1); });
        if (next) next.addEventListener('click', function () { setSlide(idx + 1); });

        document.querySelectorAll('[data-sf-pdp-swatch]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            document.querySelectorAll('[data-sf-pdp-swatch]').forEach(function (b) {
              b.classList.toggle('is-active', b === btn);
              b.setAttribute('aria-pressed', String(b === btn));
            });
            var vid = document.querySelector('[data-sf-pdp-variant-id]');
            var lbl = document.querySelector('[data-sf-pdp-selected-opt]');
            if (vid && btn.dataset.variantId) vid.value = btn.dataset.variantId;
            if (lbl && btn.dataset.variantTitle) lbl.textContent = btn.dataset.variantTitle;
            if (mainImg && btn.dataset.variantImage) mainImg.src = btn.dataset.variantImage;
          });
        });

        var qIn = document.querySelector('[data-sf-qty-input]');
        var qDec = document.querySelector('[data-sf-qty-dec]');
        var qInc = document.querySelector('[data-sf-qty-inc]');
        if (qIn && qDec && qInc) {
          qDec.addEventListener('click', function () { qIn.value = String(Math.max(1, Number(qIn.value) - 1)); });
          qInc.addEventListener('click', function () { qIn.value = String(Math.min(20, Number(qIn.value) + 1)); });
        }
      }

      // Catalog grid swatches (outside <ky-gv-carousel>)
      document.querySelectorAll('.sf-preview-grid [data-ky-gv-swatch]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var card = btn.closest('[data-ky-gv-card]');
          if (!card) return;
          card.querySelectorAll('[data-ky-gv-swatch]').forEach(function (b) {
            b.classList.toggle('is-active', b === btn);
            b.setAttribute('aria-pressed', String(b === btn));
          });
          var img = card.querySelector('[data-ky-gv-primary]');
          if (img && btn.dataset.variantImage) img.src = btn.dataset.variantImage;
          var idIn = card.querySelector('input[name="id"]');
          if (idIn && btn.dataset.variantId) idIn.value = btn.dataset.variantId;
        });
      });

      saveAndRenderCart();
    })();
  </script>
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

if (process.argv.includes('--check')) {
  const jsonFiles = [
    'config/settings_data.json',
    'config/settings_schema.json',
    'sections/header-group.json',
    'sections/footer-group.json',
    'templates/index.json',
    'templates/collection.json',
    'templates/product.json',
    'templates/page.inizia.json',
    'templates/page.chi-siamo.json',
    'templates/page.contact.json',
    'templates/page.rivenditori.json',
    'templates/page.privacy-policy.json',
    'templates/page.cookie-policy.json',
    'templates/page.advertorial.json',
    'locales/it.json',
    'locales/en.default.json',
    'locales/it.schema.json',
    'locales/en.default.schema.json',
  ];
  for (const rel of jsonFiles) {
    readJsonc(rel);
  }
  const routesToVerify = [
    '/',
    '/collections/all',
    '/products/kit-amigurumi-pinguino',
    '/pages/inizia',
    '/pages/chi-siamo',
    '/pages/contact',
    '/pages/rivenditori',
    '/pages/privacy-policy',
    '/pages/cookie-policy',
    '/pages/advertorial',
  ];
  for (const r of routesToVerify) {
    const html = await renderPage(r);
    if (html.includes('error:') && html.includes('Section ')) {
      throw new Error(`Liquid render error on route ${r}`);
    }
  }
  console.log(`Verified ${jsonFiles.length} theme JSON files and ${routesToVerify.length} rendered routes.`);
  process.exit(0);
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Selfiko Shopify Theme Preview running on http://0.0.0.0:${PORT}`);
});
