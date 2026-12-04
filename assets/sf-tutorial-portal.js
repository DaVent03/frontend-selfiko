/**
 * Selfiko — Tutorial Portal (<sf-tutorial-portal>):
 * - Reads ?kit=<slug> from URL to preselect a character.
 * - Optional brochure code gate when enabled in section settings.
 * - Switches between Right-handed (Destrorsi) and Left-handed (Mancini) YouTube embeds.
 * - Switches clickable chapters with start-time seeking on youtube-nocookie.com.
 */

class SfTutorialPortal extends HTMLElement {
  /** @type {AbortController | null} */
  #abortController = null;
  /** @type {string} */
  #activeSlug = '';
  /** @type {'right' | 'left'} */
  #hand = 'right';
  /** @type {number} */
  #chapterIndex = 0;
  /** @type {boolean} */
  #unlocked = true;

  connectedCallback() {
    this.#abortController?.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    const requireCode = this.dataset.requireCode === 'true';
    const expectedCode = (this.dataset.accessCode || '').trim().toLowerCase();
    this.#unlocked = !requireCode || !expectedCode;

    try {
      if (requireCode && window.sessionStorage.getItem('sf_tutorial_unlocked') === 'true') {
        this.#unlocked = true;
      }
    } catch {
      // Ignore storage errors
    }

    const params = new URLSearchParams(window.location.search);
    const kitParam = (params.get('kit') || '').trim().toLowerCase();
    const kitButtons = Array.from(this.querySelectorAll('[data-sf-kit-btn]'));

    if (kitParam) {
      const match = kitButtons.find((b) => (b.dataset.slug || '').toLowerCase() === kitParam);
      if (match instanceof HTMLElement) {
        this.#activeSlug = match.dataset.slug || '';
      }
    }

    if (!this.#activeSlug && kitButtons[0] instanceof HTMLElement) {
      this.#activeSlug = kitButtons[0].dataset.slug || '';
    }

    this.addEventListener('click', (event) => this.#handleClick(event), { signal });

    const codeForm = this.querySelector('[data-sf-code-form]');
    if (codeForm instanceof HTMLFormElement) {
      codeForm.addEventListener('submit', (e) => this.#handleCodeSubmit(e), { signal });
    }

    this.#syncGate();
    this.#renderPlayer();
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

    const kitBtn = target.closest('[data-sf-kit-btn]');
    if (kitBtn instanceof HTMLButtonElement) {
      this.#activeSlug = kitBtn.dataset.slug || '';
      this.#chapterIndex = 0;
      this.#renderPlayer();
      return;
    }

    const handBtn = target.closest('[data-sf-hand]');
    if (handBtn instanceof HTMLButtonElement) {
      this.#hand = handBtn.dataset.sfHand === 'left' ? 'left' : 'right';
      this.#renderPlayer();
      return;
    }

    const chapterBtn = target.closest('[data-sf-chapter-idx]');
    if (chapterBtn instanceof HTMLButtonElement) {
      const idx = Number(chapterBtn.dataset.sfChapterIdx);
      if (!Number.isNaN(idx)) {
        this.#chapterIndex = idx;
        this.#renderPlayer(true);
      }
    }
  }

  /**
   * @param {SubmitEvent} event
   */
  #handleCodeSubmit(event) {
    event.preventDefault();
    const input = this.querySelector('[data-sf-code-input]');
    const errorEl = this.querySelector('[data-sf-code-error]');
    const expected = (this.dataset.accessCode || '').trim().toLowerCase();
    const entered = input instanceof HTMLInputElement ? input.value.trim().toLowerCase() : '';

    if (!expected || entered === expected) {
      this.#unlocked = true;
      try {
        window.sessionStorage.setItem('sf_tutorial_unlocked', 'true');
      } catch {
        // Ignore storage errors
      }
      if (errorEl instanceof HTMLElement) errorEl.hidden = true;
      this.#syncGate();
      this.#renderPlayer();
    } else if (errorEl instanceof HTMLElement) {
      errorEl.hidden = false;
    }
  }

  #syncGate() {
    const gate = this.querySelector('[data-sf-gate]');
    const workspace = this.querySelector('[data-sf-workspace]');
    if (gate instanceof HTMLElement) gate.hidden = this.#unlocked;
    if (workspace instanceof HTMLElement) workspace.hidden = !this.#unlocked;
  }

