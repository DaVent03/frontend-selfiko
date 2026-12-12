import { Component } from '@theme/component';
import { ThemeEvents, ZoomMediaSelectedEvent } from '@theme/events';
import { scheduler } from '@theme/utilities';
import { StandardEvents, ProductSelectEvent } from '@shopify/events';

/**
 * A custom element that renders a media gallery.
 *
 * @typedef {object} Refs
 * @property {import('./zoom-dialog').ZoomDialog} [zoomDialogComponent] - The zoom dialog component.
 * @property {import('./slideshow').Slideshow} [slideshow] - The slideshow component.
 * @property {HTMLElement[]} [media] - The media elements.
 *
 * @extends Component<Refs>
 */
export class MediaGallery extends Component {
  connectedCallback() {
    super.connectedCallback();

    const { signal } = this.#controller;
    const target = this.closest('.shopify-section, dialog');

    target?.addEventListener(StandardEvents.productSelect, this.#handleProductSelect, { signal });
    this.refs.zoomDialogComponent?.addEventListener(ThemeEvents.zoomMediaSelected, this.#handleZoomMediaSelected, {
      signal,
    });
    this.addEventListener('click', this.#handleShadeArrowClick, { signal });
    this.addEventListener('click', this.#handleSuppressedSwipeClick, { signal, capture: true });
    this.addEventListener('touchstart', this.#handleShadeTouchStart, { signal, passive: true });
    this.addEventListener('touchmove', this.#handleShadeTouchMove, { signal, passive: true });
    this.addEventListener('touchend', this.#handleShadeTouchEnd, { signal, passive: true });
    this.addEventListener('touchcancel', this.#handleShadeTouchCancel, { signal, passive: true });
  }

  #controller = new AbortController();

  /** @type {'prev' | 'next' | null} */
  #pendingKeyboardArrowFocus = null;

  /** @type {{ startX: number, startY: number, lastX: number, axis: 'x' | 'y' | null, slidesEl: HTMLElement | null } | null} */
  #touchSwipe = null;

  /** @type {number} */
  #suppressClickUntil = 0;

  disconnectedCallback() {
    super.disconnectedCallback();

    this.#controller.abort();
  }

  /**
   * Finds the primary shade control (<fieldset> or <select>) inside the section's real <variant-picker>.
   * @returns {{ picker: HTMLElement, fieldset: HTMLFieldSetElement | null, select: HTMLSelectElement | null } | null}
   */
  #getShadeControl() {
    const scope = this.closest('.shopify-section, dialog');
    if (!scope) return null;

    const pickers = Array.from(scope.querySelectorAll('variant-picker')).filter(
      (el) => el instanceof HTMLElement && !el.closest('product-card')
    );
    const picker = pickers[0];
    if (!picker) return null;

    const pos = this.dataset.mobileShadeOptionPosition;
    let control = picker.querySelector('[data-ky-shade-option="true"]');
    if (!control && pos) {
      control = picker.querySelector(`[data-option-position="${CSS.escape(pos)}"]`);
    }
    if (!control) {
      control = picker.querySelector('fieldset.variant-option--swatches');
    }
    if (!control) {
      const multiFieldsets = Array.from(picker.querySelectorAll('fieldset.variant-option')).filter(
        (fs) => fs.querySelectorAll('input[type="radio"]').length > 1
      );
      control = multiFieldsets[0] || picker.querySelector('select.variant-option__select');
    }

    if (control instanceof HTMLFieldSetElement) {
      return { picker, fieldset: control, select: null };
    }
    if (control instanceof HTMLSelectElement) {
      return { picker, fieldset: null, select: control };
    }
    return null;
  }

  /**
   * Smoothly scrolls the active swatch inside its local scrollable swatch container without scrolling the viewport.
   * @param {HTMLInputElement} radio
   */
  #revealSwatchInList(radio) {
    const label = radio.closest('label.variant-option__button-label');
    if (!(label instanceof HTMLElement)) return;

    const filterHost = label.closest('ky-swatch-filter');
    if (filterHost && label.hidden) {
      const searchInput = filterHost.querySelector('[data-ky-swatch-search]');
      if (searchInput instanceof HTMLInputElement && searchInput.value) {
        searchInput.value = '';
        searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }

    const list = label.closest('[data-ky-swatch-list]');
    if (!(list instanceof HTMLElement)) return;

    const listRect = list.getBoundingClientRect();
    const labelRect = label.getBoundingClientRect();
    if (labelRect.top < listRect.top || labelRect.bottom > listRect.bottom) {
      const targetTop = list.scrollTop + (labelRect.top - listRect.top) - (list.clientHeight - labelRect.height) / 2;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      list.scrollTo({
        top: Math.max(0, targetTop),
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    }
  }

  /**
   * Updates the shade counter badge optimistically.
   * @param {number} indexZeroBased
   * @param {number} total
   */
  #updateShadeCounter(indexZeroBased, total) {
    if (total <= 0) return;
    const currentEl = this.querySelector('[data-ky-shade-current]');
    const totalEl = this.querySelector('[data-ky-shade-total]');
    if (currentEl) currentEl.textContent = String(indexZeroBased + 1);
    if (totalEl) totalEl.textContent = String(total);
  }

  /**
   * Steps to the next or previous real shade in the product's <variant-picker>.
   * @param {number} delta - +1 for next, -1 for previous
   * @param {'prev' | 'next' | null} [keyboardFocusDir]
   */
  #stepShade(delta, keyboardFocusDir = null) {
    const shadeControl = this.#getShadeControl();
    if (!shadeControl) return;

    this.#pendingKeyboardArrowFocus = keyboardFocusDir;

    if (shadeControl.fieldset) {
      const radios = Array.from(shadeControl.fieldset.querySelectorAll('input[type="radio"]')).filter(
        (el) => el instanceof HTMLInputElement
      );
      if (radios.length <= 1) return;

      const currentIdx = Math.max(
        0,
        radios.findIndex((r) => r.checked)
      );
      const nextIdx = (currentIdx + delta + radios.length) % radios.length;
      const nextRadio = radios[nextIdx];
      if (!nextRadio) return;

      this.dataset.kyShadeLoading = 'true';
      this.#updateShadeCounter(nextIdx, radios.length);

      const legendVal = shadeControl.fieldset.querySelector('.variant-option__swatch-value');
      if (legendVal) legendVal.textContent = nextRadio.value;

      this.#revealSwatchInList(nextRadio);

      nextRadio.checked = true;
      nextRadio.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }

    if (shadeControl.select) {
      const options = Array.from(shadeControl.select.options);
      if (options.length <= 1) return;

      const currentIdx = Math.max(0, shadeControl.select.selectedIndex);
      const nextIdx = (currentIdx + delta + options.length) % options.length;
      this.dataset.kyShadeLoading = 'true';
      this.#updateShadeCounter(nextIdx, options.length);

      shadeControl.select.selectedIndex = nextIdx;
      shadeControl.select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  /**
   * Cycles through all real product shades/variants when clicking gallery arrows.
   * @param {MouseEvent} event
   */
  #handleShadeArrowClick = (event) => {
    if (!(event.target instanceof Element)) return;
    const arrowBtn = event.target.closest('[data-ky-shade-arrow]');
    if (!(arrowBtn instanceof HTMLButtonElement) || !this.contains(arrowBtn)) return;

    event.preventDefault();
    event.stopPropagation();

    const dir = arrowBtn.dataset.kyShadeArrow === 'prev' ? 'prev' : 'next';
    const delta = dir === 'prev' ? -1 : 1;
    // Preserve focus only for keyboard activation so touch taps never jump scroll
    this.#stepShade(delta, event.detail === 0 ? dir : null);
  };

  /**
   * Prevents a horizontal shade swipe on mobile from triggering the zoom modal on tap release.
   * @param {MouseEvent} event
   */
  #handleSuppressedSwipeClick = (event) => {
    if (performance.now() < this.#suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  /**
   * Starts tracking horizontal touch swipes on the main product photo on mobile.
   * @param {TouchEvent} event
   */
  #handleShadeTouchStart = (event) => {
    if (this.dataset.mobileShadeCycle !== 'true') return;
    if (!window.matchMedia('(max-width: 749px)').matches) return;
    if (event.touches.length !== 1) return;
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('button, a, model-viewer, video, [data-ky-shade-arrow]')) return;

    const container = event.target.closest('slideshow-container');
    if (!container || !this.contains(container)) return;

    const touch = event.touches[0];
    if (!touch) return;

    const slidesEl = container.querySelector('slideshow-slides');
    this.#touchSwipe = {
      startX: touch.clientX,
      startY: touch.clientY,
      lastX: touch.clientX,
      axis: null,
      slidesEl: slidesEl instanceof HTMLElement ? slidesEl : null,
    };
  };

  /**
   * Provides subtle horizontal drag feedback while swiping shades on mobile.
   * @param {TouchEvent} event
   */
  #handleShadeTouchMove = (event) => {
    if (!this.#touchSwipe || event.touches.length !== 1) return;
    const touch = event.touches[0];
    if (!touch) return;

    const dx = touch.clientX - this.#touchSwipe.startX;
    const dy = touch.clientY - this.#touchSwipe.startY;
    this.#touchSwipe.lastX = touch.clientX;

    if (this.#touchSwipe.axis === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      this.#touchSwipe.axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
    }

    if (
      this.#touchSwipe.axis === 'x' &&
      this.#touchSwipe.slidesEl &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const offset = Math.max(-28, Math.min(28, dx * 0.2));
      this.#touchSwipe.slidesEl.style.transform = `translate3d(${offset}px, 0, 0)`;
    }
  };

  /**
   * Commits a horizontal shade swipe on touch end.
   */
  #handleShadeTouchEnd = () => {
    const swipe = this.#touchSwipe;
    this.#touchSwipe = null;
    if (!swipe) return;

    if (swipe.slidesEl) {
      swipe.slidesEl.style.transform = '';
    }

    if (swipe.axis !== 'x') return;

    const dx = swipe.lastX - swipe.startX;
    if (Math.abs(dx) < 36) return;

    this.#suppressClickUntil = performance.now() + 280;
    const rtlFactor = getComputedStyle(this).direction === 'rtl' ? -1 : 1;
    const delta = dx * rtlFactor < 0 ? 1 : -1;
    this.#stepShade(delta, null);
  };

  /**
   * Resets any in-progress swipe drag feedback on touch cancel.
   */
  #handleShadeTouchCancel = () => {
    if (this.#touchSwipe?.slidesEl) {
      this.#touchSwipe.slidesEl.style.transform = '';
    }
    this.#touchSwipe = null;
  };

  /**
   * Handles a product select event by replacing the current media gallery with a new one.
   *
   * @param {ProductSelectEvent} event - The product select event.
   */
  #handleProductSelect = (event) => {
    if (!(event.target instanceof Element) || event.target.closest('product-card')) return;

    const optValueId = event.detail?.optionValueId ? String(event.detail.optionValueId) : '';
    const optEl = optValueId
      ? event.target.querySelector(`[data-option-value-id="${CSS.escape(optValueId)}"]`)
      : null;
    const inputId = optEl?.getAttribute('data-input-id') || '';
    const optionPosition = inputId ? inputId.split('-')[0] : '';

    if (this.dataset.mobileShadeCycle === 'true') {
      this.dataset.kyShadeLoading = 'true';
      const shadeControl = this.#getShadeControl();
      if (shadeControl?.fieldset) {
        const radios = Array.from(shadeControl.fieldset.querySelectorAll('input[type="radio"]')).filter(
          (el) => el instanceof HTMLInputElement
        );
        const checkedIdx = radios.findIndex((r) => r.checked);
        if (checkedIdx >= 0 && radios.length > 1) {
          this.#updateShadeCounter(checkedIdx, radios.length);
        }
      } else if (shadeControl?.select && shadeControl.select.options.length > 1) {
        this.#updateShadeCounter(Math.max(0, shadeControl.select.selectedIndex), shadeControl.select.options.length);
      }
    }

    const restoreArrowFocus = this.#pendingKeyboardArrowFocus;
    this.#pendingKeyboardArrowFocus = null;

    event.promise
      .then(({ detail }) => {
        if (!detail?.html) {
          delete this.dataset.kyShadeLoading;
          return;
        }

        const { html } = detail;
        const newMediaGallery = html.querySelector('media-gallery');
        if (!newMediaGallery) {
          delete this.dataset.kyShadeLoading;
          return;
        }

        this.replaceWith(newMediaGallery);

        if (restoreArrowFocus) {
          const nextArrow = newMediaGallery.querySelector(`[data-ky-shade-arrow="${restoreArrowFocus}"]`);
          if (nextArrow instanceof HTMLButtonElement) {
            nextArrow.focus({ preventScroll: true });
          }
        }

        if (newMediaGallery.classList.contains('media-gallery--kit-dual') && optionPosition) {
          const positions = (newMediaGallery.dataset.kitOptionPositions || '').split(',').filter(Boolean);
          const optionIdx = positions.indexOf(optionPosition);
          const yarnOffset = Number(newMediaGallery.dataset.kitYarnOffset || 0);
          const targetSlideIndex = optionIdx >= 0 ? yarnOffset + optionIdx : -1;
          if (targetSlideIndex > 0) {
            const slideshow = newMediaGallery.querySelector('slideshow-component');
            if (slideshow) {
              slideshow.setAttribute('in-viewport', '');
              scheduler.schedule(() => {
                requestAnimationFrame(() => {
                  if (!slideshow.isConnected) return;
                  // Wait for #setupSlideshow's frame to finish so #current starts at 0 before scrolling to the selected yarn slide.
                  slideshow.select(targetSlideIndex, undefined, { animate: false });
                });
              });
            }
          }
        }
      })
      .catch((error) => {
        if (error?.name !== 'AbortError') {
          delete this.dataset.kyShadeLoading;
          console.warn('[media-gallery] Event promise rejected:', error);
        }
      });
  };

  /**
   * Handles the 'zoom-media:selected' event.
   * @param {ZoomMediaSelectedEvent} event - The zoom-media:selected event.
   */
  #handleZoomMediaSelected = async (event) => {
    this.slideshow?.select(event.detail.index, undefined, { animate: false });
  };

  /**
   * Zooms the media gallery.
   *
   * @param {number} index - The index of the media to zoom.
   * @param {PointerEvent} event - The pointer event.
   */
  zoom(index, event) {
    this.refs.zoomDialogComponent?.open(index, event);
  }

  /**
   * Preloads an image.
   * @param {number} index - The index of the media to preload.
   */
  preloadImage(index) {
    const zoomDialogMedia = this.refs.zoomDialogComponent?.refs.media[index];
    if (!zoomDialogMedia) return;

    this.refs.zoomDialogComponent?.loadHighResolutionImage(zoomDialogMedia);
  }

  get slideshow() {
    return this.refs.slideshow;
  }

  get media() {
    return this.refs.media;
  }

  get presentation() {
    return this.dataset.presentation;
  }
}

if (!customElements.get('media-gallery')) {
  customElements.define('media-gallery', MediaGallery);
}
