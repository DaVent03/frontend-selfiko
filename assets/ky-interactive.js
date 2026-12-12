/**
 * Interactive Web Components for Knit your SELF homepage sections:
 * - <ky-project-finder>: 2-step project & skill recommender
 * - <ky-kit-guide>: asymmetric 3-step editorial guide synced with studio media
 * - <ky-shop-look>: hotspot lookbook with synced product panel
 * - <ky-social-stack>: Cromatico Crochet-inspired 7-card Spotlight Stack + native <dialog> lightbox
 */

import { CartLinesUpdateEvent, CartErrorEvent } from '@shopify/events';

const SKILL_DATASET_KEYS = {
  beginner: 'tipBeginner',
  base: 'tipBase',
  expert: 'tipExpert',
};

const STACK_REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

if (!customElements.get('ky-project-finder')) {
  class KyProjectFinder extends HTMLElement {
    /** @type {AbortController | null} */
    #abortController = null;
    /** @type {string} */
    #activeProject = '';
    /** @type {string} */
    #activeSkill = 'beginner';

    /** @type {boolean} */
    #hasMounted = false;

    connectedCallback() {
      this.#abortController?.abort();
      this.#abortController = new AbortController();
      const { signal } = this.#abortController;

      const projectButtons = this.#projectButtons;
      const skillButtons = this.#skillButtons;

      const initialProjectBtn =
        projectButtons.find((btn) => btn.getAttribute('aria-pressed') === 'true') || projectButtons[0];
      const initialSkillBtn =
        skillButtons.find((btn) => btn.getAttribute('aria-pressed') === 'true') || skillButtons[0];

      if (initialProjectBtn?.dataset.kyProject) {
        this.#activeProject = initialProjectBtn.dataset.kyProject;
      }
      if (initialSkillBtn?.dataset.kySkill) {
        this.#activeSkill = initialSkillBtn.dataset.kySkill;
      }

      this.#sync(false);
      this.#hasMounted = true;

      this.addEventListener(
        'click',
        (event) => {
          if (!(event.target instanceof Element)) return;

          const projectBtn = event.target.closest('[data-ky-finder-btn]');
          if (projectBtn instanceof HTMLButtonElement && this.contains(projectBtn)) {
            const projectKey = projectBtn.dataset.kyProject || '';
            if (projectKey && projectKey !== this.#activeProject) {
              this.#activeProject = projectKey;
              this.#sync(this.#hasMounted);
            }
            return;
          }

          const skillBtn = event.target.closest('[data-ky-skill-btn]');
          if (skillBtn instanceof HTMLButtonElement && this.contains(skillBtn)) {
            const skillKey = skillBtn.dataset.kySkill || 'beginner';
            if (skillKey !== this.#activeSkill) {
              this.#activeSkill = skillKey;
              this.#sync(this.#hasMounted);
            }
          }
        },
        { signal }
      );
    }

    disconnectedCallback() {
      this.#abortController?.abort();
      this.#abortController = null;
    }

    /** @returns {HTMLButtonElement[]} */
    get #projectButtons() {
      return Array.from(this.querySelectorAll('[data-ky-finder-btn]')).filter(
        (el) => el instanceof HTMLButtonElement
      );
    }

    /** @returns {HTMLButtonElement[]} */
    get #skillButtons() {
      return Array.from(this.querySelectorAll('[data-ky-skill-btn]')).filter(
        (el) => el instanceof HTMLButtonElement
      );
    }

    /**
     * @param {boolean} [animate=false]
     */
    #sync(animate = false) {
      const projectButtons = this.#projectButtons;
      const skillButtons = this.#skillButtons;
      const panels = Array.from(this.querySelectorAll('[data-ky-finder-panel]'));
      const tipEl = this.querySelector('[data-ky-finder-tip]');
      const ctaEl = this.querySelector('[data-ky-finder-cta]');
      const ctaLabelEl = this.querySelector('[data-ky-finder-cta-label]');

      let activeBtn = null;
      /** @type {HTMLElement | null} */
      let activePanel = null;

      for (const btn of projectButtons) {
        const isActive = btn.dataset.kyProject === this.#activeProject;
        btn.setAttribute('aria-pressed', String(isActive));
        btn.classList.toggle('is-active', isActive);
        if (isActive) activeBtn = btn;
      }

      for (const btn of skillButtons) {
        const isActive = btn.dataset.kySkill === this.#activeSkill;
        btn.setAttribute('aria-pressed', String(isActive));
        btn.classList.toggle('is-active', isActive);
      }

      for (const panel of panels) {
        if (!(panel instanceof HTMLElement)) continue;
        const isMatch = panel.dataset.kyFinderPanel === this.#activeProject;
        panel.hidden = !isMatch;
        panel.classList.toggle('is-active', isMatch);
        if (isMatch) activePanel = panel;
      }

      if (animate && !STACK_REDUCED_MOTION.matches && activePanel) {
        const cards = activePanel.querySelectorAll('.ky-finder-card');
        cards.forEach((card, index) => {
          if (typeof card.animate !== 'function') return;
          card.animate(
            [
              { opacity: 0, transform: 'translate3d(0, 14px, 0) scale(0.97)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
            ],
            {
              duration: 360,
              delay: Math.min(index * 50, 200),
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both',
            }
          );
        });
      }

      if (activeBtn) {
        if (tipEl instanceof HTMLElement) {
          const tipKey = SKILL_DATASET_KEYS[this.#activeSkill] || 'tipBeginner';
          const tipText = activeBtn.dataset[tipKey] || activeBtn.dataset.tipBeginner || '';
          if (tipText) {
            tipEl.textContent = tipText;
            if (animate && !STACK_REDUCED_MOTION.matches && typeof tipEl.animate === 'function') {
              tipEl.animate(
                [{ opacity: 0.35, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }],
                { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
              );
            }
          }
        }

        if (ctaEl instanceof HTMLAnchorElement) {
          const url = activeBtn.dataset.kyCtaUrl;
          const label = activeBtn.dataset.kyCtaLabel;
          if (url) ctaEl.href = url;
          if (label) {
            if (ctaLabelEl instanceof HTMLElement) {
              ctaLabelEl.textContent = label;
            } else {
              ctaEl.textContent = label;
            }
          }
        }
      }
    }
  }

  customElements.define('ky-project-finder', KyProjectFinder);
}

