/**
 * Selfiko — Interactive Step Guide (<sf-kit-guide>):
 * Syncs step selector buttons with studio flat-lay slides, caption, and counter.
 */

class SfKitGuide extends HTMLElement {
  /** @type {AbortController | null} */
  #abortController = null;
  /** @type {number} */
  #activeIndex = 0;

  connectedCallback() {
    this.#abortController?.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    const triggers = Array.from(this.querySelectorAll('[data-sf-kit-trigger]'));
    for (const btn of triggers) {
      if (!(btn instanceof HTMLButtonElement)) continue;
      btn.addEventListener(
        'click',
        () => {
          const idx = Number(btn.dataset.sfKitTrigger);
          if (!Number.isNaN(idx)) this.setActive(idx);
        },
        { signal }
      );
    }
  }

  disconnectedCallback() {
    this.#abortController?.abort();
    this.#abortController = null;
  }

  /**
   * @param {number} index
   */
  setActive(index) {
    this.#activeIndex = index;

    const triggers = this.querySelectorAll('[data-sf-kit-trigger]');
    for (const btn of triggers) {
      if (!(btn instanceof HTMLButtonElement)) continue;
      const isCurrent = Number(btn.dataset.sfKitTrigger) === index;
      btn.classList.toggle('is-active', isCurrent);
      btn.setAttribute('aria-pressed', String(isCurrent));
    }

    const slides = this.querySelectorAll('[data-sf-kit-slide]');
    let captionText = '';
    for (const slide of slides) {
      if (!(slide instanceof HTMLElement)) continue;
      const isCurrent = Number(slide.dataset.sfKitSlide) === index;
      slide.classList.toggle('is-active', isCurrent);
      slide.setAttribute('aria-hidden', String(!isCurrent));
      if (isCurrent) {
        captionText = slide.dataset.sfKitCaption || '';
      }
    }

    const captionEl = this.querySelector('[data-sf-kit-caption]');
    if (captionEl instanceof HTMLElement && captionText) {
      captionEl.textContent = captionText;
    }

    const counterEl = this.querySelector('[data-sf-kit-counter]');
    if (counterEl instanceof HTMLElement && slides.length > 0) {
      const currentNum = String(this.#activeIndex + 1).padStart(2, '0');
      const totalNum = String(slides.length).padStart(2, '0');
      counterEl.textContent = `${currentNum} / ${totalNum}`;
    }
  }
}

if (!customElements.get('sf-kit-guide')) {
  customElements.define('sf-kit-guide', SfKitGuide);
}
