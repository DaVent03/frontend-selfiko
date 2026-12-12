/**
 * Knit your SELF — GSAP/ScrollTrigger-Grade Native Shopify Motion & Video Engine:
 * 1. Hero Entrance Timeline ([data-ky-hero-anim] with staggered reveal choreography)
 * 2. ScrollTrigger.batch()-style Viewport Reveal Batcher ([data-ky-reveal] + collection grid cards)
 * 3. Smooth RAF Exponential-Damping Scroll Scrub ([data-ky-scrub]) for hero/editorial parallax
 * 4. Magnetic Pointer Micro-Interactions ([data-ky-magnetic]) on hover-capable desktops
 * 5. Hero & Single-Active Reel Video Controllers
 * 6. <ky-swatch-filter> & <ky-dye-lot-toggle>
 */

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
const CAN_HOVER = window.matchMedia('(hover: hover) and (pointer: fine)');
const REVEAL_SELECTOR = '[data-ky-reveal]:not(.is-visible)';
const HERO_ANIM_SELECTOR = '[data-ky-hero-anim]:not(.is-visible)';
const DEFAULT_DYE_TAG = '[Stesso bagno di tintura richiesto]';

let revealObserver = null;
let heroObserver = null;
let touchReelObserver = null;
let sweepScheduled = false;
let revealScrollBound = false;

/** @type {Set<HTMLElement>} */
let pendingRevealBatch = new Set();
/** @type {number | null} */
let batchTimerId = null;

/** @type {HTMLVideoElement | null} */
let activeReelVideo = null;
/** @type {HTMLElement | null} */
let activeReelCard = null;
/** @type {Map<HTMLElement, number>} */
const touchStripRatios = new Map();

/**
 * @typedef {Object} ScrubEntry
 * @property {HTMLElement} el
 * @property {string} type
 * @property {number} range
 * @property {number} current
 * @property {number} target
 */

/** @type {Map<HTMLElement, ScrubEntry>} */
const scrubEntries = new Map();
let scrubListenersBound = false;
let scrubRafId = null;
let scrubLastTime = 0;

/**
 * Reveals an element immediately or triggers its CSS transition.
 * @param {Element} el
 */
function revealImmediately(el) {
  el.classList.add('is-visible');
}

/**
 * Flushes the accumulated viewport reveal batch sorted top-to-bottom, left-to-right.
 */
function flushRevealBatch() {
  batchTimerId = null;
  if (!pendingRevealBatch.size) return;

  const items = Array.from(pendingRevealBatch)
    .filter((el) => el.isConnected && !el.classList.contains('is-visible'))
    .map((el) => ({ el, rect: el.getBoundingClientRect() }))
    .sort((a, b) => {
      const rowDelta = a.rect.top - b.rect.top;
      if (Math.abs(rowDelta) > 24) return rowDelta;
      return a.rect.left - b.rect.left;
    });

  pendingRevealBatch.clear();

  items.forEach((item, index) => {
    const { el } = item;
    if (!el.style.getPropertyValue('--ky-delay')) {
      const delayMs = Math.min(index * 65, 390);
      el.style.setProperty('--ky-delay', `${delayMs}ms`);
    }
    revealImmediately(el);
    revealObserver?.unobserve(el);
  });
}

/**
 * Queues a newly intersecting reveal element into the 45ms ScrollTrigger-style batch window.
 * @param {HTMLElement} el
 */
function queueRevealBatch(el) {
  pendingRevealBatch.add(el);
  if (batchTimerId !== null) return;
  batchTimerId = window.setTimeout(flushRevealBatch, 42);
}

/**
 * Promotes collection/search product cards into staggered scale reveals when dynamically added.
 * @param {ParentNode} root
 */
function tagCollectionGridCards(root) {
  const cards = root.querySelectorAll('.collection-wrapper .product-grid__item:not([data-ky-reveal])');
  let index = 0;
  for (const card of cards) {
    if (!(card instanceof HTMLElement)) continue;
    card.setAttribute('data-ky-reveal', 'scale');
    card.style.setProperty('--ky-delay', `${(index % 4) * 55}ms`);
    index += 1;
  }
}

