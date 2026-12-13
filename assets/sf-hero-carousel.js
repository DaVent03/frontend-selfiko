/**
 * Selfiko Italia — Editorial Hero Carousel (<sf-hero-carousel>)
 * Accessible multi-slide hero with circular arrows, dash indicators,
 * optional autoplay (paused on hover/focus/reduced-motion), and touch swipe.
 */

class SfHeroCarousel extends HTMLElement {
  #abortController = new AbortController();
  /** @type {HTMLElement[]} */
  #slides = [];
  /** @type {HTMLButtonElement[]} */
  #dots = [];
  /** @type {HTMLButtonElement | null} */
  #prevBtn = null;
  /** @type {HTMLButtonElement | null} */
  #nextBtn = null;
  #index = 0;
  /** @type {number | null} */
  #timer = null;
  #touchStartX = 0;
  #touchStartY = 0;

  connectedCallback() {
    this.#abortController.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    this.#slides = Array.from(this.querySelectorAll('[data-sf-hero-slide]'));
    this.#dots = Array.from(this.querySelectorAll('[data-sf-hero-dot]'));
    this.#prevBtn = this.querySelector('[data-sf-hero-prev]');
    this.#nextBtn = this.querySelector('[data-sf-hero-next]');

    if (this.#slides.length === 0) return;

    this.#index = Math.max(
      0,
      this.#slides.findIndex((slide) => slide.classList.contains('is-active'))
    );

    if (this.#prevBtn) {
      this.#prevBtn.addEventListener('click', () => this.goTo(this.#index - 1, true), { signal });
    }
    if (this.#nextBtn) {
      this.#nextBtn.addEventListener('click', () => this.goTo(this.#index + 1, true), { signal });
    }

    for (let i = 0; i < this.#dots.length; i += 1) {
      this.#dots[i].addEventListener('click', () => this.goTo(i, true), { signal });
    }

    this.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          this.goTo(this.#index - 1, true);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          this.goTo(this.#index + 1, true);
        }
      },
      { signal }
    );

    this.addEventListener(
      'touchstart',
      (event) => {
        if (!event.touches || event.touches.length !== 1) return;
        this.#touchStartX = event.touches[0].clientX;
        this.#touchStartY = event.touches[0].clientY;
      },
      { passive: true, signal }
    );

    this.addEventListener(
      'touchend',
      (event) => {
        if (!event.changedTouches || event.changedTouches.length !== 1) return;
        const dx = event.changedTouches[0].clientX - this.#touchStartX;
        const dy = event.changedTouches[0].clientY - this.#touchStartY;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          this.goTo(dx < 0 ? this.#index + 1 : this.#index - 1, true);
        }
      },
      { passive: true, signal }
    );

    this.addEventListener('mouseenter', () => this.#stopAutoplay(), { signal });
    this.addEventListener('mouseleave', () => this.#startAutoplay(), { signal });
    this.addEventListener('focusin', () => this.#stopAutoplay(), { signal });
    this.addEventListener('focusout', () => this.#startAutoplay(), { signal });

    this.#render();
    this.#startAutoplay();
  }

  disconnectedCallback() {
    this.#stopAutoplay();
    this.#abortController.abort();
  }

  /**
   * Transitions to the specified slide index.
   * @param {number} nextIndex
   * @param {boolean} [resetTimer=false]
   */
  goTo(nextIndex, resetTimer = false) {
    const total = this.#slides.length;
    if (total <= 1) return;
    this.#index = ((nextIndex % total) + total) % total;
    this.#render();
    if (resetTimer) {
      this.#stopAutoplay();
      this.#startAutoplay();
    }
  }

  #render() {
    for (let i = 0; i < this.#slides.length; i += 1) {
      const active = i === this.#index;
      const slide = this.#slides[i];
      slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-hidden', String(!active));
      slide.toggleAttribute('inert', !active);
    }

    for (let i = 0; i < this.#dots.length; i += 1) {
      const active = i === this.#index;
      const dot = this.#dots[i];
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-selected', String(active));
    }
  }

  #startAutoplay() {
    this.#stopAutoplay();
    if (this.#slides.length <= 1) return;
    if (this.dataset.autoplay !== 'true') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const seconds = Math.max(3, Number(this.dataset.interval || 6));
    this.#timer = window.setInterval(() => {
      this.goTo(this.#index + 1, false);
    }, seconds * 1000);
  }

  #stopAutoplay() {
    if (this.#timer !== null) {
      window.clearInterval(this.#timer);
      this.#timer = null;
    }
  }
}

if (!customElements.get('sf-hero-carousel')) {
  customElements.define('sf-hero-carousel', SfHeroCarousel);
}