if (!customElements.get('ky-shop-look')) {
  class KyShopLook extends HTMLElement {
    /** @type {AbortController | null} */
    #abortController = null;
    /** @type {AbortController | null} */
    #addAbortController = null;
    /** @type {string} */
    #activeHotspot = '';
    /** @type {boolean} */
    #addingAll = false;
    /** @type {number | null} */
    #resetTimeout = null;

    connectedCallback() {
      this.#abortController?.abort();
      this.#abortController = new AbortController();
      const { signal } = this.#abortController;

      const buttons = this.#hotspotButtons;
      const initialBtn =
        buttons.find((btn) => btn.getAttribute('aria-pressed') === 'true' || btn.classList.contains('is-active')) ||
        buttons[0];

      if (initialBtn?.dataset.kyHotspot) {
        this.#activeHotspot = initialBtn.dataset.kyHotspot;
      }

      this.#sync(false);

      this.addEventListener(
        'click',
        (event) => {
          if (!(event.target instanceof Element)) return;

          const addAllBtn = event.target.closest('[data-ky-look-add-all]');
          if (addAllBtn instanceof HTMLButtonElement && this.contains(addAllBtn)) {
            this.#handleAddAll(addAllBtn);
            return;
          }

          const addOneBtn = event.target.closest('[data-ky-look-add-one]');
          if (addOneBtn instanceof HTMLButtonElement && this.contains(addOneBtn)) {
            this.#handleAddOne(addOneBtn);
            return;
          }

          const btn = event.target.closest('[data-ky-hotspot-btn]');
          if (btn instanceof HTMLButtonElement && this.contains(btn)) {
            const key = btn.dataset.kyHotspot || '';
            if (key) {
              this.#activeHotspot = key;
              this.#sync(true);
            }
            return;
          }

          const item = event.target.closest('[data-ky-look-item]');
          if (item instanceof HTMLElement && this.contains(item)) {
            const key = item.dataset.kyLookItem || '';
            if (key && key !== this.#activeHotspot) {
              this.#activeHotspot = key;
              this.#sync(false);
            }
          }
        },
        { signal }
      );

      this.addEventListener(
        'focusin',
        (event) => {
          if (!(event.target instanceof Element)) return;
          const btn = event.target.closest('[data-ky-hotspot-btn]');
          if (btn instanceof HTMLButtonElement && this.contains(btn)) {
            const key = btn.dataset.kyHotspot || '';
            if (key && key !== this.#activeHotspot) {
              this.#activeHotspot = key;
              this.#sync(false);
            }
            return;
          }

          const item = event.target.closest('[data-ky-look-item]');
          if (item instanceof HTMLElement && this.contains(item)) {
            const key = item.dataset.kyLookItem || '';
            if (key && key !== this.#activeHotspot) {
              this.#activeHotspot = key;
              this.#sync(false);
            }
          }
        },
        { signal }
      );
    }

    disconnectedCallback() {
      this.#abortController?.abort();
      this.#abortController = null;
      this.#addAbortController?.abort();
      this.#addAbortController = null;
      if (this.#resetTimeout !== null) {
        window.clearTimeout(this.#resetTimeout);
        this.#resetTimeout = null;
      }
    }

    /** @returns {HTMLButtonElement[]} */
    get #hotspotButtons() {
      return Array.from(this.querySelectorAll('[data-ky-hotspot-btn]')).filter(
        (el) => el instanceof HTMLButtonElement
      );
    }

    /**
     * @param {boolean} [scrollOnMobile=false]
     */
    #sync(scrollOnMobile = false) {
      const buttons = this.#hotspotButtons;
      const items = Array.from(this.querySelectorAll('[data-ky-look-item]'));
      const counterEl = this.querySelector('[data-ky-look-counter]');

      let activeIndex = 0;

      buttons.forEach((btn, idx) => {
        const isActive = btn.dataset.kyHotspot === this.#activeHotspot;
        btn.setAttribute('aria-pressed', String(isActive));
        btn.classList.toggle('is-active', isActive);
        if (isActive) activeIndex = idx;
      });

      let activeItem = null;
      for (const item of items) {
        if (!(item instanceof HTMLElement)) continue;
        const isMatch = item.dataset.kyLookItem === this.#activeHotspot;
        item.classList.toggle('is-active', isMatch);
        if (isMatch) activeItem = item;
      }

      if (scrollOnMobile && activeItem && window.matchMedia('(max-width: 989px)').matches) {
        activeItem.scrollIntoView({
          behavior: STACK_REDUCED_MOTION.matches ? 'auto' : 'smooth',
          block: 'nearest',
        });
      }

      if (counterEl instanceof HTMLElement && buttons.length > 0) {
        counterEl.textContent = `${activeIndex + 1} / ${buttons.length}`;
      }
    }

    /**
     * Adds a single look ingredient's specific color variant to cart and opens cart drawer.
     * @param {HTMLButtonElement} button
     */
    async #handleAddOne(button) {
      const variantId = Number.parseInt(button.dataset.variantId || '', 10);
      const qty = Math.max(1, Number.parseInt(button.dataset.quantity || '1', 10) || 1);
      if (!Number.isFinite(variantId) || variantId <= 0) return;

      const labelEl = button.querySelector('[data-ky-look-add-one-label]');
      await this.#addItemsToCart(button, [{ id: variantId, quantity: qty }], labelEl);
    }

    /**
     * Adds all available look ingredients to the cart in one request and opens cart drawer.
     * @param {HTMLButtonElement} button
     */
    async #handleAddAll(button) {
      const items = Array.from(
        this.querySelectorAll('[data-ky-look-item][data-variant-id][data-available="true"]')
      )
        .filter((el) => el instanceof HTMLElement)
        .map((el) => {
          const variantId = Number.parseInt(el.dataset.variantId || '', 10);
          const qty = Math.max(1, Number.parseInt(el.dataset.quantity || '1', 10) || 1);
          return Number.isFinite(variantId) && variantId > 0 ? { id: variantId, quantity: qty } : null;
        })
        .filter((item) => item !== null);

      if (!items.length) return;

      const labelEl = button.querySelector('[data-ky-look-add-all-label]');
      await this.#addItemsToCart(button, items, labelEl);
    }

    /**
     * Shared cart addition helper for single variant or full look bundle.
     * @param {HTMLButtonElement} button
     * @param {{ id: number, quantity: number }[]} items
     * @param {Element | null} labelEl
     */
    async #addItemsToCart(button, items, labelEl) {
      if (this.#addingAll || !items.length) return;

      this.#addingAll = true;
      this.#addAbortController?.abort();
      this.#addAbortController = new AbortController();
      const { signal } = this.#addAbortController;

      if (this.#resetTimeout !== null) {
        window.clearTimeout(this.#resetTimeout);
        this.#resetTimeout = null;
      }

      const statusEl = this.querySelector('[data-ky-look-status]');
      const bundleBtn = this.querySelector('[data-ky-look-add-all]');
      const defaultLabel = button.dataset.defaultLabel || "Aggiungi";
      const loadingLabel = button.dataset.loadingLabel || 'Aggiunta in corso...';
      const addedLabel = button.dataset.addedLabel || 'Aggiunto ✓';
      const errorAddLabel =
        button.dataset.errorAdd ||
        (bundleBtn instanceof HTMLElement ? bundleBtn.dataset.errorAdd : '') ||
        'Impossibile aggiungere i prodotti al carrello.';
      const errorNetworkLabel =
        button.dataset.errorNetwork ||
        (bundleBtn instanceof HTMLElement ? bundleBtn.dataset.errorNetwork : '') ||
        'Errore di rete durante l’aggiunta al carrello.';

      const setBtnLabel = (text) => {
        if (labelEl instanceof HTMLElement) {
          labelEl.textContent = text;
        } else {
          button.textContent = text;
        }
      };

      const setStatus = (message, visible = true) => {
        if (!(statusEl instanceof HTMLElement)) return;
        statusEl.textContent = message;
        statusEl.hidden = !visible || !message;
      };

      button.disabled = true;
      setBtnLabel(loadingLabel);
      setStatus('', false);

      const sectionIds = [];
      for (const comp of document.querySelectorAll('cart-items-component')) {
        if (comp instanceof HTMLElement && comp.dataset.sectionId) {
          sectionIds.push(comp.dataset.sectionId);
        }
      }

      const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
      const deferred = CartLinesUpdateEvent.createPromise();

      this.dispatchEvent(
        new CartLinesUpdateEvent({
          action: 'add',
          context: 'product',
          lines: items.map((item) => ({
            merchandiseId: String(item.id),
            quantity: item.quantity,
          })),
          promise: deferred.promise,
        })
      );

      const cartAddUrl = window.Theme?.routes?.cart_add_url || '/cart/add.js';
      const endpoint = cartAddUrl.endsWith('.js') ? cartAddUrl : `${cartAddUrl}.js`;

      try {
        const addRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            items,
            sections: sectionIds.join(','),
          }),
          signal,
        });

        const addData = await addRes.json().catch(() => ({}));

        if (!addRes.ok || addData?.status) {
          const errorMessage = addData?.description || addData?.message || errorAddLabel;
          this.dispatchEvent(
            new CartErrorEvent({
              error: errorMessage,
              code: 'INVALID',
              detail: {
                description: addData?.description,
                errors: addData?.errors,
              },
            })
          );

          try {
            const cartRes = await fetch('/cart.js', { headers: { Accept: 'application/json' }, signal });
            if (cartRes.ok) {
              const ajaxCart = await cartRes.json();
              deferred.resolve({
                cart: CartLinesUpdateEvent.createCartFromAjaxResponse(ajaxCart),
                detail: {
                  didError: true,
                  items: ajaxCart.items,
                  source: 'ky-shop-look',
                  itemCount: totalQty,
                },
              });
            } else {
              deferred.reject(new Error(errorMessage));
            }
          } catch (err) {
            deferred.reject(err);
          }

          setBtnLabel(defaultLabel);
          setStatus(errorMessage, true);
          return;
        }

        const cartRes = await fetch('/cart.js', { headers: { Accept: 'application/json' }, signal });
        if (!cartRes.ok) throw new Error('Cart fetch failed');
        const ajaxCart = await cartRes.json();

        deferred.resolve({
          cart: CartLinesUpdateEvent.createCartFromAjaxResponse(ajaxCart),
          detail: {
            items: ajaxCart.items,
            source: 'ky-shop-look',
            itemCount: totalQty,
            sections: addData?.sections,
            didError: false,
          },
        });

        setBtnLabel(addedLabel);
        this.#resetTimeout = window.setTimeout(() => {
          setBtnLabel(defaultLabel);
          this.#resetTimeout = null;
        }, 1400);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          deferred.reject(err);
          this.dispatchEvent(
            new CartErrorEvent({
              error: err?.message || errorNetworkLabel,
              code: 'SERVICE_UNAVAILABLE',
            })
          );
          setBtnLabel(defaultLabel);
          setStatus(errorNetworkLabel, true);
        }
      } finally {
        this.#addingAll = false;
        button.disabled = false;
      }
    }
  }

  customElements.define('ky-shop-look', KyShopLook);
}