/**
 * Runs staggered entrance choreography for hero copy, CTA, featured card, and badge.
 * Never touches hero media containers so LCP renders immediately.
 * @param {ParentNode} root
 */
function initHeroTimeline(root = document) {
  const targets = Array.from(root.querySelectorAll(HERO_ANIM_SELECTOR)).filter(
    (el) => el instanceof HTMLElement
  );
  if (!targets.length) return;

  targets.sort(
    (a, b) => Number(a.dataset.kyHeroOrder || 0) - Number(b.dataset.kyHeroOrder || 0)
  );

  if (REDUCED_MOTION.matches) {
    for (const el of targets) revealImmediately(el);
    return;
  }

  targets.forEach((el, idx) => {
    if (!el.style.getPropertyValue('--ky-delay')) {
      const order = Number(el.dataset.kyHeroOrder ?? idx);
      el.style.setProperty('--ky-delay', `${Math.min(order * 55, 280)}ms`);
    }
  });

  window.requestAnimationFrame(() => {
    for (const el of targets) {
      revealImmediately(el);
    }
  });
}

/**
 * Passive scroll safety sweep ensuring no reveal element stays stuck below threshold.
 */
function revealVisibleOnScroll() {
  const vh = window.innerHeight || 900;
  const remaining = document.querySelectorAll(REVEAL_SELECTOR);
  if (!remaining.length) return;

  for (const el of remaining) {
    if (!(el instanceof HTMLElement)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.top < vh + 60) {
      queueRevealBatch(el);
    }
  }
}

/**
 * Observes [data-ky-reveal] elements with batched staggering and scroll fallback sweep.
 * @param {ParentNode} root
 */
function observeReveals(root = document) {
  tagCollectionGridCards(root);

  const targets = Array.from(root.querySelectorAll(REVEAL_SELECTOR)).filter(
    (el) => el instanceof HTMLElement
  );
  if (!targets.length) return;

  if (REDUCED_MOTION.matches || !('IntersectionObserver' in window)) {
    for (const el of targets) revealImmediately(el);
    return;
  }

  if (!revealObserver) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) continue;
          queueRevealBatch(entry.target);
        }
      },
      { rootMargin: '0px 0px 40px 0px', threshold: 0 }
    );
  }

  if (!revealScrollBound) {
    revealScrollBound = true;
    window.addEventListener('scroll', revealVisibleOnScroll, { passive: true });
    document.addEventListener('scroll', revealVisibleOnScroll, { passive: true, capture: true });
  }

  let aboveFoldIdx = 0;
  for (const el of targets) {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      if (!el.style.getPropertyValue('--ky-delay')) {
        el.style.setProperty('--ky-delay', `${Math.min(aboveFoldIdx * 55, 275)}ms`);
        aboveFoldIdx += 1;
      }
      revealImmediately(el);
    } else {
      revealObserver.observe(el);
    }
  }

  if (!sweepScheduled) {
    sweepScheduled = true;
    window.setTimeout(() => {
      sweepScheduled = false;
      revealVisibleOnScroll();
    }, 900);
  }
}

/**
 * Computes raw normalized scrub progress [-1..1] or [0..1] for each active scrub entry.
 */
function updateScrubTargets() {
  const vh = window.innerHeight || 900;
  let anyActive = false;

  for (const [el, entry] of scrubEntries.entries()) {
    if (!el.isConnected) {
      scrubEntries.delete(el);
      continue;
    }

    const rect = el.getBoundingClientRect();
    if (entry.type === 'hero-media') {
      const span = Math.max(rect.height, vh * 0.6);
      const raw = span > 0 ? Math.min(1, Math.max(0, -rect.top / span)) : 0;
      entry.target = raw;
      anyActive = true;
    } else {
      const total = vh + rect.height;
      const raw = total > 0 ? (vh - rect.top) / total : 0.5;
      const clamped = Math.min(1, Math.max(0, raw));
      entry.target = (clamped - 0.5) * 2;
      anyActive = true;
    }
  }

  if (anyActive && scrubRafId === null) {
    scrubLastTime = performance.now();
    scrubRafId = window.requestAnimationFrame(tickScrubs);
  }
}

