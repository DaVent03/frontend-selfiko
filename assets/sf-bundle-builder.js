/**
 * Selfiko — Bundle Builder ("Crea il tuo Tris"):
 * Solves selfiko.com defect #3:
 * - Clicking anywhere on a kit card selects/adds it (no zoom lightbox collision).
 * - Visible character name, quantity stepper for duplicates, X / 3 counter.
 * - 3 live slot thumbnails with individual remove buttons.
 * - Single /cart/add.js multi-item submission + cart drawer refresh.
 */

class SfBundleBuilder extends HTMLElement {
  /** @type {AbortController | null} */
  #abortController = null;
  /** @type {Array<{ id: string, title: string, img: string, priceCents: number }>} */
  #selected = [];
  /** @type {number} */
  #requiredCount = 3;
  /** @type {number} */
  #bundlePriceCents = 5990;
  /** @type {boolean} */
  #submitting = false;

  connectedCallback() {
    this.#abortController?.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    this.#requiredCount = Number(this.dataset.requiredCount || 3);
    this.#bundlePriceCents = Number(this.dataset.bundlePriceCents || 5990);

    this.addEventListener('click', (event) => this.#handleClick(event), { signal });
    this.addEventListener('keydown', (event) => this.#handleKeydown(event), { signal });
    this.#render();
  }

  disconnectedCallback() {
    this.#abortController?.abort();
    this.#abortController = null;
  }

  /**
   * @param {MouseEvent} event
   */
  #handleClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const removeSlotBtn = target.closest('[data-sf-bundle-remove-index]');
    if (removeSlotBtn instanceof HTMLButtonElement) {
      const idx = Number(removeSlotBtn.dataset.sfBundleRemoveIndex);
      if (!Number.isNaN(idx) && idx >= 0 && idx < this.#selected.length) {
        this.#selected.splice(idx, 1);
        this.#render();
      }
      return;
    }

    const decBtn = target.closest('[data-sf-bundle-dec]');
    if (decBtn instanceof HTMLButtonElement) {
      const card = decBtn.closest('[data-sf-bundle-card]');
      if (card instanceof HTMLElement) {
        this.#removeOneById(card.dataset.variantId || '');
      }
      return;
    }

    const incBtn = target.closest('[data-sf-bundle-inc]');
    if (incBtn instanceof HTMLButtonElement) {
      const card = incBtn.closest('[data-sf-bundle-card]');
      if (card instanceof HTMLElement) {
        this.#addFromCard(card);
      }
      return;
    }

    const submitBtn = target.closest('[data-sf-bundle-submit]');
    if (submitBtn instanceof HTMLButtonElement) {
      this.#submitBundle();
      return;
    }

    const card = target.closest('[data-sf-bundle-card]');
    if (card instanceof HTMLElement) {
      this.#toggleCard(card);
    }
  }

  /**
   * @param {KeyboardEvent} event
   */
  #handleKeydown(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.closest('button, a, input, select, textarea')) return;

    const card = target.closest('[data-sf-bundle-card]');
    if (card instanceof HTMLElement) {
      if (event.key === ' ') event.preventDefault();
      this.#toggleCard(card);
    }
  }

