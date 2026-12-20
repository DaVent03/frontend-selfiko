/**
 * Selfiko Italia — Interactive Bundle Builder (<sf-bundle-builder>)
 * Allows shoppers to compose a customizable bundle (default 3 kits,
 * including multiple copies of the same kit) and add all items to cart
 * in one request via Shopify /cart/add.js.
 */

class SfBundleBuilder extends HTMLElement {
  #abortController = new AbortController();
  /** @type {Array<{id: string, title: string, price: number, image: string}>} */
  #selected = [];
  #maxItems = 3;
  #bundlePriceCents = 0;

  connectedCallback() {
    this.#abortController.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    this.#maxItems = Math.max(2, Number(this.dataset.bundleSize || 3));
    const configuredPrice = Number(this.dataset.bundlePrice || 0);
    this.#bundlePriceCents = configuredPrice > 0 ? Math.round(configuredPrice * 100) : 0;

    this.addEventListener(
      'click',
      (event) => {
        if (!(event.target instanceof Element)) return;

        const removeSlotBtn = event.target.closest('[data-sf-bundle-remove-slot]');
        if (removeSlotBtn instanceof HTMLButtonElement) {
          const idx = Number(removeSlotBtn.dataset.sfBundleRemoveSlot);
          if (!Number.isNaN(idx) && idx >= 0 && idx < this.#selected.length) {
            this.#selected.splice(idx, 1);
            this.#render();
          }
          return;
        }

        const decBtn = event.target.closest('[data-sf-bundle-dec]');
        if (decBtn instanceof HTMLButtonElement) {
          event.stopPropagation();
          const variantId = String(decBtn.dataset.sfBundleDec || '');
          const pos = this.#selected.findLastIndex((item) => item.id === variantId);
          if (pos !== -1) {
            this.#selected.splice(pos, 1);
            this.#render();
          }
          return;
        }

        const cardBtn = event.target.closest('[data-sf-bundle-card]');
        if (cardBtn instanceof HTMLElement) {
          if (this.#selected.length >= this.#maxItems) return;
          const id = String(cardBtn.dataset.variantId || '');
          if (!id) return;
          this.#selected.push({
            id,
            title: String(cardBtn.dataset.title || 'Kit Selfiko'),
            price: Number(cardBtn.dataset.price || 0),
            image: String(cardBtn.dataset.image || ''),
          });
          this.#render();
          return;
        }

        const clearBtn = event.target.closest('[data-sf-bundle-clear]');
        if (clearBtn instanceof HTMLButtonElement) {
          this.#selected = [];
          this.#render();
          return;
        }

        const submitBtn = event.target.closest('[data-sf-bundle-submit]');
        if (submitBtn instanceof HTMLButtonElement && !submitBtn.disabled) {
          this.#submitBundle(submitBtn);
        }
      },
      { signal }
    );

