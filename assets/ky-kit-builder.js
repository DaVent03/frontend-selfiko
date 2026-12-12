/**
 * Native Knit your SELF Kit Builder (<ky-kit-builder>).
 * Drives multi-row kit component selection (including repeated products with
 * independent color choices), live gallery swapping, automatic price calculation,
 * combined-variant stock validation across rows and kit quantities, and multi-item
 * Cart API payloads.
 */
class KyKitBuilder extends HTMLElement {
  /** @type {AbortController | null} */
  #controller = null;

  /**
   * Parsed size definitions from `[data-kit-sizes-config]`.
   * @type {Array<{ index: number, label: string, rows: Array<{ rowIndex: number, name: string, productId?: number, productTitle?: string, qty: number }> }>}
   */
  #sizesConfig = [];

  connectedCallback() {
    this.#controller?.abort();
    this.#controller = new AbortController();
    const { signal } = this.#controller;

    this.#sizesConfig = this.#parseSizesConfig();

    this.addEventListener('change', this.#handleSelectionChange, { signal });

    const sectionRoot = this.closest('.shopify-section, dialog') || document;
    sectionRoot.addEventListener('quantity-selector:update', this.#handleQuantityEvent, { signal });
    sectionRoot.addEventListener('input', this.#handleQuantityInput, { signal });
    sectionRoot.addEventListener('change', this.#handleQuantityInput, { signal });

    this.#syncUI(null);
  }

  disconnectedCallback() {
    this.#controller?.abort();
    this.#controller = null;
  }

  /**
   * Parses `[data-kit-sizes-config]` JSON rendered by Liquid when `custom.kit_sizes` is configured.
   */
  #parseSizesConfig() {
    const scriptEl = this.querySelector('script[data-kit-sizes-config]');
    if (!(scriptEl instanceof HTMLScriptElement) && !scriptEl) return [];
    try {
      const parsed = JSON.parse(scriptEl.textContent || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /**
   * Returns the currently selected kit size entry, or `null` if none is selected.
   */
  #getSelectedSize() {
    if (this.dataset.kitHasSizes !== 'true') return null;
    const checked = /** @type {HTMLInputElement | null} */ (
      this.querySelector('input[data-kit-size-index]:checked')
    );
    const selectEl = /** @type {HTMLSelectElement | null} */ (
      this.querySelector('select[data-kit-size-index]')
    );
    const activeEl = checked || selectEl?.selectedOptions?.[0] || null;
    if (!activeEl) return null;

    const sizeIdx = Number(activeEl.dataset.kitSizeIndex);
    const found = this.#sizesConfig.find((s) => Number(s.index) === sizeIdx);
    if (found) return found;

    return {
      index: sizeIdx,
      label: activeEl.dataset.kitSizeLabel || activeEl.getAttribute('value') || '',
      rows: [],
    };
  }

  /**
   * Handles radio or select changes for size selector and kit component rows.
   * @param {Event} event
   */
  #handleSelectionChange = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;

    if (target.dataset.kitSizeIndex !== undefined) {
      this.#handleSizeChange();
      return;
    }

    if (target.dataset.kitComponentIndex === undefined) return;

    const componentIndex = Number(target.dataset.kitComponentIndex);
    const activeEl =
      target instanceof HTMLSelectElement ? target.selectedOptions[0] : target;
    if (!activeEl) return;

    const fieldset = target.closest('[data-kit-component]');
    const selectedLabelEl = fieldset?.querySelector('[data-kit-selected-label]');
    if (selectedLabelEl) {
      selectedLabelEl.textContent = activeEl.dataset.kitVariantLabel || '';
    }

    if (!Number.isNaN(componentIndex)) {
      this.#updateGallerySlide(componentIndex, fieldset, activeEl);
    }

    this.#syncUI(componentIndex);
  };

  /**
   * Applies per-row quantities, row labels, gallery captions, and PDP spec counts
   * for the newly selected size while preserving already-chosen component colors.
   */
  #handleSizeChange() {
    const selectedSize = this.#getSelectedSize();
    const selectedSizeLabelEl = this.querySelector('[data-kit-selected-size-label]');
    if (selectedSizeLabelEl) {
      selectedSizeLabelEl.textContent = selectedSize?.label || '';
    }

    const sectionRoot = this.closest('.shopify-section, dialog') || document;
    const rowsByIndex = new Map();
    for (const row of selectedSize?.rows || []) {
      rowsByIndex.set(Number(row.rowIndex), row);
    }

    const qtyAriaTpl = this.dataset.kitQtyAriaTemplate || 'Quantità inclusa: {{ count }}';

    const selectableFieldsets = this.querySelectorAll('[data-kit-component]');
    for (const fieldset of selectableFieldsets) {
      const idx = Number(fieldset.getAttribute('data-kit-component-index'));
      const rowCfg = rowsByIndex.get(idx);

      if (rowsByIndex.size > 0 && !rowCfg) {
        if (fieldset instanceof HTMLElement) fieldset.hidden = true;
        fieldset.setAttribute('data-kit-size-hidden', 'true');
        continue;
      }

      if (fieldset instanceof HTMLElement) fieldset.hidden = false;
      fieldset.removeAttribute('data-kit-size-hidden');

      if (!rowCfg) continue;

      const qty = Math.max(1, Number(rowCfg.qty) || 1);
      const rowName = rowCfg.name || fieldset.getAttribute('data-kit-row-name') || '';
      const captionPrefix = `${rowName} (×${qty})`;

      fieldset.setAttribute('data-kit-qty', String(qty));
      fieldset.setAttribute('data-kit-row-name', rowName);
      fieldset.setAttribute('data-kit-caption-prefix', captionPrefix);

      const nameEl = fieldset.querySelector('[data-kit-row-name-el]');
      if (nameEl) nameEl.textContent = rowName;

      const badgeEl = fieldset.querySelector('[data-kit-qty-badge]');
      if (badgeEl) {
        badgeEl.textContent = `×${qty}`;
        badgeEl.setAttribute(
          'aria-label',
          qtyAriaTpl.replace('__COUNT__', String(qty)).replace('{{ count }}', String(qty))
        );
      }

      const checkedInput = /** @type {HTMLInputElement | null} */ (
        fieldset.querySelector('input[data-kit-component-index]:checked')
      );
      const selectEl = /** @type {HTMLSelectElement | null} */ (
        fieldset.querySelector('select[data-kit-component-index]')
      );
      const activeEl = checkedInput || selectEl?.selectedOptions?.[0] || null;
      if (activeEl) {
        this.#updateGallerySlide(idx, fieldset, activeEl, { skipImageSwap: true });
      }
    }

    const fixedComponents = this.querySelectorAll('[data-kit-fixed-component]');
    for (const fixedEl of fixedComponents) {
      if (!(fixedEl instanceof HTMLElement)) continue;
      const idx = Number(fixedEl.dataset.kitComponentIndex);
      const rowCfg = rowsByIndex.get(idx);

      if (rowsByIndex.size > 0 && !rowCfg) {
        fixedEl.hidden = true;
        fixedEl.setAttribute('data-kit-size-hidden', 'true');
        continue;
      }

      fixedEl.hidden = false;
      fixedEl.removeAttribute('data-kit-size-hidden');

      if (!rowCfg) continue;

      const qty = Math.max(1, Number(rowCfg.qty) || 1);
      const rowName = rowCfg.name || fixedEl.dataset.kitRowName || '';
      fixedEl.dataset.kitQty = String(qty);
      fixedEl.dataset.kitRowName = rowName;
      fixedEl.dataset.kitVariantLabel = rowName;

      const fixedQtyEl = fixedEl.querySelector('[data-kit-fixed-qty]');
      if (fixedQtyEl) {
        fixedQtyEl.textContent = `${qty}× ${rowName}`;
      }
    }

    // Sync PDP yarn spec block quantities/names if present in the section.
    if (rowsByIndex.size > 0) {
      const allSpecEls = sectionRoot.querySelectorAll('[data-kit-spec-row], [data-kit-spec-table-row]');
      for (const specEl of allSpecEls) {
        if (!(specEl instanceof HTMLElement)) continue;
        const rawIdx = specEl.hasAttribute('data-kit-spec-row')
          ? specEl.getAttribute('data-kit-spec-row')
          : specEl.getAttribute('data-kit-spec-table-row');
        const rowCfg = rowsByIndex.get(Number(rawIdx));
        if (!rowCfg) {
          specEl.hidden = true;
          continue;
        }
        specEl.hidden = false;
        const qty = Math.max(1, Number(rowCfg.qty) || 1);
        const specQtyEl = specEl.querySelector('[data-kit-spec-qty]');
        if (specQtyEl) specQtyEl.textContent = String(qty);
        const specNameEl = specEl.querySelector('[data-kit-spec-name]');
        if (specNameEl && rowCfg.name) specNameEl.textContent = rowCfg.name;
      }
    }

    this.#syncUI(null);
  }

  /** @param {Event} _event */
  #handleQuantityEvent = (_event) => {
    this.#syncUI(null);
  };

  /** @param {Event} event */
  #handleQuantityInput = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.name !== 'quantity') return;
    this.#syncUI(null);
  };

  /**
   * Reads the current kit quantity requested by the user.
   * @returns {number}
   */
  #getKitQuantity() {
    const sectionRoot = this.closest('.shopify-section, dialog') || document;
    const qtyInput = sectionRoot.querySelector('quantity-selector-component input[name="quantity"], input[name="quantity"]');
    if (!(qtyInput instanceof HTMLInputElement)) return 1;
    const parsed = parseInt(qtyInput.value, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  }

  /**
   * Resolves the gallery slide/card index for a given row index.
   * @param {HTMLElement} gallery
   * @param {number} componentIndex
   * @returns {number}
   */
  #resolveSlideIndex(gallery, componentIndex) {
    const mapStr = gallery.dataset.kitComponentSlideMap || '';
    if (mapStr) {
      for (const pair of mapStr.split(',')) {
        const [compStr, slideStr] = pair.split(':');
        if (Number(compStr) === componentIndex) {
          return Number(slideStr);
        }
      }
    }
    const yarnOffset = Number(gallery.dataset.kitYarnOffset || 0);
    return yarnOffset + componentIndex;
  }