if (!customElements.get('ky-social-stack')) {
  class KySocialStack extends HTMLElement {
    /** @type {AbortController | null} */
    #abortController = null;
    /** @type {IntersectionObserver | null} */
    #observer = null;
    /** @type {number | null} */
    #timerId = null;
    /** @type {number} */
    #activeIndex = 0;
    /** @type {number} */
    #position = 0;
    /** @type {number} */
    #targetPosition = 0;
    /** @type {number | null} */
    #rafId = null;
    /** @type {number} */
    #lastRafTime = 0;
    /** @type {boolean} */
    #isIntersecting = false;
    /** @type {boolean} */
    #isHoveredOrFocused = false;
    /** @type {boolean} */
    #isDragging = false;
    /** @type {boolean} */
    #dragLocked = false;
    /** @type {number | null} */
    #activePointerId = null;
    /** @type {number} */
    #dragStartX = 0;
    /** @type {number} */
    #dragStartY = 0;
    /** @type {number} */
    #dragStartPos = 0;
    /** @type {number} */
    #lastMoveTime = 0;
    /** @type {number} */
    #velocity = 0;
    /** @type {boolean} */
    #didSwipe = false;

    connectedCallback() {
      this.#abortController?.abort();
      this.#abortController = new AbortController();
      const { signal } = this.#abortController;

      const cards = this.#cards;
      if (!cards.length) return;

      const mid = Math.floor(cards.length / 2);
      this.#activeIndex = mid;
      this.#position = mid;
      this.#targetPosition = mid;
      this.#renderPosition(this.#position, true);

      if ('IntersectionObserver' in window) {
        this.#observer = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            this.#isIntersecting = Boolean(entry && entry.isIntersecting);
            this.#syncMedia();
            this.#syncAutoplay();
          },
          { threshold: 0.25 }
        );
        this.#observer.observe(this);
      } else {
        this.#isIntersecting = true;
      }

      this.addEventListener(
        'click',
        (event) => {
          if (!(event.target instanceof Element)) return;

          if (this.#didSwipe) {
            this.#didSwipe = false;
            return;
          }

          const prevBtn = event.target.closest('[data-ky-stack-prev]');
          if (prevBtn instanceof HTMLButtonElement) {
            this.#step(-1);
            return;
          }

          const nextBtn = event.target.closest('[data-ky-stack-next]');
          if (nextBtn instanceof HTMLButtonElement) {
            this.#step(1);
            return;
          }

          const dotBtn = event.target.closest('[data-ky-stack-dot]');
          if (dotBtn instanceof HTMLButtonElement) {
            const idx = Number.parseInt(dotBtn.dataset.kyStackDot || '0', 10);
            if (!Number.isNaN(idx)) {
              this.#goTo(idx);
            }
            return;
          }

          const cardBtn = event.target.closest('[data-ky-stack-card]');
          if (cardBtn instanceof HTMLButtonElement && this.contains(cardBtn)) {
            const idx = this.#cards.indexOf(cardBtn);
            if (idx === -1) return;
            if (event instanceof MouseEvent && event.detail > 0) {
              cardBtn.blur();
            }
            if (idx !== this.#activeIndex) {
              this.#goTo(idx);
            } else {
              this.#openDialog(idx);
            }
            return;
          }

          const lbPrev = event.target.closest('[data-ky-lb-prev]');
          if (lbPrev instanceof HTMLButtonElement) {
            this.#step(-1);
            if (this.#dialog?.open) this.#populateDialog(this.#activeIndex);
            return;
          }

          const lbNext = event.target.closest('[data-ky-lb-next]');
          if (lbNext instanceof HTMLButtonElement) {
            this.#step(1);
            if (this.#dialog?.open) this.#populateDialog(this.#activeIndex);
            return;
          }

          const lbClose = event.target.closest('[data-ky-lb-close]');
          if (lbClose instanceof HTMLButtonElement) {
            this.#dialog?.close();
          }
        },
        { signal }
      );

      this.addEventListener(
        'keydown',
        (event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          const dir = event.key === 'ArrowRight' ? 1 : -1;
          this.#step(dir);
          if (this.#dialog?.open) {
            this.#populateDialog(this.#activeIndex);
          }
        },
        { signal }
      );

      const stage = this.querySelector('[data-ky-stack-stage]');
      if (stage instanceof HTMLElement) {
        stage.addEventListener(
          'pointerdown',
          (e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            if (
              e.target instanceof Element &&
              e.target.closest('[data-ky-stack-prev], [data-ky-stack-next]')
            ) {
              return;
            }
            this.#activePointerId = e.pointerId;
            this.#isDragging = true;
            this.#dragLocked = false;
            this.#didSwipe = false;
            this.#dragStartX = e.clientX;
            this.#dragStartY = e.clientY;
            this.#dragStartPos = this.#position;
            this.#velocity = 0;
            this.#lastMoveTime = performance.now();
            this.#cancelAnimation();
            this.#clearAutoplay();
          },
          { signal }
        );

        stage.addEventListener(
          'pointermove',
          (e) => {
            if (!this.#isDragging || e.pointerId !== this.#activePointerId) return;
            const dx = e.clientX - this.#dragStartX;
            const dy = e.clientY - this.#dragStartY;

            if (!this.#dragLocked) {
              if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
                this.#isDragging = false;
                this.#activePointerId = null;
                return;
              }
              if (Math.abs(dx) < 7) return;
              this.#dragLocked = true;
              this.#didSwipe = true;
              stage.classList.add('is-dragging');
              try {
                stage.setPointerCapture(e.pointerId);
              } catch {
                // Ignore synthetic events where pointerId cannot be captured
              }
            }

            if (this.#dragLocked && e.cancelable) {
              e.preventDefault();
            }

            const now = performance.now();
            const dt = Math.max(0.008, (now - this.#lastMoveTime) / 1000);
            const stepPx = this.#getStepWidth(stage);
            const nextPos = this.#dragStartPos - dx / stepPx;
            const instVel = (nextPos - this.#position) / dt;
            this.#velocity = this.#velocity * 0.55 + instVel * 0.45;
            this.#lastMoveTime = now;
            this.#position = nextPos;
            this.#renderPosition(this.#position, false);
          },
          { signal }
        );

        const finishDrag = (e) => {
          if (!this.#isDragging || (e && e.pointerId !== this.#activePointerId)) return;
          const wasLocked = this.#dragLocked;
          this.#isDragging = false;
          this.#dragLocked = false;
          this.#activePointerId = null;
          stage.classList.remove('is-dragging');

          if (e && stage.hasPointerCapture?.(e.pointerId)) {
            try {
              stage.releasePointerCapture(e.pointerId);
            } catch {
              // Ignore release errors
            }
          }

          if (wasLocked) {
            const idleMs = performance.now() - this.#lastMoveTime;
            const effectiveVel = idleMs > 90 ? 0 : this.#velocity;
            const momentum = Math.max(-2.1, Math.min(2.1, effectiveVel * 0.14));
            const snapTarget = Math.round(this.#position + momentum);
            this.#animateToPosition(snapTarget);
            window.setTimeout(() => {
              this.#didSwipe = false;
            }, 60);
          }

          this.#syncAutoplay();
        };

        stage.addEventListener('pointerup', finishDrag, { signal });
        stage.addEventListener('pointercancel', finishDrag, { signal });
      }

      const pause = () => {
        this.#isHoveredOrFocused = true;
        this.#syncAutoplay();
      };
      const resume = (e) => {
        if (e instanceof FocusEvent && e.relatedTarget instanceof Node && this.contains(e.relatedTarget)) {
          return;
        }
        this.#isHoveredOrFocused = false;
        this.#syncAutoplay();
      };

      this.addEventListener('pointerenter', pause, { signal });
      this.addEventListener('pointerleave', resume, { signal });
      this.addEventListener('focusin', pause, { signal });
      this.addEventListener('focusout', resume, { signal });

      const dialog = this.#dialog;
      if (dialog) {
        dialog.addEventListener(
          'click',
          (event) => {
            if (event.target === dialog) {
              dialog.close();
            }
          },
          { signal }
        );
        dialog.addEventListener(
          'close',
          () => {
            const mediaHost = dialog.querySelector('[data-ky-lb-media]');
            if (mediaHost instanceof HTMLElement) {
              const vid = mediaHost.querySelector('video');
              if (vid instanceof HTMLVideoElement) vid.pause();
            }
            this.#syncMedia();
            this.#syncAutoplay();
          },
          { signal }
        );
      }

      document.addEventListener(
        'visibilitychange',
        () => {
          this.#syncMedia();
          this.#syncAutoplay();
        },
        { signal }
      );
    }

    disconnectedCallback() {
      this.#clearAutoplay();
      this.#cancelAnimation();
      this.#observer?.disconnect();
      this.#observer = null;
      this.#abortController?.abort();
      this.#abortController = null;
    }

    /** @returns {HTMLButtonElement[]} */
    get #cards() {
      return Array.from(this.querySelectorAll('[data-ky-stack-card]')).filter(
        (el) => el instanceof HTMLButtonElement
      );
    }

    /** @returns {HTMLDialogElement | null} */
    get #dialog() {
      const el = this.querySelector('[data-ky-social-dialog]');
      return el instanceof HTMLDialogElement ? el : null;
    }

    /**
     * Resolves the rendered horizontal step per card in pixels matching CSS `--ky-step`.
     * @param {HTMLElement} stage
     * @returns {number}
     */
    #getStepWidth(stage) {
      const vw = stage.ownerDocument.defaultView?.innerWidth || 1200;
      return Math.min(162, Math.max(128, vw * 0.122));
    }

    #cancelAnimation() {
      if (this.#rafId !== null) {
        window.cancelAnimationFrame(this.#rafId);
        this.#rafId = null;
      }
    }

    /** @param {number} delta */
    #step(delta) {
      const len = this.#cards.length;
      if (!len) return;
      this.#animateToPosition(Math.round(this.#position) + delta);
    }

    /** @param {number} idx */
    #goTo(idx) {
      const len = this.#cards.length;
      if (!len) return;
      const baseInt = Math.round(this.#position);
      const currentWrapped = ((baseInt % len) + len) % len;
      const targetWrapped = ((idx % len) + len) % len;
      let delta = targetWrapped - currentWrapped;
      const half = len / 2;
      if (delta > half) delta -= len;
      if (delta < -half) delta += len;
      this.#animateToPosition(baseInt + delta);
    }

    /** @param {number} targetPos */
    #animateToPosition(targetPos) {
      this.#targetPosition = targetPos;
      if (STACK_REDUCED_MOTION.matches) {
        this.#cancelAnimation();
        this.#position = targetPos;
        this.#renderPosition(this.#position, true);
        return;
      }

      if (this.#rafId !== null) return;
      this.#lastRafTime = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(0.004, (now - this.#lastRafTime) / 1000));
        this.#lastRafTime = now;
        const factor = 1 - Math.exp(-dt * 13);
        const diff = this.#targetPosition - this.#position;

        if (Math.abs(diff) > 0.002) {
          this.#position += diff * factor;
          this.#renderPosition(this.#position, false);
          this.#rafId = window.requestAnimationFrame(tick);
        } else {
          this.#position = this.#targetPosition;
          this.#rafId = null;
          this.#renderPosition(this.#position, true);
        }
      };
      this.#rafId = window.requestAnimationFrame(tick);
    }

    /**
     * Renders continuous floating-point circular coverflow positions for every card.
     * @param {number} pos
     * @param {boolean} [forceMediaSync=false]
     */
    #renderPosition(pos, forceMediaSync = false) {
      const cards = this.#cards;
      const len = cards.length;
      if (!len) return;
      const half = len / 2;
      const prevActive = this.#activeIndex;
      const nextActive = ((Math.round(pos) % len) + len) % len;
      this.#activeIndex = nextActive;

      cards.forEach((card, i) => {
        let delta = i - pos;
        if (len > 1) {
          delta = ((((delta % len) + len) + half) % len) - half;
        }
        const absDelta = Math.abs(delta);
        let state = 'hidden';
        if (absDelta < 0.45) state = 'center';
        else if (absDelta <= 2.3) state = 'side';
        else if (absDelta <= 3.35) state = 'outer';

        const baseOpacity = Math.max(0, 1 - absDelta * 0.12);
        const edgeFade = Math.min(1, Math.max(0, (3.4 - absDelta) * 2.5));
        const finalOpacity = absDelta >= 3.4 ? 0 : baseOpacity * edgeFade;

        card.style.setProperty('--ky-offset', delta.toFixed(4));
        card.style.setProperty('--ky-abs', absDelta.toFixed(4));
        card.style.opacity = finalOpacity.toFixed(3);
        card.style.zIndex = String(Math.max(1, Math.round(50 - absDelta * 12)));
        card.dataset.stackState = state;
        card.setAttribute('aria-current', i === nextActive ? 'true' : 'false');
        card.tabIndex = absDelta <= 3 ? 0 : -1;
      });

      const dots = Array.from(this.querySelectorAll('[data-ky-stack-dot]'));
      dots.forEach((dot, i) => {
        if (!(dot instanceof HTMLElement)) return;
        const isActive = i === nextActive;
        dot.classList.toggle('is-active', isActive);
        dot.setAttribute('aria-current', isActive ? 'true' : 'false');
      });

      if (forceMediaSync || nextActive !== prevActive) {
        this.#syncMedia();
      }
    }

    #syncMedia() {
      const cards = this.#cards;
      const shouldPlay =
        this.#isIntersecting &&
        !document.hidden &&
        !STACK_REDUCED_MOTION.matches &&
        !(this.#dialog?.open);

      cards.forEach((card, i) => {
        const video = card.querySelector('video[data-ky-stack-video]');
        if (!(video instanceof HTMLVideoElement)) return;

        if (shouldPlay && i === this.#activeIndex) {
          if (video.preload === 'none') video.preload = 'auto';
          card.classList.add('is-playing');
          const p = video.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } else {
          video.pause();
          card.classList.remove('is-playing');
        }
      });
    }

    #syncAutoplay() {
      this.#clearAutoplay();
      if (
        STACK_REDUCED_MOTION.matches ||
        !this.#isIntersecting ||
        this.#isHoveredOrFocused ||
        document.hidden ||
        this.#dialog?.open ||
        this.#cards.length < 2
      ) {
        return;
      }

      this.#timerId = window.setInterval(() => {
        this.#step(1);
      }, 5500);
    }

    #clearAutoplay() {
      if (this.#timerId !== null) {
        window.clearInterval(this.#timerId);
        this.#timerId = null;
      }
    }

    /** @param {number} idx */
    #openDialog(idx) {
      const dialog = this.#dialog;
      if (!dialog) return;
      this.#populateDialog(idx);
      dialog.showModal();
      this.#syncMedia();
      this.#syncAutoplay();
    }

    /** @param {number} idx */
    #populateDialog(idx) {
      const dialog = this.#dialog;
      const card = this.#cards[idx];
      if (!dialog || !card) return;

      const mediaHost = dialog.querySelector('[data-ky-lb-media]');
      const creatorEl = dialog.querySelector('[data-ky-lb-creator]');
      const badgeEl = dialog.querySelector('[data-ky-lb-badge]');
      const captionEl = dialog.querySelector('[data-ky-lb-caption]');
      const igLinkEl = dialog.querySelector('[data-ky-lb-ig-link]');
      const productWrap = dialog.querySelector('[data-ky-lb-product]');
      const productImg = dialog.querySelector('[data-ky-lb-product-img]');
      const productTitle = dialog.querySelector('[data-ky-lb-product-title]');
      const productPrice = dialog.querySelector('[data-ky-lb-product-price]');

      if (mediaHost instanceof HTMLElement) {
        mediaHost.textContent = '';
        const videoSrc = card.dataset.videoSrc || '';
        const poster = card.dataset.poster || '';

        if (videoSrc && !STACK_REDUCED_MOTION.matches) {
          const vid = document.createElement('video');
          vid.src = videoSrc;
          if (poster) vid.poster = poster;
          vid.controls = true;
          vid.autoplay = true;
          vid.loop = true;
          vid.muted = true;
          vid.playsInline = true;
          vid.className = 'ky-lb__asset';
          mediaHost.appendChild(vid);
        } else if (poster) {
          const img = document.createElement('img');
          img.src = poster;
          img.alt = card.dataset.caption || '@knit_your_self';
          img.className = 'ky-lb__asset';
          mediaHost.appendChild(img);
        }
      }

      if (creatorEl instanceof HTMLElement) {
        creatorEl.textContent = card.dataset.creator || '@knit_your_self';
      }
      if (badgeEl instanceof HTMLElement) {
        const badge = card.dataset.badge || '';
        badgeEl.textContent = badge;
        badgeEl.hidden = !badge;
      }
      if (captionEl instanceof HTMLElement) {
        captionEl.textContent = card.dataset.caption || '';
      }
      if (igLinkEl instanceof HTMLAnchorElement) {
        igLinkEl.href = card.dataset.postUrl || 'https://www.instagram.com/knit_your_self';
      }

      if (productWrap instanceof HTMLAnchorElement) {
        const prodUrl = card.dataset.productUrl || '';
        const prodTitle = card.dataset.productTitle || '';
        const prodPrice = card.dataset.productPrice || '';
        const prodImg = card.dataset.productImg || '';

        productWrap.hidden = !prodUrl;
        if (prodUrl) {
          productWrap.href = prodUrl;
          if (productTitle instanceof HTMLElement) productTitle.textContent = prodTitle;
          if (productPrice instanceof HTMLElement) productPrice.textContent = prodPrice;
          if (productImg instanceof HTMLImageElement) {
            productImg.src = prodImg;
            productImg.alt = prodTitle;
            productImg.hidden = !prodImg;
          }
        }
      }
    }
  }

  customElements.define('ky-social-stack', KySocialStack);
}

