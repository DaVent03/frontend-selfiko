/**
 * Selfiko — Motion & Swatch Filter Engine:
 * 1. Hero Entrance Timeline ([data-sf-hero-anim])
 * 2. Batched Viewport Reveal ([data-sf-reveal])
 * 3. <sf-swatch-filter> for multi-color Velvet yarn variant filtering
 */

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
const REVEAL_SELECTOR = '[data-sf-reveal]:not(.is-visible)';
const HERO_ANIM_SELECTOR = '[data-sf-hero-anim]:not(.is-visible)';

let revealObserver = null;
let sweepScheduled = false;
let revealScrollBound = false;

/** @type {Set<HTMLElement>} */
const pendingRevealBatch = new Set();
/** @type {number | null} */
let batchTimerId = null;

/**
 * @param {Element} el
 */
function revealImmediately(el) {
  el.classList.add('is-visible');
}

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
    if (!el.style.getPropertyValue('--sf-delay')) {
      const delayMs = Math.min(index * 50, 240);
      el.style.setProperty('--sf-delay', `${delayMs}ms`);
    }
    revealImmediately(el);
    revealObserver?.unobserve(el);
  });
}

/**
 * @param {HTMLElement} el
 */
function queueRevealBatch(el) {
  pendingRevealBatch.add(el);
  if (batchTimerId !== null) return;
  batchTimerId = window.setTimeout(flushRevealBatch, 40);
}

/**
 * @param {ParentNode} root
 */
function initHeroTimeline(root = document) {
  const targets = Array.from(root.querySelectorAll(HERO_ANIM_SELECTOR)).filter(
    (el) => el instanceof HTMLElement
  );
  if (!targets.length) return;

  targets.sort(
    (a, b) => Number(a.dataset.sfHeroOrder || 0) - Number(b.dataset.sfHeroOrder || 0)
  );

  if (REDUCED_MOTION.matches) {
    for (const el of targets) revealImmediately(el);
    return;
  }

  targets.forEach((el, idx) => {
    if (!el.style.getPropertyValue('--sf-delay')) {
      const order = Number(el.dataset.sfHeroOrder ?? idx);
      el.style.setProperty('--sf-delay', `${Math.min(order * 50, 200)}ms`);
    }
  });

  window.requestAnimationFrame(() => {
    for (const el of targets) {
      revealImmediately(el);
    }
  });
}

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
 * @param {ParentNode} root
 */
function observeReveals(root = document) {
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
      if (!el.style.getPropertyValue('--sf-delay')) {
        el.style.setProperty('--sf-delay', `${Math.min(aboveFoldIdx * 45, 225)}ms`);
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

class SfSwatchFilter extends HTMLElement {
  #abortController = new AbortController();

  connectedCallback() {
    this.#abortController.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    const input = this.querySelector('[data-sf-swatch-search]');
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
    const list = this.querySelector('[data-sf-swatch-list]');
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

    const counter = this.querySelector('[data-sf-swatch-count]');
    if (counter instanceof HTMLElement) {
      counter.textContent = `${visible}/${items.length}`;
    }

    const empty = this.querySelector('[data-sf-swatch-empty]');
    if (empty instanceof HTMLElement) {
      empty.hidden = visible > 0;
    }
  }
}

if (!customElements.get('sf-swatch-filter')) {
  customElements.define('sf-swatch-filter', SfSwatchFilter);
}

/**
 * @param {ParentNode} root
 */
function initAllMotion(root = document) {
  initHeroTimeline(root);
  observeReveals(root);
}

window.SfMotion = { refresh: initAllMotion };

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => initAllMotion());
} else {
  initAllMotion();
}
