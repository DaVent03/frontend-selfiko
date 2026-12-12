/**
 * Knit your SELF — Editorial Tactile Pop Carousel & Manifesto Interactions:
 * 1. <ky-gv-carousel>: horizontal 4-col product track with arrow controls,
 *    progress bar, live variant swatch syncing into Quick Add, and Pick-and-Mix stepper.
 * 2. <ky-gv-manifesto>: scroll-scrubbed character-by-character opacity reveal.
 */

class KyGvCarousel extends HTMLElement {
  #abortController = new AbortController();
  #track = null;
  #progress = null;
  #prevBtn = null;
  #nextBtn = null;

  connectedCallback() {
    this.#abortController.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    this.#track = this.querySelector('[data-ky-gv-track]');
    this.#progress = this.querySelector('[data-ky-gv-progress]');
    this.#prevBtn = this.querySelector('[data-ky-gv-prev]');
    this.#nextBtn = this.querySelector('[data-ky-gv-next]');

    if (!this.#track) return;

    this.#track.addEventListener('scroll', () => this.#sync(), { passive: true, signal });
    window.addEventListener('resize', () => this.#sync(), { passive: true, signal });

    if (this.#prevBtn) {
      this.#prevBtn.addEventListener('click', () => this.#scrollByStep(-1), { signal });
    }
    if (this.#nextBtn) {
      this.#nextBtn.addEventListener('click', () => this.#scrollByStep(1), { signal });
    }

    this.addEventListener(
      'click',
      (event) => {
        this.#handleSwatchClick(event);
        this.#handleStepperClick(event);
      },
      { signal }
    );

    this.#sync();
  }

  /**
   * Handles tactile circular swatch clicks to preview variant imagery and sync variant IDs to Quick Add.
   * @param {MouseEvent} event
   */
  #handleSwatchClick(event) {
    if (!(event.target instanceof Element)) return;
    const target = event.target.closest('[data-ky-gv-swatch]');
    if (!(target instanceof HTMLButtonElement) || !this.contains(target)) return;

    const card = target.closest('[data-ky-gv-card]');
    if (!card) return;

    const group = target.parentElement;
    if (group) {
      for (const btn of group.querySelectorAll('[data-ky-gv-swatch]')) {
        btn.setAttribute('aria-pressed', String(btn === target));
        btn.classList.toggle('is-active', btn === target);
      }
    }

    const variantImage = target.dataset.variantImage;
    const primaryImg = card.querySelector('[data-ky-gv-primary]');
    if (variantImage && primaryImg instanceof HTMLImageElement) {
      primaryImg.src = variantImage;
      primaryImg.removeAttribute('srcset');
      if (
        typeof primaryImg.animate === 'function' &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        primaryImg.animate(
          [
            { opacity: 0.72, transform: 'scale(0.97)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          {
            duration: 240,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'none',
          }
        );
      }
    }

    const variantId = target.dataset.variantId;
    const variantAvailable = target.dataset.variantAvailable;
    const form = card.querySelector('form[data-type="add-to-cart-form"]');
    if (form instanceof HTMLFormElement && variantId) {
      const idInput = form.querySelector('input[name="id"]');
      if (idInput instanceof HTMLInputElement) {
        idInput.value = variantId;
        idInput.disabled = variantAvailable === 'false';
      }
    }

    const quickAdd = card.querySelector('quick-add-component');
    if (quickAdd instanceof HTMLElement && quickAdd.dataset.rendersBothButtons === 'true') {
      quickAdd.dataset.quickAddButton = variantAvailable === 'false' ? 'choose' : 'add';
    }
  }

  /**
   * Handles inline Pick-and-Mix - 1 + quantity stepper controls synced with Quick Add forms.
   * @param {MouseEvent} event
   */
  #handleStepperClick(event) {
    if (!(event.target instanceof Element)) return;
    const decBtn = event.target.closest('[data-ky-qty-dec]');
    const incBtn = event.target.closest('[data-ky-qty-inc]');
    const trigger = decBtn || incBtn;
    if (!(trigger instanceof HTMLButtonElement) || !this.contains(trigger)) return;

    const card = trigger.closest('[data-ky-gv-card]');
    const stepper = trigger.closest('.ky-gv-card__stepper');
    if (!card || !stepper) return;

    const valEl = stepper.querySelector('[data-ky-qty-val]');
    if (!(valEl instanceof HTMLElement)) return;

    const current = Number.parseInt(valEl.textContent || '1', 10) || 1;
    const next = incBtn ? Math.min(99, current + 1) : Math.max(1, current - 1);
    valEl.textContent = String(next);

    const form = card.querySelector('form[data-type="add-to-cart-form"]');
    if (form instanceof HTMLFormElement) {
      let qtyInput = form.querySelector('input[name="quantity"]');
      if (!(qtyInput instanceof HTMLInputElement)) {
        qtyInput = document.createElement('input');
        qtyInput.type = 'hidden';
        qtyInput.name = 'quantity';
        form.appendChild(qtyInput);
      }
      qtyInput.value = String(next);
    }
  }

  disconnectedCallback() {
    this.#abortController.abort();
  }

  /**
   * Scrolls the track left or right by approximately one card width.
   * @param {number} direction - -1 for previous, 1 for next
   */
  #scrollByStep(direction) {
    if (!this.#track) return;
    const firstCard = this.#track.querySelector('[data-ky-gv-card]');
    const step = firstCard ? firstCard.getBoundingClientRect().width + 16 : this.#track.clientWidth * 0.75;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    this.#track.scrollBy({ left: step * direction, behavior });
  }

  /**
   * Updates arrow button states and the progress bar fraction.
   */
  #sync() {
    if (!this.#track) return;
    const maxScroll = Math.max(0, this.#track.scrollWidth - this.#track.clientWidth);
    const current = Math.max(0, this.#track.scrollLeft);
    const ratio = maxScroll > 4 ? Math.min(1, Math.max(0.18, (current / maxScroll) * 0.82 + 0.18)) : 1;

    if (this.#progress) {
      this.#progress.style.setProperty('--ky-progress', ratio.toFixed(4));
      this.#progress.hidden = maxScroll <= 4;
    }

    if (this.#prevBtn) {
      const atStart = current <= 4;
      this.#prevBtn.disabled = atStart;
      this.#prevBtn.setAttribute('aria-disabled', String(atStart));
    }

    if (this.#nextBtn) {
      const atEnd = maxScroll <= 4 || current >= maxScroll - 4;
      this.#nextBtn.disabled = atEnd;
      this.#nextBtn.setAttribute('aria-disabled', String(atEnd));
    }
  }
}

if (!customElements.get('ky-gv-carousel')) {
  customElements.define('ky-gv-carousel', KyGvCarousel);
}

class KyGvManifesto extends HTMLElement {
  #abortController = new AbortController();
  /** @type {IntersectionObserver | null} */
  #intersectionObserver = null;
  #chars = [];
  #cta = null;
  #rafId = null;
  #targetProgress = 0;
  #currentProgress = 0;
  #lastTime = 0;
  #reducedMotion = false;

  connectedCallback() {
    this.#abortController.abort();
    this.#abortController = new AbortController();
    this.#intersectionObserver?.disconnect();
    this.#intersectionObserver = null;

    const headline = this.querySelector('[data-ky-gv-manifesto-text]');
    this.#cta = this.querySelector('[data-ky-gv-manifesto-cta]');
    if (!headline) return;

    this.#buildSpans(headline);
    this.#reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (this.#reducedMotion) {
      this.#revealAll();
      return;
    }

    const { signal } = this.#abortController;
    const onScroll = () => this.#updateTarget();

    window.addEventListener('scroll', onScroll, { passive: true, signal });
    document.addEventListener('scroll', onScroll, { passive: true, capture: true, signal });
    window.addEventListener('resize', onScroll, { passive: true, signal });

    if ('IntersectionObserver' in window) {
      this.#intersectionObserver = new IntersectionObserver(
        () => this.#updateTarget(),
        { threshold: [0, 0.15, 0.3, 0.5, 0.7, 0.85, 1] }
      );
      this.#intersectionObserver.observe(this);
    }

    this.#targetProgress = this.#computeProgress();
    this.#currentProgress = this.#targetProgress;
    this.#renderProgress(this.#currentProgress);
  }

  disconnectedCallback() {
    this.#abortController.abort();
    this.#intersectionObserver?.disconnect();
    this.#intersectionObserver = null;
    if (this.#rafId !== null) {
      window.cancelAnimationFrame(this.#rafId);
      this.#rafId = null;
    }
  }

  /**
   * Splits headline lines into word wrappers and per-character spans without breaking mid-word.
   * @param {HTMLElement} headline
   */
  #buildSpans(headline) {
    const rawLines = (headline.dataset.lines || headline.textContent || '').split('|');
    headline.textContent = '';
    this.#chars = [];

    for (let i = 0; i < rawLines.length; i += 1) {
      const lineText = rawLines[i].trim();
      if (!lineText) continue;

      const words = lineText.split(/\s+/);
      for (let w = 0; w < words.length; w += 1) {
        const wordWrap = document.createElement('span');
        wordWrap.className = 'ky-gv-word';

        for (const ch of Array.from(words[w])) {
          const charSpan = document.createElement('span');
          charSpan.className = 'ky-gv-char';
          charSpan.textContent = ch;
          wordWrap.appendChild(charSpan);
          this.#chars.push(charSpan);
        }

        headline.appendChild(wordWrap);
        if (w < words.length - 1) {
          headline.appendChild(document.createTextNode(' '));
        }
      }

      if (i < rawLines.length - 1) {
        headline.appendChild(document.createElement('br'));
      }
    }
  }

  #revealAll() {
    for (const ch of this.#chars) {
      ch.style.opacity = '1';
      ch.style.transform = '';
    }
    if (this.#cta) {
      this.#cta.style.opacity = '1';
      this.#cta.style.transform = '';
    }
  }