  /**
   * Swaps the live image & caption for the changed row in both desktop grid and mobile slideshow.
   * @param {number} componentIndex
   * @param {Element | null} fieldset
   * @param {HTMLElement} activeEl
   * @param {{ skipImageSwap?: boolean }} [options]
   */
  #updateGallerySlide(componentIndex, fieldset, activeEl, { skipImageSwap = false } = {}) {
    const mediaUrl = activeEl.dataset.kitMediaUrl || '';
    if (!mediaUrl && !skipImageSwap) return;

    const sectionRoot = this.closest('.shopify-section, dialog') || document;
    const gallery = /** @type {HTMLElement | null} */ (
      sectionRoot.querySelector('media-gallery')
    );
    if (!gallery) return;

    const targetIdx = this.#resolveSlideIndex(gallery, componentIndex);
    if (targetIdx < 0) return;

    const captionPrefix =
      fieldset?.getAttribute('data-kit-caption-prefix') ||
      fieldset?.getAttribute('data-kit-component-title') ||
      '';
    const variantLabel = activeEl.dataset.kitVariantLabel || '';
    const captionText =
      captionPrefix && variantLabel ? `${captionPrefix} · ${variantLabel}` : captionPrefix || variantLabel;
    const mediaAlt = activeEl.dataset.kitMediaAlt || captionText;