  /**
   * @param {HTMLElement} card
   */
  #toggleCard(card) {
    const id = card.dataset.variantId || '';
    const count = this.#countById(id);
    if (count > 0 && this.#selected.length >= this.#requiredCount) {
      this.#removeOneById(id);
    } else if (count === 0) {
      this.#addFromCard(card);
    } else {
      this.#removeOneById(id);
    }
  }

  /**
   * @param {string} id
   * @returns {number}
   */
  #countById(id) {
    return this.#selected.filter((item) => item.id === id).length;
  }

  /**
   * @param {HTMLElement} card
   */
  #addFromCard(card) {
    if (this.#selected.length >= this.#requiredCount) {
      this.#announce(this.dataset.msgFull || 'Hai raggiunto 3 kit nel Tris', true);
      return;
    }

    const id = card.dataset.variantId || '';
    const title = card.dataset.title || '';
    const img = card.dataset.img || '';
    const priceCents = Number(card.dataset.priceCents || 2490);
    if (!id) return;

    this.#selected.push({ id, title, img, priceCents });
    this.#render();
  }

  /**
   * @param {string} id
   */
  #removeOneById(id) {
    const idx = this.#selected.findLastIndex((item) => item.id === id);
    if (idx !== -1) {
      this.#selected.splice(idx, 1);
      this.#render();
    }
  }

  #render() {
    const cards = this.querySelectorAll('[data-sf-bundle-card]');
    for (const card of cards) {
      if (!(card instanceof HTMLElement)) continue;
      const id = card.dataset.variantId || '';
      const qty = this.#countById(id);
      card.classList.toggle('is-selected', qty > 0);
      card.setAttribute('aria-pressed', String(qty > 0));

      const qtyBadge = card.querySelector('[data-sf-bundle-qty]');
      if (qtyBadge instanceof HTMLElement) {
        qtyBadge.textContent = String(qty);
        qtyBadge.hidden = qty === 0;
      }

      const controls = card.querySelector('[data-sf-bundle-stepper]');
      if (controls instanceof HTMLElement) {
        controls.hidden = qty === 0;
      }
    }

    const slots = this.querySelectorAll('[data-sf-bundle-slot]');
    slots.forEach((slotEl, index) => {
      if (!(slotEl instanceof HTMLElement)) return;
      const item = this.#selected[index];
      const emptyLabel = slotEl.dataset.emptyLabel || `Kit ${index + 1}`;
      if (item) {
        slotEl.classList.add('is-filled');
        slotEl.innerHTML = `
          <img src="${item.img}" alt="${this.#escapeHtml(item.title)}" class="sf-bundle__slot-img" width="48" height="48">
          <span class="sf-bundle__slot-name">${this.#escapeHtml(item.title)}</span>
          <button
            type="button"
            class="sf-bundle__slot-remove"
            data-sf-bundle-remove-index="${index}"
            aria-label="${this.#escapeHtml((this.dataset.msgRemove || 'Rimuovi') + ' ' + item.title)}"
          >&times;</button>
        `;
      } else {
        slotEl.classList.remove('is-filled');
        slotEl.innerHTML = `<span class="sf-bundle__slot-empty">${this.#escapeHtml(emptyLabel)}</span>`;
      }
    });

    const counterEl = this.querySelector('[data-sf-bundle-counter]');
    if (counterEl instanceof HTMLElement) {
      counterEl.textContent = `${this.#selected.length} / ${this.#requiredCount}`;
    }

    const progressEl = this.querySelector('[data-sf-bundle-progress]');
    if (progressEl instanceof HTMLElement) {
      const ratio = Math.min(1, Math.max(0, this.#selected.length / this.#requiredCount));
      progressEl.style.transform = `scaleX(${ratio})`;
    }

    const totalEl = this.querySelector('[data-sf-bundle-total]');
    const compareEl = this.querySelector('[data-sf-bundle-compare]');
    const rawSum = this.#selected.reduce((sum, item) => sum + item.priceCents, 0);

    if (totalEl instanceof HTMLElement) {
      const displayTotal = this.#selected.length === this.#requiredCount
        ? this.#bundlePriceCents
        : rawSum;
      totalEl.textContent = this.#formatEur(displayTotal);
    }

    if (compareEl instanceof HTMLElement) {
      if (this.#selected.length === this.#requiredCount && rawSum > this.#bundlePriceCents) {
        compareEl.textContent = this.#formatEur(rawSum);
        compareEl.hidden = false;
      } else {
        compareEl.hidden = true;
      }
    }

    const submitBtn = this.querySelector('[data-sf-bundle-submit]');
    if (submitBtn instanceof HTMLButtonElement) {
      submitBtn.disabled = this.#submitting || this.#selected.length !== this.#requiredCount;
    }
  }

  async #submitBundle() {
    if (this.#submitting || this.#selected.length !== this.#requiredCount) return;

    const isDemo = this.dataset.demoMode === 'true';
    if (isDemo) {
      this.#announce(this.dataset.msgDemo || 'Selettore pronto: collega i prodotti su Shopify per aggiungere al carrello', true);
      return;
    }

    this.#submitting = true;
    this.#render();
    this.#announce(this.dataset.msgAdding || 'Aggiunta del Tris al carrello in corso');

    try {
      const grouped = new Map();
      for (const item of this.#selected) {
        grouped.set(item.id, (grouped.get(item.id) || 0) + 1);
      }

      const items = Array.from(grouped.entries()).map(([id, quantity]) => ({
        id: Number(id),
        quantity,
        properties: { _sf_bundle: 'tris-3' },
      }));

      const addUrl = window.Theme?.routes?.cart_add_url || '/cart/add.js';
      const res = await fetch(addUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ items }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      await res.json();

      document.dispatchEvent(new CustomEvent('cart:refresh'));
      const cartDrawer = document.querySelector('cart-drawer-component');
      if (cartDrawer && typeof cartDrawer.open === 'function') {
        cartDrawer.open();
      } else {
        const themeDrawer = document.getElementById('cart-drawer');
        if (themeDrawer && typeof themeDrawer.open === 'function') {
          themeDrawer.open();
        }
      }

      this.#announce(this.dataset.msgAdded || 'Tris aggiunto al carrello');
      this.#selected = [];
    } catch (err) {
      console.warn('[sf-bundle-builder] Failed to add bundle:', err);
      this.#announce(this.dataset.msgError || 'Impossibile aggiungere il Tris, riprova', true);
    } finally {
      this.#submitting = false;
      this.#render();
    }
  }

  /**
   * @param {number} cents
   * @returns {string}
   */
  #formatEur(cents) {
    const euros = (cents / 100).toFixed(2).replace('.', ',');
    return `${euros} €`;
  }

  /**
   * @param {string} msg
   * @param {boolean} [isError]
   */
  #announce(msg, isError = false) {
    const status = this.querySelector('[data-sf-bundle-status]');
    if (status instanceof HTMLElement) {
      status.textContent = msg;
      status.classList.toggle('is-error', isError);
    }
  }

  /**
   * @param {string} str
   * @returns {string}
   */
  #escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

if (!customElements.get('sf-bundle-builder')) {
  customElements.define('sf-bundle-builder', SfBundleBuilder);
}