    this.#render();
  }

  disconnectedCallback() {
    this.#abortController.abort();
  }

  #formatMoney(cents) {
    return `${(Number(cents || 0) / 100).toFixed(2).replace('.', ',')} €`;
  }

  #render() {
    const counts = new Map();
    for (const item of this.#selected) {
      counts.set(item.id, (counts.get(item.id) || 0) + 1);
    }

    const full = this.#selected.length >= this.#maxItems;
    const sumCents = this.#selected.reduce((acc, item) => acc + item.price, 0);

    for (const card of this.querySelectorAll('[data-sf-bundle-card]')) {
      const id = String(card.getAttribute('data-variant-id') || '');
      const qty = counts.get(id) || 0;
      card.classList.toggle('is-selected', qty > 0);
      card.classList.toggle('is-locked', full && qty === 0);

      const badge = card.querySelector('[data-sf-bundle-qty]');
      if (badge instanceof HTMLElement) {
        badge.textContent = String(qty);
        badge.hidden = qty === 0;
      }

      const dec = card.querySelector('[data-sf-bundle-dec]');
      if (dec instanceof HTMLButtonElement) {
        dec.hidden = qty === 0;
      }
    }

    const countEl = this.querySelector('[data-sf-bundle-count]');
    if (countEl) {
      countEl.textContent = `${this.#selected.length} / ${this.#maxItems}`;
    }

    const totalEl = this.querySelector('[data-sf-bundle-total]');
    const compareEl = this.querySelector('[data-sf-bundle-compare]');
    if (totalEl) {
      if (this.#bundlePriceCents > 0) {
        totalEl.textContent = this.#formatMoney(this.#bundlePriceCents);
        if (compareEl) {
          if (sumCents > this.#bundlePriceCents) {
            compareEl.textContent = this.#formatMoney(sumCents);
            compareEl.hidden = false;
          } else {
            compareEl.hidden = true;
          }
        }
      } else {
        totalEl.textContent = this.#formatMoney(sumCents);
        if (compareEl) compareEl.hidden = true;
      }
    }

    const slots = this.querySelectorAll('[data-sf-bundle-slot]');
    slots.forEach((slotEl, idx) => {
      const item = this.#selected[idx];
      if (!item) {
        slotEl.classList.remove('is-filled');
        slotEl.innerHTML = `<span class="sf-bundle__slot-empty">${idx + 1}</span>`;
      } else {
        slotEl.classList.add('is-filled');
        slotEl.innerHTML = `
          ${item.image ? `<img src="${item.image}" alt="" class="sf-bundle__slot-img">` : ''}
          <span class="sf-bundle__slot-name">${item.title}</span>
          <button type="button" class="sf-bundle__slot-rm" data-sf-bundle-remove-slot="${idx}" aria-label="Rimuovi ${item.title}">×</button>
        `;
      }
    });

    const submitBtn = this.querySelector('[data-sf-bundle-submit]');
    if (submitBtn instanceof HTMLButtonElement) {
      const minItems = Math.min(2, this.#maxItems);
      const canSubmit = this.#selected.length >= minItems;
      submitBtn.disabled = !canSubmit;
      const missing = Math.max(0, minItems - this.#selected.length);
      const readyLabel = submitBtn.dataset.readyLabel || 'Aggiungi i kit al carrello';
      const pendingTpl = submitBtn.dataset.pendingLabel || 'Scegli almeno {n} kit';
      submitBtn.textContent = canSubmit ? readyLabel : pendingTpl.replace('{n}', String(missing));
    }

    const clearBtn = this.querySelector('[data-sf-bundle-clear]');
    if (clearBtn instanceof HTMLButtonElement) {
      clearBtn.hidden = this.#selected.length === 0;
    }
  }

  /**
   * Adds all selected bundle items to Shopify cart in a single request.
   * @param {HTMLButtonElement} submitBtn
   */
  async #submitBundle(submitBtn) {
    const grouped = new Map();
    for (const item of this.#selected) {
      grouped.set(item.id, (grouped.get(item.id) || 0) + 1);
    }

    const itemsPayload = Array.from(grouped.entries()).map(([id, quantity]) => ({
      id: Number(id) || id,
      quantity,
      properties: { _bundle: 'Tris Selfiko' },
    }));

    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = submitBtn.dataset.loadingLabel || 'Aggiunta in corso...';

    const statusEl = this.querySelector('[data-sf-bundle-status]');
    try {
      const response = await fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items: itemsPayload }),
      });

      if (!response.ok) {
        throw new Error('Impossibile aggiungere il bundle al carrello');
      }

      document.dispatchEvent(
        new CustomEvent('sf:bundle-added', {
          detail: { items: this.#selected.slice() },
        })
      );

      if (statusEl) {
        statusEl.textContent = submitBtn.dataset.addedLabel || 'Kit aggiunti al carrello.';
        statusEl.hidden = false;
      }

      // Open Horizon cart drawer if present on Shopify storefront
      const cartDrawer = document.querySelector('cart-drawer-component');
      if (cartDrawer && typeof cartDrawer.open === 'function') {
        cartDrawer.open();
      } else if (window.Shopify && !document.getElementById('sf-preview-cart-drawer')) {
        window.location.href = '/cart';
      }
    } catch (_err) {
      if (statusEl) {
        statusEl.textContent = 'Errore durante l’aggiunta al carrello. Riprova.';
        statusEl.hidden = false;
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  }
}

if (!customElements.get('sf-bundle-builder')) {
  customElements.define('sf-bundle-builder', SfBundleBuilder);
}