  /**
   * @param {boolean} [autoplay]
   */
  #renderPlayer(autoplay = false) {
    const kitButtons = Array.from(this.querySelectorAll('[data-sf-kit-btn]'));
    let activeBtn = kitButtons.find(
      (b) => b instanceof HTMLElement && b.dataset.slug === this.#activeSlug
    );
    if (!(activeBtn instanceof HTMLElement) && kitButtons[0] instanceof HTMLElement) {
      activeBtn = kitButtons[0];
      this.#activeSlug = activeBtn.dataset.slug || '';
    }

    for (const btn of kitButtons) {
      if (!(btn instanceof HTMLElement)) continue;
      const isCurrent = btn === activeBtn;
      btn.classList.toggle('is-active', isCurrent);
      btn.setAttribute('aria-pressed', String(isCurrent));
    }

    const handBtns = this.querySelectorAll('[data-sf-hand]');
    for (const btn of handBtns) {
      if (!(btn instanceof HTMLElement)) continue;
      const isCurrent = btn.dataset.sfHand === this.#hand;
      btn.classList.toggle('is-active', isCurrent);
      btn.setAttribute('aria-pressed', String(isCurrent));
    }

    if (!(activeBtn instanceof HTMLElement)) return;

    const titleEl = this.querySelector('[data-sf-active-title]');
    if (titleEl instanceof HTMLElement) {
      titleEl.textContent = activeBtn.dataset.title || '';
    }

    const levelEl = this.querySelector('[data-sf-active-level]');
    if (levelEl instanceof HTMLElement) {
      levelEl.textContent = activeBtn.dataset.level || '';
    }

    const chaptersRaw = activeBtn.dataset.chapters || '';
    const chapters = chaptersRaw
      .split(';')
      .map((entry) => {
        const [label, seconds] = entry.split('|');
        return { label: (label || '').trim(), seconds: Number(seconds || 0) };
      })
      .filter((c) => c.label);

    const chapterList = this.querySelector('[data-sf-chapters]');
    if (chapterList instanceof HTMLElement) {
      chapterList.innerHTML = chapters
        .map(
          (ch, idx) => `
          <button
            type="button"
            class="sf-portal__chapter${idx === this.#chapterIndex ? ' is-active' : ''}"
            data-sf-chapter-idx="${idx}"
            aria-pressed="${idx === this.#chapterIndex}"
          >
            <span class="sf-portal__chapter-num sf-tabular">${String(idx + 1).padStart(2, '0')}</span>
            <span class="sf-portal__chapter-label">${this.#escapeHtml(ch.label)}</span>
            <span class="sf-portal__chapter-time sf-tabular">${this.#formatSeconds(ch.seconds)}</span>
          </button>
        `
        )
        .join('');
    }

    const rightId = (activeBtn.dataset.ytRight || '').trim();
    const leftId = (activeBtn.dataset.ytLeft || '').trim();
    const videoId = this.#hand === 'left' && leftId ? leftId : rightId;
    const startSec = chapters[this.#chapterIndex]?.seconds || 0;

    const handNote = this.querySelector('[data-sf-hand-note]');
    if (handNote instanceof HTMLElement) {
      handNote.hidden = !(this.#hand === 'left' && !leftId);
    }

    const iframe = this.querySelector('[data-sf-iframe]');
    const placeholder = this.querySelector('[data-sf-video-empty]');
    if (iframe instanceof HTMLIFrameElement && placeholder instanceof HTMLElement) {
      if (videoId) {
        const url = new URL(`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`);
        url.searchParams.set('rel', '0');
        url.searchParams.set('modestbranding', '1');
        if (startSec > 0) url.searchParams.set('start', String(startSec));
        if (autoplay) url.searchParams.set('autoplay', '1');
        if (iframe.src !== url.toString()) {
          iframe.src = url.toString();
        }
        iframe.hidden = false;
        placeholder.hidden = true;
      } else {
        iframe.removeAttribute('src');
        iframe.hidden = true;
        placeholder.hidden = false;
      }
    }
  }

  /**
   * @param {number} totalSeconds
   * @returns {string}
   */
  #formatSeconds(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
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

if (!customElements.get('sf-tutorial-portal')) {
  customElements.define('sf-tutorial-portal', SfTutorialPortal);
}
