/**
 * Knit your SELF — GDPR Cookie Consent & Preferences Manager:
 * Integrates with Shopify's Customer Privacy API (`window.Shopify.customerPrivacy`)
 * when available, with resilient localStorage + first-party cookie fallback persistence.
 *
 * Exposes `window.KyPrivacy = { openPreferences, getConsent, setConsent }`.
 */

const STORAGE_KEY = 'ky_cookie_consent_v1';
const COOKIE_NAME = 'ky_consent_v1';
const CONSENT_MAX_AGE_SECONDS = 15552000; // 180 days (6 months)

/**
 * Reads stored GDPR consent from localStorage or fallback cookie.
 * @returns {{ necessary: boolean, preferences: boolean, analytics: boolean, marketing: boolean, updatedAt: string } | null}
 */
function readStoredConsent() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.analytics === 'boolean') {
        return {
          necessary: true,
          preferences: Boolean(parsed.preferences),
          analytics: Boolean(parsed.analytics),
          marketing: Boolean(parsed.marketing),
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
        };
      }
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }

  try {
    const match = document.cookie
      .split('; ')
      .find((row) => row.startsWith(`${COOKIE_NAME}=`));
    if (match) {
      const parsed = JSON.parse(decodeURIComponent(match.split('=').slice(1).join('=')));
      if (parsed && typeof parsed.analytics === 'boolean') {
        return {
          necessary: true,
          preferences: Boolean(parsed.preferences),
          analytics: Boolean(parsed.analytics),
          marketing: Boolean(parsed.marketing),
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
        };
      }
    }
  } catch {
    // Ignore malformed cookie data
  }

  return null;
}

/**
 * Persists consent to localStorage and a 6-month first-party cookie.
 * @param {{ preferences: boolean, analytics: boolean, marketing: boolean }} choices
 * @returns {{ necessary: boolean, preferences: boolean, analytics: boolean, marketing: boolean, updatedAt: string }}
 */
