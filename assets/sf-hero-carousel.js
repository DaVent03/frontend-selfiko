/**
 * Selfiko Italia — Editorial Hero Carousel (<sf-hero-carousel>)
 * Accessible multi-slide hero with minimal PDP-style arrows, time-synchronized
 * progress bar indicators, pause-aware autoplay (hover/focus/tab visibility),
 * reduced-motion handling, and touch swipe.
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
  #durationMs = 6000;
  #remainingMs = 6000;
  #startedAt = 0;
  #isPaused = false;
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

    const seconds = Math.max(3, Number(this.dataset.interval || 6));
    this.#durationMs = seconds * 1000;
    this.#remainingMs = this.#durationMs;
    this.style.setProperty('--sf-hero-duration', `${this.#durationMs}ms`);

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

    this.addEventListener('mouseenter', () => this.#pauseAutoplay(), { signal });
    this.addEventListener('mouseleave', () => this.#resumeAutoplay(), { signal });
    this.addEventListener('focusin', () => this.#pauseAutoplay(), { signal });
    this.addEventListener('focusout', () => this.#resumeAutoplay(), { signal });

    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) {
          this.#pauseAutoplay();
        } else {
          this.#resumeAutoplay();
        }
      },
      { signal }
    );

    this.#isPaused = false;
    this.classList.remove('is-paused');
    this.#render();
    this.#restartCycle();
  }

  disconnectedCallback() {
    this.#clearTimer();
    this.#abortController.abort();
  }

  /**
   * Transitions to the specified slide index.
   * @param {number} nextIndex
   * @param {boolean} [userTriggered=false]
   */
  goTo(nextIndex, userTriggered = false) {
    const total = this.#slides.length;
    if (total <= 1) return;
    this.#index = ((nextIndex % total) + total) % total;
    this.#render();
    if (userTriggered) {
      this.#restartCycle();
    } else {
      this.#restartCycle();
    }
  }

  #canAutoplay() {
    if (this.#slides.length <= 1) return false;
    if (this.dataset.autoplay !== 'true') return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return true;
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

  #restartProgressAnimation() {
    for (let i = 0; i < this.#dots.length; i += 1) {
      this.#dots[i].classList.remove('is-progressing');
    }

    if (!this.#canAutoplay()) return;

    const activeDot = this.#dots[this.#index];
    if (!activeDot) return;

    // Force reflow so the CSS progress keyframe starts cleanly from 0%
    void activeDot.offsetWidth;
    activeDot.classList.add('is-progressing');
  }

  #restartCycle() {
    this.#clearTimer();
    this.#remainingMs = this.#durationMs;
    this.#restartProgressAnimation();

    if (!this.#canAutoplay() || this.#isPaused || document.hidden) return;
    this.#scheduleNext();
  }

  #scheduleNext() {
    this.#clearTimer();
    if (!this.#canAutoplay() || this.#isPaused || document.hidden) return;

    this.#startedAt = performance.now();
    this.#timer = window.setTimeout(() => {
      this.#timer = null;
      this.goTo(this.#index + 1, false);
    }, this.#remainingMs);
  }

  #pauseAutoplay() {
    if (!this.#canAutoplay() || this.#isPaused) return;
    this.#isPaused = true;
    this.classList.add('is-paused');

    if (this.#timer !== null) {
      const elapsed = performance.now() - this.#startedAt;
      this.#remainingMs = Math.max(80, this.#remainingMs - elapsed);
      this.#clearTimer();
    }
  }

  #resumeAutoplay() {
    if (!this.#canAutoplay() || !this.#isPaused) return;
    if (document.hidden) return;
    if (this.matches(':hover') || this.contains(document.activeElement)) return;

    this.#isPaused = false;
    this.classList.remove('is-paused');
    this.#scheduleNext();
  }

  #clearTimer() {
    if (this.#timer !== null) {
      window.clearTimeout(this.#timer);
      this.#timer = null;
    }
  }
}

if (!customElements.get('sf-hero-carousel')) {
  customElements.define('sf-hero-carousel', SfHeroCarousel);
}