/**
 * Frame-rate-independent exponential-damping RAF loop for [data-ky-scrub] elements.
 * Idles automatically when settled to preserve battery/CPU.
 * @param {number} now
 */
function tickScrubs(now) {
  const dt = Math.min(0.05, Math.max(0.004, (now - scrubLastTime) / 1000));
  scrubLastTime = now;
  const factor = 1 - Math.exp(-dt * 9.5);
  let stillMoving = false;

  for (const [el, entry] of scrubEntries.entries()) {
    if (!el.isConnected) {
      scrubEntries.delete(el);
      continue;
    }

    const diff = entry.target - entry.current;
    if (Math.abs(diff) > 0.0006) {
      entry.current += diff * factor;
      stillMoving = true;
    } else {
      entry.current = entry.target;
    }

    if (entry.type === 'hero-media') {
      const y = entry.current * entry.range;
      const scale = 1 + entry.current * 0.04;
      el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    } else {
      const y = entry.current * entry.range;
      el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(1.06)`;
    }
    el.style.setProperty('--ky-scrub', entry.current.toFixed(4));
  }

  if (stillMoving) {
    scrubRafId = window.requestAnimationFrame(tickScrubs);
  } else {
    scrubRafId = null;
  }
}

/**
 * Registers [data-ky-scrub] targets for smooth RAF exponential-damping scroll parallax.
 * @param {ParentNode} root
 */
function initScrubs(root = document) {
  for (const el of root.querySelectorAll('[data-ky-scrub]')) {
    if (el instanceof HTMLElement) {
      el.style.removeProperty('transform');
    }
  }
}

/**
 * Clears magnetic drift attributes so controls remain anchored cleanly.
 * @param {ParentNode} root
 */
function initMagnetic(root = document) {
  for (const el of root.querySelectorAll('[data-ky-magnetic]')) {
    if (el instanceof HTMLElement) {
      el.style.removeProperty('translate');
    }
  }
}

function syncVideoButton(btn, isPaused) {
  if (!(btn instanceof HTMLButtonElement)) return;
  btn.setAttribute('aria-pressed', String(isPaused));
  btn.classList.toggle('is-paused', isPaused);
  const label = isPaused
    ? btn.dataset.playLabel || 'Play background video'
    : btn.dataset.pauseLabel || 'Pause background video';
  btn.setAttribute('aria-label', label);
}

function pauseActiveReel() {
  if (activeReelVideo instanceof HTMLVideoElement) {
    activeReelVideo.pause();
  }
  if (activeReelCard instanceof HTMLElement) {
    activeReelCard.classList.remove('is-playing');
  }
  activeReelVideo = null;
  activeReelCard = null;
}

/**
 * Ensures only a single below-fold reel plays across the entire page.
 * @param {HTMLVideoElement} video
 * @param {HTMLElement} card
 */
function playSingleReel(video, card) {
  if (REDUCED_MOTION.matches) return;
  if (!(video instanceof HTMLVideoElement) || !(card instanceof HTMLElement)) return;

  if (activeReelVideo && activeReelVideo !== video) {
    pauseActiveReel();
  }

  if (video.preload === 'none') {
    video.preload = 'auto';
  }

  activeReelVideo = video;
  activeReelCard = card;
  card.classList.add('is-playing');

  const playPromise = video.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      if (activeReelVideo === video) {
        card.classList.remove('is-playing');
      }
    });
  }
}

let heroResizeBound = false;

function playVisibleHeroVideo(video) {
  if (!(video instanceof HTMLVideoElement)) return;
  if (video.offsetParent === null || video.dataset.kyVideoPaused === 'true') {
    video.pause();
    return;
  }
  if (video.preload === 'none') {
    video.preload = 'auto';
  }
  const p = video.play();
  if (p && typeof p.catch === 'function') p.catch(() => {});
}

function syncHeroLayerVideos() {
  if (REDUCED_MOTION.matches) return;
  const vh = window.innerHeight || 900;
  const heroVideos = document.querySelectorAll(
    'video[data-ky-autovideo="hero"], [data-ky-video-container] video'
  );
  for (const video of heroVideos) {
    if (!(video instanceof HTMLVideoElement) || video.hasAttribute('data-ky-reel-video')) continue;
    const rect = video.getBoundingClientRect();
    const isInView = rect.bottom > 0 && rect.top < vh;
    if (video.offsetParent !== null && isInView) {
      playVisibleHeroVideo(video);
    } else {
      video.pause();
    }
  }
}

function observeHeroVideos(root = document) {
  const heroVideos = Array.from(
    new Set(
      root.querySelectorAll(
        'video[data-ky-autovideo="hero"], [data-ky-video-container] video'
      )
    )
  ).filter((el) => el instanceof HTMLVideoElement && !el.hasAttribute('data-ky-reel-video'));

  if (!heroVideos.length) return;

  if (REDUCED_MOTION.matches) {
    for (const video of heroVideos) {
      video.pause();
      video.removeAttribute('autoplay');
      const host = video.closest('[data-ky-video-container]');
      const toggle = host?.querySelector('[data-ky-video-toggle]');
      syncVideoButton(toggle, true);
    }
    return;
  }

  if (!heroResizeBound) {
    heroResizeBound = true;
    let resizeRaf = null;
    window.addEventListener(
      'resize',
      () => {
        if (resizeRaf !== null) return;
        resizeRaf = window.requestAnimationFrame(() => {
          resizeRaf = null;
          syncHeroLayerVideos();
        });
      },
      { passive: true }
    );
  }

  if (!('IntersectionObserver' in window)) {
    syncHeroLayerVideos();
    return;
  }

  if (!heroObserver) {
    heroObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target;
          if (!(video instanceof HTMLVideoElement)) continue;

          if (video.offsetParent === null || video.dataset.kyVideoPaused === 'true') {
            video.pause();
            continue;
          }

          if (entry.isIntersecting) {
            playVisibleHeroVideo(video);
          } else {
            video.pause();
          }
        }
      },
      { threshold: 0.15 }
    );
  }

  for (const video of heroVideos) {
    if (video.offsetParent === null) {
      video.pause();
    }
    heroObserver.observe(video);
  }
  syncHeroLayerVideos();
}

function syncTouchBestReel() {
  if (CAN_HOVER.matches || REDUCED_MOTION.matches) return;

  let bestCard = null;
  let bestRatio = 0;

  for (const [card, ratio] of touchStripRatios.entries()) {
    if (!card.isConnected) {
      touchStripRatios.delete(card);
      continue;
    }
    if (ratio >= 0.65 && ratio > bestRatio) {
      bestRatio = ratio;
      bestCard = card;
    }
  }

  if (bestCard) {
    const video = bestCard.querySelector('video[data-ky-reel-video]');
    if (video instanceof HTMLVideoElement) {
      playSingleReel(video, bestCard);
      return;
    }
  }

  pauseActiveReel();
}

function observeReels(root = document) {
  const cards = Array.from(root.querySelectorAll('[data-ky-reel-card]')).filter(
    (el) => el instanceof HTMLElement
  );
  if (!cards.length) return;

  if (REDUCED_MOTION.matches) {
    for (const card of cards) {
      const video = card.querySelector('video[data-ky-reel-video]');
      if (video instanceof HTMLVideoElement) {
        video.pause();
        video.removeAttribute('autoplay');
      }
      card.classList.remove('is-playing');
    }
    return;
  }

  if (CAN_HOVER.matches) {
    for (const card of cards) {
      if (card.dataset.kyReelBound === 'true') continue;
      card.dataset.kyReelBound = 'true';

      const activate = () => {
        const video = card.querySelector('video[data-ky-reel-video]');
        if (video instanceof HTMLVideoElement) {
          playSingleReel(video, card);
        }
      };

      const deactivate = (event) => {
        if (
          event instanceof FocusEvent &&
          event.relatedTarget instanceof Node &&
          card.contains(event.relatedTarget)
        ) {
          return;
        }
        if (activeReelCard === card) {
          pauseActiveReel();
        }
      };

      card.addEventListener('pointerenter', activate);
      card.addEventListener('focusin', activate);
      card.addEventListener('pointerleave', deactivate);
      card.addEventListener('focusout', deactivate);
    }
    return;
  }

  if (!('IntersectionObserver' in window)) return;

  if (!touchReelObserver) {
    touchReelObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target instanceof HTMLElement) {
            touchStripRatios.set(
              entry.target,
              entry.isIntersecting ? entry.intersectionRatio : 0
            );
          }
        }
        syncTouchBestReel();
      },
      { threshold: [0, 0.35, 0.65, 0.9] }
    );
  }

  for (const card of cards) {
    const stripParent = card.closest('[data-ky-reel-group="strip"]');
    if (stripParent && card.dataset.kyReelTouchObserved !== 'true') {
      card.dataset.kyReelTouchObserved = 'true';
      touchReelObserver.observe(card);
    }
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pauseActiveReel();
  }
});

document.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const btn = target.closest('[data-ky-video-toggle]');
  if (!(btn instanceof HTMLButtonElement)) return;

  const container = btn.closest('[data-ky-video-container]');
  if (!container) return;

  const videos = Array.from(container.querySelectorAll('video')).filter(
    (v) => v instanceof HTMLVideoElement && v.offsetParent !== null
  );
  if (!videos.length) return;

  const willPause = videos.some((v) => !v.paused);
  for (const video of videos) {
    video.dataset.kyVideoPaused = willPause ? 'true' : 'false';
    if (willPause) {
      video.pause();
    } else {
      playVisibleHeroVideo(video);
    }
  }
  syncVideoButton(btn, willPause);
});

class KySwatchFilter extends HTMLElement {
  #abortController = new AbortController();

  connectedCallback() {
    this.#abortController.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    const input = this.querySelector('[data-ky-swatch-search]');
    if (input instanceof HTMLInputElement) {
      input.addEventListener('input', () => this.#filter(input.value), { signal });
    }
  }

  disconnectedCallback() {
    this.#abortController.abort();
  }

  /**
   * @param {string} rawQuery
   */
  #filter(rawQuery) {
    const query = rawQuery.trim().toLowerCase();
    const list = this.querySelector('[data-ky-swatch-list]');
    if (!list) return;

    const items = Array.from(list.querySelectorAll('label.variant-option__button-label'));
    let visible = 0;

    for (const label of items) {
      const radio = label.querySelector('input[type="radio"]');
      const haystack = [
        label.textContent || '',
        radio instanceof HTMLInputElement ? radio.value : '',
        radio instanceof HTMLInputElement ? radio.getAttribute('aria-label') || '' : '',
      ]
        .join(' ')
        .toLowerCase();

      const match = !query || haystack.includes(query);
      label.hidden = !match;
      if (match) visible += 1;
    }

    const counter = this.querySelector('[data-ky-swatch-count]');
    if (counter instanceof HTMLElement) {
      counter.textContent = `${visible}/${items.length}`;
    }

    const empty = this.querySelector('[data-ky-swatch-empty]');
    if (empty instanceof HTMLElement) {
      empty.hidden = visible > 0;
    }
  }
}

if (!customElements.get('ky-swatch-filter')) {
  customElements.define('ky-swatch-filter', KySwatchFilter);
}

class KyDyeLotToggle extends HTMLElement {
  #abortController = new AbortController();
  #busy = false;

  connectedCallback() {
    this.#abortController.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    const checkbox = this.querySelector('input[type="checkbox"]');
    if (checkbox instanceof HTMLInputElement) {
      checkbox.addEventListener('change', () => this.#syncNote(checkbox), { signal });
    }
  }

  disconnectedCallback() {
    this.#abortController.abort();
  }

  /**
   * @param {HTMLInputElement} checkbox
   */
  async #syncNote(checkbox) {
    if (this.#busy) return;
    this.#busy = true;
    const tag = this.dataset.dyeTag || DEFAULT_DYE_TAG;
    const statusEl = this.querySelector('[data-ky-dye-status]');
    const msgSaving = this.dataset.msgSaving || 'Salvataggio nota…';
    const msgSaved = this.dataset.msgSaved || 'Richiesta salvata nelle note d\'ordine.';
    const msgRemoved = this.dataset.msgRemoved || 'Richiesta rimossa dalle note d\'ordine.';
    const msgError = this.dataset.msgError || 'Impossibile salvare, riprova.';

    if (statusEl instanceof HTMLElement) {
      statusEl.textContent = msgSaving;
      statusEl.hidden = false;
    }

    try {
      const noteTextarea = document.getElementById('cart-note');
      let currentNote = '';

      if (noteTextarea instanceof HTMLTextAreaElement) {
        currentNote = noteTextarea.value || '';
      } else {
        const cartRes = await fetch('/cart.js', { headers: { Accept: 'application/json' } });
        if (cartRes.ok) {
          const cartData = await cartRes.json();
          currentNote = cartData.note || '';
        }
      }

      const cleaned = currentNote
        .replace(tag, '')
        .replace(/\n{2,}/g, '\n')
        .trim();

      const nextNote = checkbox.checked
        ? cleaned
          ? `${cleaned}\n${tag}`
          : tag
        : cleaned;

      if (noteTextarea instanceof HTMLTextAreaElement) {
        noteTextarea.value = nextNote;
      }

      const updateUrl = window.Theme?.routes?.cart_update_url || '/cart/update.js';
      const endpoint = updateUrl.endsWith('.js') ? updateUrl : `${updateUrl}.js`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ note: nextNote }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      if (statusEl instanceof HTMLElement) {
        statusEl.textContent = checkbox.checked ? msgSaved : msgRemoved;
        statusEl.hidden = false;
      }
    } catch (err) {
      console.warn('[ky-dye-lot-toggle] Could not update note:', err);
      checkbox.checked = !checkbox.checked;
      if (statusEl instanceof HTMLElement) {
        statusEl.textContent = msgError;
        statusEl.hidden = false;
      }
    } finally {
      this.#busy = false;
    }
  }
}

if (!customElements.get('ky-dye-lot-toggle')) {
  customElements.define('ky-dye-lot-toggle', KyDyeLotToggle);
}

const KY_COLLECTION_CTX_KEY = 'ky_pdp_collection_ctx';

/**
 * Normalizes a pathname by trimming trailing slashes (except root).
 * @param {string} pathname
 * @returns {string}
 */
function normalizePath(pathname) {
  if (!pathname) return '';
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

/**
 * Records the real collection context when browsing a collection page,
 * and marks product card clicks so referrer-stripped navigations still resolve cleanly.
 */
function initCollectionContextTracking() {
  const mainEl = document.getElementById('MainContent');
  if (!mainEl) return;

  const colUrl = mainEl.dataset.kyCollectionUrl || '';
  const colTitle = mainEl.dataset.kyCollectionTitle || '';
  const colHandle = mainEl.dataset.kyCollectionHandle || '';

  if (colUrl && colTitle) {
    const lang = (document.documentElement.lang || '').toLowerCase();
    const record = {
      title: colTitle,
      url: colUrl,
      fullUrl: window.location.pathname + window.location.search,
      handle: colHandle,
      lang,
      ts: Date.now(),
      lastProductPath: '',
      navTs: 0,
    };

    try {
      window.sessionStorage.setItem(KY_COLLECTION_CTX_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage errors in restricted browsing modes
    }

    document.addEventListener(
      'click',
      (event) => {
        if (!(event.target instanceof Element)) return;
        const link = event.target.closest('a[href]');
        if (!(link instanceof HTMLAnchorElement)) return;
        let parsed;
        try {
          parsed = new URL(link.href, window.location.origin);
        } catch {
          return;
        }
        if (parsed.origin !== window.location.origin) return;
        if (!/\/products\/[^/]+/.test(parsed.pathname)) return;

        try {
          const updated = {
            ...record,
            fullUrl: window.location.pathname + window.location.search,
            lastProductPath: normalizePath(parsed.pathname),
            navTs: Date.now(),
          };
          window.sessionStorage.setItem(KY_COLLECTION_CTX_KEY, JSON.stringify(updated));
        } catch {
          // Ignore storage errors
        }
      },
      { capture: true }
    );
  }
}

/**
 * Hydrates the mobile back-to-collection link on product pages when the product
 * was opened from a collection via a canonical /products/... link.
 * @param {ParentNode} root
 */
function syncBackToCollectionLink(root = document) {
  const link = root.querySelector('[data-ky-back-collection]');
  if (!(link instanceof HTMLAnchorElement)) return;

  const labelEl = link.querySelector('[data-ky-back-collection-label]');
  const template = link.dataset.kyCollectionTemplate || '';
  const hasLiquidCollection = link.dataset.kyHasLiquidCollection === 'true';

  if (hasLiquidCollection) {
    // Keep Shopify's native collection link, preserving query filters if referrer matches the exact collection path
    try {
      if (document.referrer) {
        const refUrl = new URL(document.referrer);
        const linkUrl = new URL(link.href, window.location.origin);
        if (
          refUrl.origin === window.location.origin &&
          normalizePath(refUrl.pathname) === normalizePath(linkUrl.pathname) &&
          refUrl.search
        ) {
          link.href = refUrl.pathname + refUrl.search;
        }
      }
    } catch {
      // Keep original Liquid href
    }
    return;
  }

  let stored = null;
  try {
    const raw = window.sessionStorage.getItem(KY_COLLECTION_CTX_KEY);
    if (raw) stored = JSON.parse(raw);
  } catch {
    stored = null;
  }

  if (!stored || !stored.title || !stored.url || stored.handle === 'all') return;

  const docLang = (document.documentElement.lang || '').toLowerCase().slice(0, 2);
  const storedLang = String(stored.lang || '').toLowerCase().slice(0, 2);
  if (docLang && storedLang && docLang !== storedLang) return;

  const storedPath = normalizePath(stored.url);
  let isProvenFromCollection = false;
  let targetHref = stored.fullUrl || stored.url;

  if (document.referrer) {
    try {
      const refUrl = new URL(document.referrer);
      if (refUrl.origin === window.location.origin) {
        const refPath = normalizePath(refUrl.pathname);
        if (refPath === storedPath && !/\/collections\/all$/.test(refPath)) {
          isProvenFromCollection = true;
          targetHref = refUrl.pathname + refUrl.search;
        }
      }
    } catch {
      isProvenFromCollection = false;
    }
  } else if (
    stored.lastProductPath &&
    normalizePath(window.location.pathname) === stored.lastProductPath &&
    typeof stored.navTs === 'number' &&
    Date.now() - stored.navTs < 15000
  ) {
    isProvenFromCollection = true;
  }

  if (!isProvenFromCollection) return;

  link.href = targetHref;
  if (labelEl instanceof HTMLElement && template) {
    labelEl.textContent = template.replace('__COLLECTION__', stored.title);
  }
}

/**
 * Initializes or refreshes all motion systems inside the given container.
 * @param {ParentNode} root
 */
function initAllMotion(root = document) {
  initHeroTimeline(root);
  observeReveals(root);
  initScrubs(root);
  initMagnetic(root);
  observeHeroVideos(root);
  observeReels(root);
  syncBackToCollectionLink(root);
}

window.KyMotion = { refresh: initAllMotion };

if (document.readyState === 'loading') {
  document.addEventListener(
    'DOMContentLoaded',
    () => {
      initCollectionContextTracking();
      initAllMotion(document);
    },
    { once: true }
  );
} else {
  initCollectionContextTracking();
  initAllMotion(document);
}

document.addEventListener('shopify:section:load', (event) => {
  if (event.target instanceof Element) {
    initAllMotion(event.target);
  }
});

const mainContent = document.getElementById('MainContent');
if (mainContent && 'MutationObserver' in window) {
  let mutationRaf = null;
  const mo = new MutationObserver(() => {
    if (mutationRaf !== null) return;
    mutationRaf = window.requestAnimationFrame(() => {
      mutationRaf = null;
      initAllMotion(mainContent);
    });
  });
  mo.observe(mainContent, { childList: true, subtree: true });
}