  /**
   * Computes raw scroll progress in [0..1] for the sticky manifesto container.
   * @returns {number}
   */
  #computeProgress() {
    const rect = this.getBoundingClientRect();
    const vh = window.innerHeight || 900;
    const denom = Math.max(rect.height * 0.65, vh * 0.45);
    const rawProgress = denom > 0 ? (vh * 0.9 - rect.top) / denom : 1;
    return Math.min(1, Math.max(0, rawProgress));
  }

  #updateTarget() {
    this.#targetProgress = this.#computeProgress();
    if (this.#rafId !== null) return;
    this.#lastTime = performance.now();
    this.#rafId = window.requestAnimationFrame((now) => this.#tick(now));
  }

  /**
   * Smooth exponential-damping RAF loop mimicking GSAP scrub: 0.55.
   * Stops automatically once settled.
   * @param {number} now
   */
  #tick(now) {
    this.#targetProgress = this.#computeProgress();
    const dt = Math.min(0.05, Math.max(0.004, (now - this.#lastTime) / 1000));
    this.#lastTime = now;
    const factor = 1 - Math.exp(-dt * 12);
    const diff = this.#targetProgress - this.#currentProgress;

    if (Math.abs(diff) > 0.0005) {
      this.#currentProgress += diff * factor;
      this.#renderProgress(this.#currentProgress);
      this.#rafId = window.requestAnimationFrame((nextNow) => this.#tick(nextNow));
    } else {
      this.#currentProgress = this.#targetProgress;
      this.#renderProgress(this.#currentProgress);
      this.#rafId = null;
    }
  }

  /**
   * Applies interpolated opacity and subtle vertical glide per character.
   * @param {number} progress
   */
  #renderProgress(progress) {
    const count = this.#chars.length;
    if (count === 0) return;

    const litExact = progress * count;
    for (let i = 0; i < count; i += 1) {
      const delta = Math.min(1, Math.max(0, litExact - i));
      const opacity = 0.28 + delta * 0.72;
      const yOffset = (1 - delta) * 5;
      const charEl = this.#chars[i];
      charEl.style.opacity = opacity.toFixed(3);
      charEl.style.transform = yOffset > 0.05 ? `translate3d(0, ${yOffset.toFixed(2)}px, 0)` : '';
    }

    if (this.#cta) {
      const ctaProgress = Math.min(1, Math.max(0, (progress - 0.7) / 0.3));
      this.#cta.style.opacity = (0.28 + ctaProgress * 0.72).toFixed(3);
      const ctaY = (1 - ctaProgress) * 8;
      this.#cta.style.transform = ctaY > 0.05 ? `translate3d(0, ${ctaY.toFixed(2)}px, 0)` : '';
    }
  }
}

if (!customElements.get('ky-gv-manifesto')) {
  customElements.define('ky-gv-manifesto', KyGvManifesto);
}
