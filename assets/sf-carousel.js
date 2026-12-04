/**
 * Selfiko — Product Carousel (<sf-product-carousel>):
 * Handles prev/next scrolling, keyboard navigation, and active swatch preview sync.
 */

class SfProductCarousel extends HTMLElement {
  /** @type {AbortController | null} */
  #abortController = null;

  connectedCallback() {
    this.#abortController?.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    const track = this.querySelector('[data-sf-carousel-track]');
    const prevBtn = this.querySelector('[data-sf-carousel-prev]');
    const nextBtn = this.querySelector('[data-sf-carousel-next]');
    const progressEl = this.querySelector('[data-sf-carousel-progress]');

    if (!(track instanceof HTMLElement)) return;

    const scrollByStep = (dir) => {
      const card = track.querySelector('[data-sf-carousel-card]');
      const step = card instanceof HTMLElement ? card.getBoundingClientRect().width + 16 : 300;
      track.scrollBy({ left: dir * step * 2, behavior: 'smooth' });
    };

    const syncButtons = () => {
      if (prevBtn instanceof HTMLButtonElement) {
        prevBtn.disabled = track.scrollLeft <= 4;
      }
      if (nextBtn instanceof HTMLButtonElement) {
        nextBtn.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      }
      if (progressEl instanceof HTMLElement) {
        const scrollW = Math.max(track.scrollWidth, 1);
        const ratio = track.scrollWidth <= track.clientWidth + 4
          ? 1
          : Math.min(1, Math.max(track.clientWidth / scrollW, (track.scrollLeft + track.clientWidth) / scrollW));
        progressEl.style.transform = `scaleX(${ratio})`;
      }
    };

    prevBtn?.addEventListener('click', () => scrollByStep(-1), { signal });
    nextBtn?.addEventListener('click', () => scrollByStep(1), { signal });
    track.addEventListener('scroll', syncButtons, { passive: true, signal });
    window.addEventListener('resize', syncButtons, { passive: true, signal });

    syncButtons();
  }

  disconnectedCallback() {
    this.#abortController?.abort();
    this.#abortController = null;
  }
}

if (!customElements.get('sf-product-carousel')) {
  customElements.define('sf-product-carousel', SfProductCarousel);
}