function persistConsent(choices) {
  const record = {
    necessary: true,
    preferences: Boolean(choices.preferences),
    analytics: Boolean(choices.analytics),
    marketing: Boolean(choices.marketing),
    updatedAt: new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore localStorage quota/private mode errors
  }

  try {
    const encoded = encodeURIComponent(JSON.stringify(record));
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${COOKIE_NAME}=${encoded}; Path=/; Max-Age=${CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie write failures
  }

  return record;
}

/**
 * Forwards tracking consent decisions to Shopify's native Customer Privacy API.
 * @param {{ preferences: boolean, analytics: boolean, marketing: boolean }} consent
 */
function syncShopifyCustomerPrivacy(consent) {
  const payload = {
    analytics: Boolean(consent.analytics),
    marketing: Boolean(consent.marketing),
    preferences: Boolean(consent.preferences),
    sale_of_data: Boolean(consent.marketing),
  };

  const apply = () => {
    try {
      if (typeof window.Shopify?.customerPrivacy?.setTrackingConsent === 'function') {
        window.Shopify.customerPrivacy.setTrackingConsent(payload, () => {});
      }
    } catch {
      // Do not interrupt UI flow if privacy API rejects in preview/local dev
    }
  };

  if (window.Shopify?.customerPrivacy?.setTrackingConsent) {
    apply();
    return;
  }

  if (typeof window.Shopify?.loadFeatures === 'function') {
    try {
      window.Shopify.loadFeatures(
        [{ name: 'consent-tracking-api', version: '0.1' }],
        (error) => {
          if (!error) apply();
        }
      );
    } catch {
      // Ignore loader failure in non-Shopify preview environments
    }
  }
}

class KyCookieConsent extends HTMLElement {
  /** @type {AbortController | null} */
  #abortController = null;
  /** @type {number | null} */
  #revealTimer = null;
  /** @type {HTMLElement | null} */
  #lastTrigger = null;

  connectedCallback() {
    this.#abortController?.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    const existing = readStoredConsent();
    if (existing) {
      this.#hideBanner(true);
      syncShopifyCustomerPrivacy(existing);
    } else if (this.dataset.bannerEnabled === 'true') {
      this.#revealTimer = window.setTimeout(() => {
        this.#showBanner();
      }, 450);
    }

    this.addEventListener('click', (event) => this.#handleClick(event), { signal });

    const dialog = this.#dialog;
    if (dialog instanceof HTMLDialogElement) {
      dialog.addEventListener(
        'click',
        (event) => {
          if (event.target === dialog) {
            this.closePreferences();
          }
        },
        { signal }
      );
      dialog.addEventListener(
        'close',
        () => {
          if (this.#lastTrigger instanceof HTMLElement && this.#lastTrigger.isConnected) {
            this.#lastTrigger.focus({ preventScroll: true });
          }
          this.#lastTrigger = null;
        },
        { signal }
      );
    }
  }

  disconnectedCallback() {
    this.#abortController?.abort();
    this.#abortController = null;
    if (this.#revealTimer !== null) {
      window.clearTimeout(this.#revealTimer);
      this.#revealTimer = null;
    }
  }

  /** @returns {HTMLElement | null} */
  get #banner() {
    const el = this.querySelector('[data-ky-cookie-banner]');
    return el instanceof HTMLElement ? el : null;
  }

  /** @returns {HTMLDialogElement | null} */
  get #dialog() {
    const el = this.querySelector('[data-ky-cookie-dialog]');
    return el instanceof HTMLDialogElement ? el : null;
  }

  /**
   * Applies, persists, and syncs a consent choice.
   * @param {{ preferences: boolean, analytics: boolean, marketing: boolean }} choices
   */
  applyConsent(choices) {
    const record = persistConsent(choices);
    syncShopifyCustomerPrivacy(record);
    this.#syncCheckboxes(record);
    this.#announce(this.dataset.savedMessage || 'Preferenze salvate');
    this.#hideBanner(false);
    document.dispatchEvent(new CustomEvent('ky:consent-updated', { detail: record }));
    return record;
  }

  /**
   * Opens the granular preferences modal dialog.
   * @param {HTMLElement | null} [triggerEl]
   */
  openPreferences(triggerEl = null) {
    const dialog = this.#dialog;
    if (!(dialog instanceof HTMLDialogElement)) return;

    this.#lastTrigger =
      triggerEl instanceof HTMLElement
        ? triggerEl
        : document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;

    const current = readStoredConsent() || {
      preferences: true,
      analytics: false,
      marketing: false,
    };
    this.#syncCheckboxes(current);

    if (!dialog.open) {
      dialog.showModal();
    }
  }

  closePreferences() {
    const dialog = this.#dialog;
    if (dialog instanceof HTMLDialogElement && dialog.open) {
      dialog.close();
    }
  }

  /**
   * @param {MouseEvent} event
   */
  #handleClick(event) {
    if (!(event.target instanceof Element)) return;

    if (event.target.closest('[data-ky-cookie-accept]')) {
      this.applyConsent({ preferences: true, analytics: true, marketing: true });
      this.closePreferences();
      return;
    }

    if (event.target.closest('[data-ky-cookie-reject]')) {
      this.applyConsent({ preferences: false, analytics: false, marketing: false });
      this.closePreferences();
      return;
    }

    const customizeBtn = event.target.closest('[data-ky-cookie-customize]');
    if (customizeBtn instanceof HTMLElement) {
      this.openPreferences(customizeBtn);
      return;
    }

    if (event.target.closest('[data-ky-cookie-save]')) {
      const prefs = this.#readCheckboxes();
      this.applyConsent(prefs);
      this.closePreferences();
      return;
    }

    if (event.target.closest('[data-ky-cookie-close]')) {
      this.closePreferences();
    }
  }

  #showBanner() {
    const banner = this.#banner;
    if (!banner) return;
    banner.hidden = false;
    window.requestAnimationFrame(() => {
      banner.classList.add('is-open');
    });
  }

  /**
   * @param {boolean} immediate
   */
  #hideBanner(immediate) {
    if (this.#revealTimer !== null) {
      window.clearTimeout(this.#revealTimer);
      this.#revealTimer = null;
    }
    const banner = this.#banner;
    if (!banner) return;
    banner.classList.remove('is-open');
    if (immediate) {
      banner.hidden = true;
    } else {
      window.setTimeout(() => {
        if (!banner.classList.contains('is-open')) {
          banner.hidden = true;
        }
      }, 260);
    }
  }

  /**
   * @param {{ preferences: boolean, analytics: boolean, marketing: boolean }} state
   */
  #syncCheckboxes(state) {
    const inputs = this.querySelectorAll('[data-ky-consent-toggle]');
    for (const input of inputs) {
      if (!(input instanceof HTMLInputElement)) continue;
      const key = input.dataset.kyConsentToggle;
      if (key && key in state) {
        input.checked = Boolean(state[key]);
      }
    }
  }

  /**
   * @returns {{ preferences: boolean, analytics: boolean, marketing: boolean }}
   */
  #readCheckboxes() {
    const result = { preferences: false, analytics: false, marketing: false };
    const inputs = this.querySelectorAll('[data-ky-consent-toggle]');
    for (const input of inputs) {
      if (!(input instanceof HTMLInputElement)) continue;
      const key = input.dataset.kyConsentToggle;
      if (key === 'preferences' || key === 'analytics' || key === 'marketing') {
        result[key] = input.checked;
      }
    }
    return result;
  }

  /**
   * @param {string} message
   */
  #announce(message) {
    const status = this.querySelector('[data-ky-cookie-status]');
    if (status instanceof HTMLElement) {
      status.textContent = message;
    }
  }
}

if (!customElements.get('ky-cookie-consent')) {
  customElements.define('ky-cookie-consent', KyCookieConsent);
}

document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const trigger = event.target.closest('[data-ky-open-cookie-prefs]');
  if (!(trigger instanceof HTMLElement)) return;
  event.preventDefault();
  const host = document.querySelector('ky-cookie-consent');
  if (host instanceof KyCookieConsent) {
    host.openPreferences(trigger);
  }
});

window.KyPrivacy = {
  openPreferences: (trigger = null) => {
    const host = document.querySelector('ky-cookie-consent');
    if (host instanceof KyCookieConsent) host.openPreferences(trigger);
  },
  getConsent: readStoredConsent,
  setConsent: (choices) => {
    const host = document.querySelector('ky-cookie-consent');
    if (host instanceof KyCookieConsent) return host.applyConsent(choices);
    return persistConsent(choices);
  },
};