    const swapImage = (img) => {
      if (skipImageSwap || !mediaUrl || !(img instanceof HTMLImageElement)) return;
      img.removeAttribute('srcset');
      img.removeAttribute('data-srcset');
      img.src = mediaUrl;
      if (mediaAlt) img.alt = mediaAlt;
    };

    const gridItems = gallery.querySelectorAll('.media-gallery__grid > li');
    const gridItem = gridItems[targetIdx];
    if (gridItem) {
      swapImage(gridItem.querySelector('.product-media__image, img'));
      const captionEl = gridItem.querySelector('.ky-kit-grid-caption');
      if (captionEl && captionText) captionEl.textContent = captionText;
    }

    const slides = gallery.querySelectorAll('slideshow-slide');
    const slide = slides[targetIdx];
    if (slide) {
      swapImage(slide.querySelector('.product-media__image, img'));
      const badgeEl = slide.querySelector('.ky-kit-slide-badge');
      if (badgeEl && captionText) badgeEl.textContent = captionText;
    }

    if (skipImageSwap) return;

    const thumbs = gallery.querySelectorAll('.slideshow-controls__thumbnail img');
    if (thumbs[targetIdx]) {
      swapImage(thumbs[targetIdx]);
    }

    const zoomImages = gallery.querySelectorAll('zoom-dialog .product-media__image');
    if (zoomImages[targetIdx]) {
      swapImage(zoomImages[targetIdx]);
    }