if (!customElements.get('ky-kit-guide')) {
  class KyKitGuide extends HTMLElement {
    /** @type {AbortController | null} */
    #abortController = null;
    /** @type {number} */
    #activeIndex = 0;

    connectedCallback() {
      this.#abortController?.abort();
      this.#abortController = new AbortController();
      const { signal } = this.#abortController;

      const steps = this.#steps;
      const initialIdx = steps.findIndex((btn) => btn.getAttribute('aria-pressed') === 'true');
      this.#activate(initialIdx >= 0 ? initialIdx : 0);

      this.addEventListener(
        'click',
        (event) => {
          if (!(event.target instanceof Element)) return;
          const btn = event.target.closest('[data-ky-kit-step]');
          if (!(btn instanceof HTMLButtonElement) || !this.contains(btn)) return;
          const idx = Number.parseInt(btn.dataset.kyKitStep || '0', 10);
          if (!Number.isNaN(idx)) this.#activate(idx);
        },
        { signal }
      );

      if (window.matchMedia('(hover: hover)').matches) {
        this.addEventListener(
          'pointerenter',
          (event) => {
            if (!(event.target instanceof Element)) return;
            const btn = event.target.closest('[data-ky-kit-step]');
            if (!(btn instanceof HTMLButtonElement) || !this.contains(btn)) return;
            const idx = Number.parseInt(btn.dataset.kyKitStep || '0', 10);
            if (!Number.isNaN(idx) && idx !== this.#activeIndex) {
              this.#activate(idx);
            }
          },
          { signal, capture: true }
        );
      }

      this.addEventListener(
        'keydown',
        (event) => {
          if (!(event.target instanceof Element)) return;
          const btn = event.target.closest('[data-ky-kit-step]');
          if (!(btn instanceof HTMLButtonElement) || !this.contains(btn)) return;
          const list = this.#steps;
          if (!list.length) return;

          let nextIdx = -1;
          if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
            nextIdx = (this.#activeIndex + 1) % list.length;
          } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
            nextIdx = (this.#activeIndex - 1 + list.length) % list.length;
          } else if (event.key === 'Home') {
            nextIdx = 0;
          } else if (event.key === 'End') {
            nextIdx = list.length - 1;
          }

          if (nextIdx >= 0) {
            event.preventDefault();
            this.#activate(nextIdx);
            list[nextIdx]?.focus();
          }
        },
        { signal }
      );
    }

    disconnectedCallback() {
      this.#abortController?.abort();
      this.#abortController = null;
      this.querySelectorAll('video').forEach((video) => {
        if (video instanceof HTMLVideoElement) video.pause();
      });
    }

    /** @returns {HTMLButtonElement[]} */
    get #steps() {
      return Array.from(this.querySelectorAll('[data-ky-kit-step]')).filter(
        (el) => el instanceof HTMLButtonElement
      );
    }

    /** @param {number} idx */
    #activate(idx) {
      const steps = this.#steps;
      const slides = Array.from(this.querySelectorAll('[data-ky-kit-slide]')).filter(
        (el) => el instanceof HTMLElement
      );
      if (!steps.length) return;

      const safeIdx = Math.max(0, Math.min(idx, steps.length - 1));
      this.#activeIndex = safeIdx;

      steps.forEach((btn, i) => {
        const active = i === safeIdx;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });

      slides.forEach((slide, i) => {
        const active = i === safeIdx;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', String(!active));

        const video = slide.querySelector('video');
        if (video instanceof HTMLVideoElement) {
          if (active && !STACK_REDUCED_MOTION.matches) {
            if (video.preload === 'none') video.preload = 'metadata';
            const playPromise = video.play();
            if (playPromise && typeof playPromise.catch === 'function') {
              playPromise.catch(() => {});
            }
          } else {
            video.pause();
          }
        }
      });

      const activeBtn = steps[safeIdx];
      const captionEl = this.querySelector('[data-ky-kit-caption]');
      if (captionEl instanceof HTMLElement && activeBtn) {
        captionEl.textContent = activeBtn.dataset.kyKitCaptionText || '';
      }

      const counterEl = this.querySelector('[data-ky-kit-counter]');
      if (counterEl instanceof HTMLElement) {
        const cur = safeIdx + 1 < 10 ? `0${safeIdx + 1}` : `${safeIdx + 1}`;
        const tot = steps.length < 10 ? `0${steps.length}` : `${steps.length}`;
        counterEl.textContent = `${cur} / ${tot}`;
      }
    }
  }

  customElements.define('ky-kit-guide', KyKitGuide);
}
