/**
 * Selfiko — Hero Carousel (<sf-hero-carousel>):
 * Full-width responsive campaign slider inspired by selfiko.com with
 * Knit your SELF editorial controls: continuous orange progress indicator,
 * autoplay with pause/play + reduced-motion compliance, touch/pointer swipe,
 * keyboard navigation, and Shopify Theme Editor block selection support.
 */

class SfHeroCarousel extends HTMLElement {
  /** @type {AbortController | null} */
  #abortController = null;
  /** @type {number | null} */
  #timerId = null;
  /** @type {number} */
  #activeIndex = 0;
  /** @type {number} */
  #slideCount = 0;
  /** @type {boolean} */
  #autoplayEnabled = false;
  /** @type {number} */
  #autoplayMs = 5000;
  /** @type {boolean} */
  #userPaused = false;
  /** @type {boolean} */
  #hoverPaused = false;
  /** @type {boolean} */
  #focusPaused = false;
  /** @type {boolean} */
  #editorPaused = false;
  /** @type {boolean} */
  #reducedMotion = false;
  /** @type {number | null} */
  #pointerStartX = null;
  /** @type {number | null} */
  #pointerStartY = null;
  /** @type {boolean} */
  #didSwipe = false;

  connectedCallback() {
    this.#abortController?.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    const track = this.querySelector('[data-sf-hero-track]');
    const slides = Array.from(this.querySelectorAll('[data-sf-hero-slide]')).filter(
      (el) => el instanceof HTMLElement
    );

    if (!(track instanceof HTMLElement) || slides.length === 0) return;

    this.#slideCount = slides.length;
    this.#activeIndex = 0;
    this.#autoplayEnabled = this.dataset.autoplay === 'true' && this.#slideCount > 1;
    const rawSpeed = Number(this.dataset.autoplaySpeed || 5000);
    this.#autoplayMs = Number.isFinite(rawSpeed) && rawSpeed >= 2000 ? rawSpeed : 5000;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.#reducedMotion = motionQuery.matches;

    const onMotionChange = (event) => {
      this.#reducedMotion = event.matches;
      this.#syncAutoplay();
      this.#syncPauseButton();
    };
    motionQuery.addEventListener('change', onMotionChange, { signal });

    const prevButtons = this.querySelectorAll('[data-sf-hero-prev]');
    const nextButtons = this.querySelectorAll('[data-sf-hero-next]');
    const dots = this.querySelectorAll('[data-sf-hero-dot]');
    const pauseBtn = this.querySelector('[data-sf-hero-pause]');

    for (const btn of prevButtons) {
      btn.addEventListener('click', () => this.goTo(this.#activeIndex - 1, true), { signal });
    }

    for (const btn of nextButtons) {
      btn.addEventListener('click', () => this.goTo(this.#activeIndex + 1, true), { signal });
    }

    for (const dot of dots) {
      if (!(dot instanceof HTMLButtonElement)) continue;
      dot.addEventListener(
        'click',
        () => {
          const idx = Number(dot.dataset.sfHeroDot);
          if (!Number.isNaN(idx)) this.goTo(idx, true);
        },
        { signal }
      );
    }

    if (pauseBtn instanceof HTMLButtonElement) {
      pauseBtn.addEventListener(
        'click',
        () => {
          this.#userPaused = !this.#userPaused;
          this.#syncAutoplay();
          this.#syncPauseButton();
        },
        { signal }
      );
    }

    this.addEventListener(
      'keydown',
      (event) => {
        if (this.#slideCount <= 1) return;
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          this.goTo(this.#activeIndex - 1, true);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          this.goTo(this.#activeIndex + 1, true);
        } else if (event.key === 'Home') {
          event.preventDefault();
          this.goTo(0, true);
        } else if (event.key === 'End') {
          event.preventDefault();
          this.goTo(this.#slideCount - 1, true);
        }
      },
      { signal }
    );

    this.addEventListener(
      'mouseenter',
      () => {
        this.#hoverPaused = true;
        this.#stopTimer();
      },
      { signal }
    );

    this.addEventListener(
      'mouseleave',
      () => {
        this.#hoverPaused = false;
        this.#syncAutoplay();
      },
      { signal }
    );

    this.addEventListener(
      'focusin',
      () => {
        this.#focusPaused = true;
        this.#stopTimer();
      },
      { signal }
    );

    this.addEventListener(
      'focusout',
      (event) => {
        const nextFocus = event.relatedTarget;
        if (nextFocus instanceof Node && this.contains(nextFocus)) return;
        this.#focusPaused = false;
        this.#syncAutoplay();
      },
      { signal }
    );

    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) {
          this.#stopTimer();
        } else {
          this.#syncAutoplay();
        }
      },
      { signal }
    );

    // Touch / pointer swipe with live finger-follow drag on mobile & desktop
    const viewport = this.querySelector('[data-sf-hero-viewport]');
    if (viewport instanceof HTMLElement && this.#slideCount > 1) {
      let activePointerId = null;
      let dragAxis = null; // 'x' | 'y' | null
      let lastDx = 0;

      const finishDrag = (commit) => {
        if (activePointerId === null) return;
        const dx = lastDx;
        const wasHorizontal = dragAxis === 'x';
        activePointerId = null;
        dragAxis = null;
        lastDx = 0;
        this.#pointerStartX = null;
        this.#pointerStartY = null;
        track.classList.remove('is-dragging');

        const dir = getComputedStyle(this).direction === 'rtl' ? 1 : -1;
        if (commit && wasHorizontal && Math.abs(dx) > 32) {
          this.#didSwipe = true;
          const step = dx * dir > 0 ? 1 : -1;
          this.goTo(this.#activeIndex + step, true);
        } else {
          this.goTo(this.#activeIndex, false);
        }
        this.#syncAutoplay();
      };

      viewport.addEventListener(
        'pointerdown',
        (event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return;
          if (event.target instanceof Element && event.target.closest('button')) return;
          activePointerId = event.pointerId;
          dragAxis = null;
          lastDx = 0;
          this.#pointerStartX = event.clientX;
          this.#pointerStartY = event.clientY;
          this.#didSwipe = false;
        },
        { passive: true, signal }
      );

      viewport.addEventListener(
        'pointermove',
        (event) => {
          if (activePointerId !== event.pointerId || this.#pointerStartX === null || this.#pointerStartY === null) {
            return;
          }
          const dx = event.clientX - this.#pointerStartX;
          const dy = event.clientY - this.#pointerStartY;

          if (dragAxis === null) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            dragAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
            if (dragAxis === 'x') {
              this.#stopTimer();
              track.classList.add('is-dragging');
            }
          }

          if (dragAxis !== 'x') return;
          lastDx = dx;
          const width = viewport.clientWidth || 1;
          const dir = getComputedStyle(this).direction === 'rtl' ? 1 : -1;
          const offsetPct = (dx / width) * 100;
          track.style.transform = `translate3d(calc(${dir * this.#activeIndex * 100}% + ${offsetPct}%), 0, 0)`;
        },
        { passive: true, signal }
      );

      window.addEventListener(
        'pointerup',
        (event) => {
          if (activePointerId !== event.pointerId) return;
          finishDrag(true);
        },
        { passive: true, signal }
      );

      window.addEventListener(
        'pointercancel',
        (event) => {
          if (activePointerId !== event.pointerId) return;
          finishDrag(false);
        },
        { passive: true, signal }
      );

      viewport.addEventListener(
        'click',
        (event) => {
          if (this.#didSwipe) {
            event.preventDefault();
            this.#didSwipe = false;
          }
        },
        { capture: true, signal }
      );
    }

    // Shopify Theme Editor: jump to and pause on selected slide block
    document.addEventListener(
      'shopify:block:select',
      (event) => {
        if (!(event.target instanceof Element) || !this.contains(event.target)) return;
        const slide = event.target.closest('[data-sf-hero-slide]');
        if (!(slide instanceof HTMLElement)) return;
        const idx = Number(slide.dataset.sfHeroSlide);
        if (!Number.isNaN(idx)) {
          this.#editorPaused = true;
          this.#stopTimer();
          this.goTo(idx, false);
        }
      },
      { signal }
    );

    document.addEventListener(
      'shopify:block:deselect',
      (event) => {
        if (!(event.target instanceof Element) || !this.contains(event.target)) return;
        this.#editorPaused = false;
        this.#syncAutoplay();
      },
      { signal }
    );

    this.goTo(0, false);
    this.#syncPauseButton();
    this.#syncAutoplay();
  }

  disconnectedCallback() {
    this.#stopTimer();
    this.#abortController?.abort();
    this.#abortController = null;
  }

  /**
   * Moves the carousel to the target index (wrapping around seamlessly).
   * @param {number} index
   * @param {boolean} announce
   */
  goTo(index, announce = false) {
    if (this.#slideCount <= 0) return;
    const normalized = ((index % this.#slideCount) + this.#slideCount) % this.#slideCount;
    this.#activeIndex = normalized;

    const track = this.querySelector('[data-sf-hero-track]');
    if (track instanceof HTMLElement) {
      const dir = getComputedStyle(this).direction === 'rtl' ? 1 : -1;
      track.style.transform = `translate3d(${dir * normalized * 100}%, 0, 0)`;
    }

    const slides = this.querySelectorAll('[data-sf-hero-slide]');
    for (const slide of slides) {
      if (!(slide instanceof HTMLElement)) continue;
      const isCurrent = Number(slide.dataset.sfHeroSlide) === normalized;
      slide.classList.toggle('is-active', isCurrent);
      slide.setAttribute('aria-hidden', String(!isCurrent));
      if ('inert' in slide) {
        slide.inert = !isCurrent;
      }
    }

    const dots = this.querySelectorAll('[data-sf-hero-dot]');
    for (const dot of dots) {
      if (!(dot instanceof HTMLButtonElement)) continue;
      const isCurrent = Number(dot.dataset.sfHeroDot) === normalized;
      dot.classList.toggle('is-active', isCurrent);
      dot.setAttribute('aria-current', isCurrent ? 'true' : 'false');
    }

    const progress = this.querySelector('[data-sf-hero-progress]');
    if (progress instanceof HTMLElement) {
      const ratio = (normalized + 1) / this.#slideCount;
      progress.style.transform = `scaleX(${ratio})`;
    }

    const counter = this.querySelector('[data-sf-hero-counter]');
    if (counter instanceof HTMLElement) {
      const currentNum = String(normalized + 1).padStart(2, '0');
      const totalNum = String(this.#slideCount).padStart(2, '0');
      counter.textContent = `${currentNum} / ${totalNum}`;
    }

    if (announce) {
      const status = this.querySelector('[data-sf-hero-status]');
      const template = this.dataset.announceTemplate || 'Slide {current} / {total}';
      if (status instanceof HTMLElement) {
        status.textContent = template
          .replace('{current}', String(normalized + 1))
          .replace('{total}', String(this.#slideCount));
      }
      this.#restartTimer();
    }
  }

  #stopTimer() {
    if (this.#timerId !== null) {
      window.clearInterval(this.#timerId);
      this.#timerId = null;
    }
  }

  #syncAutoplay() {
    this.#stopTimer();
    const shouldRun =
      this.#autoplayEnabled &&
      !this.#reducedMotion &&
      !this.#userPaused &&
      !this.#hoverPaused &&
      !this.#focusPaused &&
      !this.#editorPaused &&
      !document.hidden;

    if (!shouldRun) return;

    this.#timerId = window.setInterval(() => {
      this.goTo(this.#activeIndex + 1, false);
    }, this.#autoplayMs);
  }

  #restartTimer() {
    if (this.#timerId !== null) {
      this.#syncAutoplay();
    }
  }

  #syncPauseButton() {
    const pauseBtn = this.querySelector('[data-sf-hero-pause]');
    if (!(pauseBtn instanceof HTMLButtonElement)) return;

    const isPaused = this.#userPaused || this.#reducedMotion || !this.#autoplayEnabled;
    pauseBtn.setAttribute('aria-pressed', String(isPaused));
    const labelPause = this.dataset.labelPause || 'Pause slideshow';
    const labelPlay = this.dataset.labelPlay || 'Play slideshow';
    pauseBtn.setAttribute('aria-label', isPaused ? labelPlay : labelPause);
    pauseBtn.classList.toggle('is-paused', isPaused);
  }
}

if (!customElements.get('sf-hero-carousel')) {
  customElements.define('sf-hero-carousel', SfHeroCarousel);
}