    const zoomThumbs = gallery.querySelectorAll('.dialog-thumbnails-list__thumbnail img');
    if (zoomThumbs[targetIdx]) {
      swapImage(zoomThumbs[targetIdx]);
    }

    const slideshow = /** @type {(HTMLElement & { select?: Function }) | null} */ (
      gallery.querySelector('slideshow-component')
    );
    if (slideshow && typeof slideshow.select === 'function') {
      const isMobile = window.matchMedia('(max-width: 749px)').matches;
      const isCarousel = gallery.dataset.presentation === 'carousel';
      if (isMobile || isCarousel) {
        slideshow.setAttribute('in-viewport', '');
        requestAnimationFrame(() => {
          if (!slideshow.isConnected) return;
          slideshow.select(targetIdx, undefined, { animate: false });
        });
      }
    }
  }

  /**
   * Collects the currently selected data for every row in the kit.
   */
  #getComponentStates() {
    /**
     * @type {Array<{
     *   componentIndex: number,
     *   rowName: string,
     *   productTitle: string,
     *   variantId: string,
     *   qty: number,
     *   priceCents: number,
     *   baseAvailable: boolean,
     *   inventoryTracked: boolean,
     *   inventoryQty: number,
     *   label: string,
     *   element: Element
     * }>}
     */
    const states = [];

    const selectableFieldsets = this.querySelectorAll('[data-kit-component]');
    for (const fieldset of selectableFieldsets) {
      if (fieldset.hasAttribute('data-kit-size-hidden')) continue;
      const qty = Math.max(1, Number(fieldset.getAttribute('data-kit-qty')) || 1);
      const componentIndex = Number(fieldset.getAttribute('data-kit-component-index'));
      const rowName = fieldset.getAttribute('data-kit-row-name') || '';
      const productTitle = fieldset.getAttribute('data-kit-component-title') || rowName;
      const checkedInput = /** @type {HTMLInputElement | null} */ (
        fieldset.querySelector('input[data-kit-component-index]:checked')
      );
      const selectEl = /** @type {HTMLSelectElement | null} */ (
        fieldset.querySelector('select[data-kit-component-index]')
      );
      const activeEl = checkedInput || selectEl?.selectedOptions?.[0] || null;
      if (!activeEl) continue;

      states.push({
        componentIndex,
        rowName,
        productTitle,
        variantId: activeEl.dataset.kitVariantId || '',
        qty,
        priceCents: Number(activeEl.dataset.kitVariantPrice) || 0,
        baseAvailable: activeEl.dataset.kitVariantAvailable === 'true',
        inventoryTracked: activeEl.dataset.kitInventoryTracked === 'true',
        inventoryQty: Number(activeEl.dataset.kitInventoryQty) || 0,
        label: activeEl.dataset.kitVariantLabel || '',
        element: fieldset,
      });
    }

    const fixedComponents = this.querySelectorAll('[data-kit-fixed-component]');
    for (const fixedEl of fixedComponents) {
      if (!(fixedEl instanceof HTMLElement)) continue;
      if (fixedEl.hasAttribute('data-kit-size-hidden')) continue;
      const rowName = fixedEl.dataset.kitRowName || '';
      const productTitle = fixedEl.dataset.kitComponentTitle || rowName;
      states.push({
        componentIndex: Number(fixedEl.dataset.kitComponentIndex),
        rowName,
        productTitle,
        variantId: fixedEl.dataset.kitVariantId || '',
        qty: Math.max(1, Number(fixedEl.dataset.kitQty) || 1),
        priceCents: Number(fixedEl.dataset.kitVariantPrice) || 0,
        baseAvailable: fixedEl.dataset.kitVariantAvailable === 'true',
        inventoryTracked: fixedEl.dataset.kitInventoryTracked === 'true',
        inventoryQty: Number(fixedEl.dataset.kitInventoryQty) || 0,
        label: fixedEl.dataset.kitVariantLabel || '',
        element: fixedEl,
      });
    }

    return states;
  }

  /**
   * Validates combined stock requirements across all kit rows (including repeated variants)
   * multiplied by the requested kit quantity.
   * @param {ReturnType<KyKitBuilder['#getComponentStates']>} states
   * @param {number} kitQty
   */
  #validateCombinedStock(states, kitQty) {
    /** @type {Map<string, number>} */
    const requiredByVariant = new Map();
    for (const s of states) {
      if (!s.variantId) continue;
      const prev = requiredByVariant.get(s.variantId) || 0;
      requiredByVariant.set(s.variantId, prev + s.qty * kitQty);
    }

    let ok = true;
    /** @type {{ item: string, required: number, available: number } | null} */
    let firstStockError = null;

    for (const s of states) {
      if (!s.variantId || !s.baseAvailable) {
        ok = false;
        continue;
      }

      if (s.inventoryTracked) {
        const totalReq = requiredByVariant.get(s.variantId) || 0;
        if (totalReq > s.inventoryQty) {
          ok = false;
          if (!firstStockError) {
            const hasDistinctLabel = s.label && s.label !== s.productTitle;
            const itemLabel = hasDistinctLabel
              ? `${s.productTitle} – ${s.label}`
              : s.productTitle || s.rowName || s.label;
            firstStockError = {
              item: itemLabel,
              required: totalReq,
              available: s.inventoryQty,
            };
          }
        }
      }
    }

    return { ok, requiredByVariant, firstStockError };
  }

  /**
   * Formats a localized stock error message from the data template.
   * @param {{ item: string, required: number, available: number }} err
   * @returns {string}
   */
  #formatStockError(err) {
    const template =
      this.dataset.insufficientStockTemplate ||
      'Disponibilità insufficiente per {{ item }}: richiesti {{ required }}, disponibili {{ available }}.';
    return template
      .replace('{{ item }}', err.item)
      .replace('{{ required }}', String(err.required))
      .replace('{{ available }}', String(err.available));
  }

  /**
   * Formats minor-unit cents using a Liquid-rendered reference template for 123456 cents.
   * @param {number} cents
   * @returns {string}
   */
  #formatMoney(cents) {
    const template = this.dataset.moneyTemplate || '€1.234,56';
    const match = template.match(/^(.*?)1([^\d]?)234([^\d])56(.*)$/);
    const prefix = match ? match[1] : '€';
    const thousandsSep = match ? match[2] : '.';
    const decimalSep = match ? match[3] : ',';
    const suffix = match ? match[4] : '';

    const rounded = Math.max(0, Math.round(cents));
    const wholeStr = Math.floor(rounded / 100).toString();
    const decStr = (rounded % 100).toString().padStart(2, '0');
    const formattedWhole = thousandsSep
      ? wholeStr.replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSep)
      : wholeStr;

    return `${prefix}${formattedWhole}${decimalSep}${decStr}${suffix}`;
  }

  /**
   * Updates the Add to Cart button text while preserving its SVG icons.
   * @param {HTMLButtonElement} button
   * @param {string} labelText
   * @param {boolean} available
   */
  #updateButtonState(button, labelText, available) {
    button.disabled = !available;

    const stickyTextEl = button.querySelector('.add-to-cart-text__content > span:first-child');
    if (stickyTextEl) {
      stickyTextEl.textContent = labelText;
      const iconWrapper = button.querySelector('.add-to-cart-text > .svg-wrapper');
      if (iconWrapper instanceof HTMLElement) {
        iconWrapper.hidden = !available;
      }
      return;
    }

    const iconEl = button.querySelector('.add-to-cart-icon');
    if (iconEl instanceof HTMLElement) {
      iconEl.hidden = !available;
    }

    let textNode = null;
    for (const node of button.childNodes) {
      if (node.nodeType === Node.TEXT_NODE && node.textContent && node.textContent.trim().length > 0) {
        textNode = node;
        break;
      }
    }

    if (textNode) {
      textNode.textContent = ` ${labelText} `;
    } else {
      const addedSpan = button.querySelector('.add-to-cart__added');
      const newText = document.createTextNode(` ${labelText} `);
      if (addedSpan) {
        button.insertBefore(newText, addedSpan);
      } else {
        button.appendChild(newText);
      }
    }
  }

  /**
   * Synchronizes per-swatch combined availability, stock alerts, unit kit price,
   * Add to Cart button state, and sticky bar state.
   * @param {number | null} changedIndex
   */
  #syncUI(changedIndex) {
    const states = this.#getComponentStates();
    if (states.length === 0) return;

    const hasSizes = this.dataset.kitHasSizes === 'true';
    const selectedSize = hasSizes ? this.#getSelectedSize() : null;
    const sizeMissing = hasSizes && (!selectedSize || !selectedSize.label);

    const kitQty = this.#getKitQuantity();
    const validation = this.#validateCombinedStock(states, kitQty);
    const overallOk = !sizeMissing && validation.ok;
    const sectionRoot = this.closest('.shopify-section, dialog') || document;

    // Ensure the kit quantity selector is never stuck disabled due to shell product inventory.
    const qtyComponent = /** @type {(HTMLElement & { updateButtonStates?: Function }) | null} */ (
      sectionRoot.querySelector('quantity-selector-component')
    );
    if (qtyComponent) {
      const qtyInput = qtyComponent.querySelector('input[name="quantity"]');
      if (qtyInput instanceof HTMLInputElement && qtyInput.disabled) {
        qtyInput.disabled = false;
      }
      qtyComponent.updateButtonStates?.();
    }

    // Update dynamic per-swatch combined stock strikethroughs across all selectable rows.
    for (const s of states) {
      if (!s.element.hasAttribute('data-kit-component')) continue;

      const inputs = s.element.querySelectorAll('input[data-kit-component-index]');
      for (const inp of inputs) {
        if (!(inp instanceof HTMLInputElement)) continue;
        const inpVariantId = inp.dataset.kitVariantId || '';
        const inpBaseAvailable = inp.dataset.kitVariantAvailable === 'true';
        const inpTracked = inp.dataset.kitInventoryTracked === 'true';
        const inpStock = Number(inp.dataset.kitInventoryQty) || 0;

        let otherQty = 0;
        for (const other of states) {
          if (other.componentIndex !== s.componentIndex && other.variantId === inpVariantId) {
            otherQty += other.qty * kitQty;
          }
        }

        const projectedTotal = otherQty + s.qty * kitQty;
        const isOptOk = inpBaseAvailable && (!inpTracked || projectedTotal <= inpStock);

        if (isOptOk) {
          inp.removeAttribute('aria-disabled');
        } else {
          inp.setAttribute('aria-disabled', 'true');
        }
        const label = inp.closest('label');
        if (label) {
          label.classList.toggle('ky-kit-swatch--unavailable', !isOptOk);
        }
      }
    }

    // Update fixed included-component soldout badges.
    for (const s of states) {
      if (!s.element.hasAttribute('data-kit-fixed-component')) continue;
      const soldoutEl = s.element.querySelector('[data-kit-fixed-soldout]');
      if (!(soldoutEl instanceof HTMLElement)) continue;
      const totalReq = validation.requiredByVariant.get(s.variantId) || 0;
      const fixedOk = s.baseAvailable && (!s.inventoryTracked || totalReq <= s.inventoryQty);
      soldoutEl.hidden = fixedOk;
    }

    // Show size or combined stock alert if selection is incomplete or exceeds available stock.
    const alertEl = this.querySelector('[data-kit-stock-alert]');
    if (alertEl instanceof HTMLElement) {
      if (sizeMissing) {
        alertEl.textContent =
          this.dataset.selectSizeError || 'Seleziona una taglia prima di aggiungere al carrello.';
        alertEl.hidden = false;
      } else if (!validation.ok && validation.firstStockError) {
        alertEl.textContent = this.#formatStockError(validation.firstStockError);
        alertEl.hidden = false;
      } else {
        alertEl.textContent = '';
        alertEl.hidden = true;
      }
    }

    const totalCents = states.reduce((sum, s) => sum + s.priceCents * s.qty, 0);
    if (totalCents > 0) {
      const formattedPrice = this.#formatMoney(totalCents);
      const priceSelectors = ['product-price .price', '.sticky-add-to-cart__price .price'];
      for (const selector of priceSelectors) {
        const priceEl = sectionRoot.querySelector(selector);
        if (!priceEl) continue;
        const bdi = priceEl.querySelector('bdi');
        if (bdi) {
          bdi.textContent = formattedPrice;
        } else {
          priceEl.textContent = formattedPrice;
        }
      }
    }

    const addText = this.dataset.addText || 'Aggiungi al carrello';
    const soldOutText = this.dataset.soldOutText || 'Esaurito';
    const targetLabel = sizeMissing || overallOk ? addText : soldOutText;

    const mainButtons = sectionRoot.querySelectorAll('product-form-component button[ref="addToCartButton"]');
    for (const btn of mainButtons) {
      if (btn instanceof HTMLButtonElement) {
        this.#updateButtonState(btn, targetLabel, overallOk);
      }
    }

    const stickyBar = sectionRoot.querySelector('sticky-add-to-cart');
    if (stickyBar instanceof HTMLElement) {
      stickyBar.dataset.variantAvailable = overallOk ? 'true' : 'false';
      const stickyBtn = stickyBar.querySelector('button[ref="addToCartButton"]');
      if (stickyBtn instanceof HTMLButtonElement) {
        this.#updateButtonState(stickyBtn, targetLabel, overallOk);
      }

      const stickyVariantEl = stickyBar.querySelector('[data-testid="sticky-variant-title"]');
      if (stickyVariantEl) {
        const summaryParts = [];
        if (selectedSize?.label) summaryParts.push(selectedSize.label);
        summaryParts.push(...states.map((s) => s.label || s.rowName).filter(Boolean));
        stickyVariantEl.textContent = summaryParts.join(' / ');
      }

      if (changedIndex !== null) {
        const activeFirstUrl = this.querySelector('input[data-kit-component-index]:checked')?.getAttribute(
          'data-kit-media-url'
        );
        const stickyImg = stickyBar.querySelector('.sticky-add-to-cart__image-img');
        if (activeFirstUrl && stickyImg instanceof HTMLImageElement) {
          stickyImg.removeAttribute('srcset');
          stickyImg.src = activeFirstUrl;
        }
      }
    }
  }

  /**
   * Builds the `/cart/add.js` items payload for all selected components in the kit,
   * merging repeated variants and validating combined stock.
   * @param {number} [kitQuantity=1]
   * @param {Record<string, string>} [extraProperties={}]
   * @returns {{ ok: boolean, items: Array<{ id: number, quantity: number, properties: Record<string, string> }>, error: string }}
   */
  getCartItems(kitQuantity = 1, extraProperties = {}) {
    const hasSizes = this.dataset.kitHasSizes === 'true';
    const selectedSize = hasSizes ? this.#getSelectedSize() : null;
    if (hasSizes && (!selectedSize || !selectedSize.label)) {
      return {
        ok: false,
        items: [],
        error:
          this.dataset.selectSizeError || 'Seleziona una taglia prima di aggiungere al carrello.',
      };
    }

    const states = this.#getComponentStates();
    if (states.length === 0) {
      return { ok: false, items: [], error: this.dataset.soldOutText || 'Esaurito' };
    }

    const safeKitQty = Math.max(1, Number(kitQuantity) || 1);
    const validation = this.#validateCombinedStock(states, safeKitQty);
    if (!validation.ok) {
      const error = validation.firstStockError
        ? this.#formatStockError(validation.firstStockError)
        : this.dataset.soldOutText || 'Esaurito';
      return { ok: false, items: [], error };
    }

    const mergedById = new Map();
    const kitPropKey = this.dataset.kitPropertyLabel || 'Kit';
    const kitTitle = this.dataset.kitTitle || '';

    for (const state of states) {
      const numericId = Number(state.variantId);
      if (!Number.isFinite(numericId) || numericId <= 0) {
        return { ok: false, items: [], error: this.dataset.soldOutText || 'Esaurito' };
      }
      const prevQty = mergedById.get(numericId) || 0;
      mergedById.set(numericId, prevQty + state.qty * safeKitQty);
    }

    const properties = { ...extraProperties };
    if (kitTitle) {
      properties[kitPropKey] = kitTitle;
    }
    if (selectedSize?.label) {
      const sizePropKey = this.dataset.kitSizePropertyLabel || 'Taglia';
      properties[sizePropKey] = selectedSize.label;
    }

    const items = [];
    for (const [id, quantity] of mergedById.entries()) {
      items.push({ id, quantity, properties });
    }

    return { ok: true, items, error: '' };
  }
}

if (!customElements.get('ky-kit-builder')) {
  customElements.define('ky-kit-builder', KyKitBuilder);
}
