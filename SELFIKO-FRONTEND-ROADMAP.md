# Roadmap Frontend Shopify — Selfiko Italia & Europa

Documento di specifica e passaggio consegne per l'agente AI incaricato di realizzare il tema Shopify di **Selfiko Italia & Europa**, partendo dal fork del tema **Knit your SELF** (`frontend-knit-yourself`) e dall'analisi funzionale di `https://selfiko.com/`.

> **Istruzioni operative per l'agente AI**
>
> 1. Prima di scrivere codice o creare file, leggi la **Sezione 7 (Tabella Parametri `[DA CONFERMARE]`)** e chiedi conferma all'utente per ogni voce mancante. Non inventare prezzi, soglie di spedizione, estensioni di licenza o URL.
> 2. Lavora su un repository separato forkato da `frontend-knit-yourself` (ad esempio `frontend-selfiko`), senza alterare lo store Knit your SELF.
> 3. Rispetta l'architettura Shopify Horizon e le regole tecniche definite in `AGENTS.md` (ownership CSS in `{% stylesheet %}`, blocchi statici/dinamici, `Component` da `@theme/component`, Theme Check).
> 4. Applica senza eccezioni i guardrail UI/UX e di copy definiti nella **Sezione 3**.

---

## 1. Contesto del progetto e posizionamento

- **Brand e licenza:** Selfiko nasce in Turchia (*Self Textile Ltd. Şti.*). Questo store serve il mercato **Italia ed Europa**, gestito dallo stesso team di **Knit your SELF** (*Gugoltex Group S.r.l.*, Salò, Lago di Garda), rivenditore ufficiale con licenze già attive per loghi e asset fotografici.
- **Perché uno store Shopify separato da Knit your SELF:**
  - **Knit your SELF** è una merceria creativa multi-categoria (filati sfusi, fettucce per borse, kit e accessori per chi lavora già a maglia o uncinetto).
  - **Selfiko** è uno store mono-concetto **DTC per principianti assoluti e idee regalo**: vende kit amigurumi completi dove ogni ostacolo iniziale è rimosso. Separare i due store evita conflitti di catalogo, semplifica il funnel delle campagne Meta/TikTok e abilita l'espansione europea multilingua.
- **Vincoli non negoziabili:**
  - **Logo ufficiale Selfiko:** resta invariato nella grafica (nessun ridisegno o alterazione).
  - **Foto prodotto ufficiali:** si utilizzano gli asset originali concessi in licenza (scatti studio `1:1` su fondali colorati pieni e flat-lay del contenuto busta).
  - **Piattaforma e mercati:** Shopify (architettura Horizon) + **Shopify Markets** (Italia primario + Unione Europea) con piena conformità GDPR/UE.

---

## 2. Analisi di riferimento: `selfiko.com` (Turchia)

### Quadro tecnico e catalogo rilevato
- **Stack attuale di `selfiko.com`:** piattaforma **ikas** (solo lingua turca `tr` e valuta `TRY`), tema `ozy`, integrazioni Klaviyo, GA4, Google Ads, TikTok Pixel, popup di benvenuto e recensioni native con foto clienti.
- **Catalogo osservato (33 SKU totali):**
  - **18–19 kit singoli principianti:** animaletti e personaggi ricorrenti (*Pengu, Civcive, Kurbik, Tavşik, Kedoli, Caniko, Aşkolot, Kapibaba, Abidino, Bay Baykuş, Eşekcan, Maymunko, Sinco*) più linee stagionali (Halloween/Gotico, Natale).
  - **Collezione Nickelodeon SpongeBob:** 4 kit singoli (*SpongeBob, Patrick, Gary, Squidward*) + 1 pack da 4.
  - **Bundle ad alta conversione:** *Crea il tuo Tris* (3 kit scelti dal cliente, sconto ~33%), *Pack da 5* fisso (~35%), bundle stagionali da 3.
  - **Prodotto esca e omaggio:** *Rosa già pronta all'uncinetto* (`Hazır Gül`), venduta singolarmente e usata sia nel popup di benvenuto sia come omaggio sopra soglia nel carrello.
  - **Extra:** *Mystery Kit* (`Gizemli Selfiko`), filato ciniglia *SELF Kitten Velvet* (varianti colore), cuore gigante da 120 cm.

### Le 5 leve della proposta di valore
1. **Filato tubolare che non si sfilaccia (`Çerezlik İplik™`):** i punti restano visibili e il filo non si apre sull'uncinetto, permettendo di disfare e rifare senza rovinare il lavoro.
2. **Inizio già avviato:** l'anello magico / primo giro arriva già pronto nella busta.
3. **Video tutorial passo-passo via QR code:** capitoli brevi consultabili su smartphone, adatti sia a destrorsi sia a mancini.
4. **Kit tutto incluso:** filato dosato, uncinetto ergonomico 3,5 mm, marcapunti, ago da lana, imbottitura, occhi di sicurezza, schema scritto e cartoncino QR.
5. **Inversione del rischio:** garanzia *"se non riesci a lavorarlo, reso entro 15 giorni"* più supporto diretto via WhatsApp e partenza rapida per ordini confermati entro la fascia mattutina.

### Pagine di funnel osservate su `selfiko.com`
- `/pages/hakkimizda`: storytelling dei 5 cugini fondatori, pilastri di missione, numeri di distribuzione.
- `/pages/satis-noktalarimiz`: pagina rivenditori fisici e rassegna stampa (credibilità omnicanale).
- `/pages/wellbeing-page`: **advertorial autonomo senza header né footer** per traffico freddo da inserzioni, centrato sui benefici anti-stress dell'uncinetto con studi citati e muro di recensioni a 5 stelle.
- `/pages/sss` e `/pages/iletisim`: 8 FAQ di gestione obiezioni + pagina contatti centrata su WhatsApp.

### I 7 difetti reali di `selfiko.com` da correggere dal giorno 1

| Difetto rilevato su `selfiko.com` | Impatto su UX / Conversione | Soluzione nel tema Shopify Italia/EU |
| :--- | :--- | :--- |
| **1. Soglie spedizione incoerenti** (799 TL in announcement bar, 850 TL in home, 849 TL in PDP e carrello) | Perdita di fiducia al checkout | Unica fonte di verità in `config/settings_schema.json` letta da announcement bar, PDP, trust strip e carrello |
| **2. Cart Drawer senza barra progresso né upsell** | Mancato incremento scontrino medio nonostante promo attive | Evoluzione di `snippets/ky-cart-shipping-bar.liquid` in barra a **2 traguardi** (*Spedizione gratis* + *Rosa omaggio*) + blocco mini upsell |
| **3. Selettore "Crea il tuo Tris" scomodo** (click su foto apre zoom invece di selezionare, manca nome personaggio, checkbox minuscola) | Attrito e abbandono sul bundle più venduto | Sezione custom `sf-bundle-builder`: card cliccabili interamente, nome visibile, contatore `X / 3`, riepilogo slot in basso |
| **4. Hero slider con testi fusi nei file WebP** | Illeggibile su mobile, non indicizzabile SEO, impossibile da localizzare | Hero HTML/Liquid traducibile con testi e CTA nativi sopra immagine/scena |
| **5. Footer con 4 link di categoria rotti verso `/`** | Traffico perso verso le collezioni | Menu nativi Shopify configurati in `footer-group.json` con verifica link in QA |
| **6. Catalogo senza filtri e assenza opzione "senza uncinetto"** | Difficoltà di ricerca su 30+ SKU e clienti ricorrenti che accumulano uncinetti | Filtri orizzontali nativi Horizon (livello, collezione, tipologia) + predisposizione variante opzionale senza uncinetto |
| **7. Nessun portale tutorial self-service** (chi perde il QR deve scrivere su WhatsApp con foto del kit) | Carico manuale evitabile sull'assistenza | Pagina `/pages/inizia` sullo store con selezione kit o codice cartoncino, video per capitoli e switch destrorsi/mancini |

---

## 3. Direzione UI/UX e Guardrail Anti-Slop

Ogni scelta visiva e testuale segue i principi di **unslop-ui-ux** e **unslop-text**: interfaccia sobria, gerarchia affidata a spaziature e proporzioni, e tutta la ricchezza cromatica concentrata sulle foto dei pupazzi e dei kit.

### Direzione in 5 righe
- **Prodotto:** Kit amigurumi tutto incluso con filato tubolare che non si sfilaccia, inizio già avviato e video passo-passo per principianti e regali in Italia ed Europa.
- **Carattere:** tattile, diretto, giocoso con misura.
- **Mondo:** cotone morbido, tavolo da lavoro luminoso, carta opaca da packaging e tinte piene dei pupazzi finiti.
- **Momenti:** 1) gli scatti studio `1:1` su fondali saturi insieme al flat-lay del contenuto busta; 2) il selettore interattivo del bundle Tris e le foto selfie reali delle clienti con il pupazzo finito.
- **Firma:** un unico dettaglio coerente legato al punto/filo: la traccia lineare continua della barra progresso e dell'indicatore attivo di navigazione in arancione Selfiko `#FF914D`, senza ripeterla in elementi decorativi superflui.

### I 9 passaggi UI/UX in ordine vincolante

1. **Spaziatura**
   - Griglia rigorosa multipla di `4px` (`4, 8, 12, 16, 20, 24, 32, 48, 64`).
   - Padding interno card `16px` o `20px`; margini laterali pagina `24px` mobile / `32px` desktop; pannelli compatti `16px`.
   - Elementi uguali mantengono altezze, padding e gap identici. Icone, etichette e prezzi allineati in colonna con zero spostamenti arbitrari.

2. **Colore (regola 60 / 30 / 10)**
   - **65% Neutri caldi:** fondo pagina crema `#FAF7F4` (ereditato da Knit your SELF), superfici card `#FFFFFF`, superfici secondarie `#FFF6EE`, bordi sottili `1px solid #E7DFD8`.
   - **25% Struttura e testi:** scala unica per testo primario, secondario e attenuato (`#24232A` antracite caldo oppure `#262852` indaco scuro di Knit your SELF — vedi voce `[DA CONFERMARE]`).
   - **10% Accento ufficiale Selfiko:** arancione `#FF914D` riservato ad azione primaria, stato attivo, barra progresso e micro-accenti chiave.
   - **Contrasto WCAG AA (>= 4.5:1):** sopra `#FF914D` usare sempre testo scuro (`#24232A` / `#262852`), mai bianco. Per link o testi d'accento su sfondo chiaro (`#FFFFFF` / `#FAF7F4`) usare una variante scurita ad alto contrasto (es. `#B84D0E` o colore strutturale scuro).
   - **Divieti assoluti:** niente gradienti tra tinte diverse, niente testo sfumato, niente bagliori o ombre colorate, niente blob radiali dietro i contenuti.

3. **Icone**
   - **Zero emoji nell'interfaccia:** rimuovere `🚚`, `🌹`, `🔥` da announcement bar, badge e titoli.
   - Usare un unico set di icone SVG lineari (riutilizzando il set del tema Horizon), dimensione fissa `16px` o `18px`, spessore `1.5px`, colore ereditato dal ruolo testo (secondario o attenuato).

4. **Copy (regole `unslop-text` + UI Copy)**
   - Titoli specifici su ciò che il prodotto fa e per chi è pensato, derivati dai fatti reali del catalogo.
   - **Zero punti esclamativi** in interfaccia, bottoni, banner, popup e micro-copy (sostituire `"BİZE KATIL!"`, `"Evet, ücretsiz gül istiyorum!"` con frasi piane senza `!`).
   - Nessun punto fermo finale su titoli, sottotitoli, bottoni, badge e didascalie brevi; solo i paragrafi multi-frase mantengono il punto.
   - **Niente finta urgenza globale:** non replicare il badge `🔥 Tükeniyor` su tutto il catalogo; mostrare disponibilità bassa solo se collegata a `inventory_quantity` reale di Shopify.
   - **Zero parole hype/slop:** vietati termini vuoti come *straordinario, rivoluzionario, perfetto, magico, sblocca, potenzia, seamless*.
   - **Numeri e formati:** usare un solo formato coerente per valute e percentuali (`tabular-nums` obbligatorio su tutti i prezzi, contatori e sconti).

5. **Tipografia**
   - Mantenere la coppia validata su Knit your SELF: **`Plus Jakarta Sans`** per i titoli (pesi `500` e `600`, mai `700–900` pesanti) + **`DM Sans`** (`400` e `500`, `font-variant-numeric: tabular-nums`) per testi, UI e prezzi.
   - **Sentence case ovunque:** eliminare `ALL CAPS` tracciato su titoli sezione, bottoni, navbar e badge (`Kit per principianti`, non `KIT PER PRINCIPIANTI`).
   - Nessun corsivo per enfasi e nessun `letter-spacing` negativo sui testi piccoli (`<= 14px`).

6. **Layout**
   - Prima schermata composta come insieme unico senza bande morte: header silenzioso (logo, 5 link, ricerca/account/carrello/lingua) + Hero a tutta ampiezza con soggetto da un lato e testo HTML su zona calma.
   - Nella Hero: **1 azione primaria** + **al massimo 1 azione secondaria** accanto.
   - Su mobile tutto impila in ordine di lettura, testo mai sotto `11px`, nessun controllo sovrapposto in modo invasivo alle foto dei pupazzi.

7. **Dettagli**
   - Raggi annidati coerenti (`raggio interno = raggio esterno - padding`, minimo `4px`):
     - Card prodotto e modali: `12px`
     - Immagini interne alle card, input, selettori quantità: `8px`
     - CTA principali e pillole filtro: `9999px` (pillola)
   - Badge sconto e recensioni in testo pulito leggibile (`-25%`), mai pillole fosforescenti.
   - Focus ring ben visibile per navigazione da tastiera; stati hover/active/selezionato distinti con variazione netta di superficie o bordo `1px`, senza glow.

8. **Visual**
   - Ogni immagine deve mostrare un prodotto reale: foto studio `1:1` dei pupazzi, flat-lay reali della busta aperta, selfie reali di clienti con i lavori finiti, brevi video reali di lavorazione.
   - Nessuna grafica decorativa astratta o placeholder etichettati in produzione.

9. **Motion**
   - Una sola curva di easing: `cubic-bezier(0.22, 1, 0.36, 1)` (`160ms` per micro-interazioni, `220–240ms` per aperture/reveal).
   - Transizionare esplicitamente solo `color`, `background-color`, `border-color`, `opacity`, `transform`.
   - Vietati `transition: all`, animazioni in loop (`animate-pulse`), `hover:scale` sulle card e animazioni su `width`, `height`, `top`, `left`, `margin`.
   - Rispettare sempre `prefers-reduced-motion: reduce`.

---

## 4. Mappa di migrazione da `frontend-knit-yourself` a `frontend-selfiko`

Lavorare sul fork di `frontend-knit-yourself` consente di mantenere l'impianto Shopify Horizon già validato. Rinominare progressivamente il prefisso interno da `ky-` a `sf-` (sezioni, snippet, blocchi, classi CSS e chiavi locale) mantenendo puliti gli owner CSS.

### A. File da mantenere e riadattare

| File sorgente in `frontend-knit-yourself` | Target in `frontend-selfiko` | Adattamento richiesto |
| :--- | :--- | :--- |
| `config/settings_data.json` & `config/settings_schema.json` | Stessi path | Impostare palette Selfiko, font `Plus Jakarta Sans` + `DM Sans`, aggiungere campo singolo `free_shipping_threshold`, `free_gift_threshold`, `free_gift_product`, `whatsapp_number` |
| `snippets/ky-design-tokens.liquid` | `snippets/sf-design-tokens.liquid` | Aggiornare variabili `--sf-*`, rimuovere token pink/berry Knit your SELF, mantenere scala raggi e motion tokens |
| `sections/header-group.json` & `sections/header.liquid` | Stessi path | Menu 5 voci Selfiko + abilitazione selettore lingua/paese (`show_country`, `show_language`) per Shopify Markets |
| `sections/ky-hero-editorial.liquid` | `sections/sf-hero-editorial.liquid` | Testi HTML traducibili sopra foto/video reale, CTA pillola primaria + secondaria |
| `sections/ky-how-kits-work.liquid` | `sections/sf-how-kits-work.liquid` | Adattare i 3 step al flusso Selfiko (*Scegli il kit → Arriva tutto incluso con inizio avviato → Segui i video QR*) |
| `sections/ky-gv-carousel.liquid` | `sections/sf-product-carousel.liquid` | Caroselli *I più amati*, *Bundle e offerte*, *Kit principianti* con card unificata |
| `sections/ky-pdp-reviews.liquid` | `sections/sf-reviews-showcase.liquid` | Estendere il blocco recensione per supportare `image_picker` (selfie cliente) e badge *Acquisto verificato* |
| `sections/ky-story-salo.liquid` | `sections/sf-brand-story.liquid` | Storytelling 50/50: storia Selfiko + distribuzione ufficiale Italia/Europa da Salò |
| `sections/ky-social-community.liquid` | `sections/sf-social-community.liquid` | Reel/foto community europei e unboxing reali |
| `sections/ky-gv-newsletter.liquid` | `sections/sf-newsletter.liquid` | Unica iscrizione newsletter in pagina con incentivo reale (es. codice benvenuto o omaggio configurato) |
| `sections/ky-gv-trust-bar.liquid` | `sections/sf-trust-bar.liquid` | 3–4 colonne fiducia allineate alle impostazioni globali (no testi hardcoded contraddittori) |
| `snippets/ky-cart-shipping-bar.liquid` | `snippets/sf-cart-progress-bar.liquid` | Evolvere in barra progressiva a **2 traguardi**: Spedizione gratuita + Rosa all'uncinetto in omaggio |
| `snippets/ky-cart-upsell.liquid` | `snippets/sf-cart-upsell.liquid` | Suggerire Rosa pronta, Mystery Kit o Velvet in base al carrello |
| `blocks/ky-pdp-extras.liquid` | `blocks/sf-pdp-trust.liquid` | 3 garanzie sotto ATC + link WhatsApp precompilato col titolo del kit |
| `snippets/ky-cookie-banner.liquid` & `assets/ky-privacy.js` | `snippets/sf-cookie-banner.liquid` & `assets/sf-privacy.js` | Mantenere conformità GDPR + aggancio consenso Customer Privacy API |
| `templates/collection.json`, `templates/product.json` | Stessi path | Rimuovere blocchi filati sfusi, collegare blocchi e metafield Selfiko |
| `sections/footer-group.json` & `blocks/ky-footer-assistenza.liquid` | `sections/footer-group.json` & `blocks/sf-footer-links.liquid` | Colonne pulite con link menu nativi verificati e badge pagamenti EU |
| `locales/*.json` | Stessi path | Allineare chiavi `sf.*` per `it`, `en` e lingue EU attive |

### B. File e logiche di Knit your SELF da rimuovere nel fork

- **Carrello / Tintura:** checkbox *"Stesso bagno di tintura"* in `snippets/cart-drawer.liquid` e relativa logica JS in `assets/ky-motion.js`.
- **Specifiche filati sfusi:** `blocks/ky-yarn-specs.liquid` e `blocks/ky-yarn-calculator.liquid` (sostituiti dai metafield del kit).
- **Sezioni specifiche merceria:** `sections/ky-shop-the-look.liquid`, `sections/ky-project-finder.liquid`, `sections/ky-gv-media-strip.liquid` (se non riconvertita in categorie kit), `snippets/ky-curated-nav.liquid` (mega-menu filati/fettucce).
- **Asset media Knit your SELF:** tutti i file `assets/ky-logo-*.png`, `assets/ky-cat-*.jpg`, `assets/ky-hero-*.jpg/.mp4`, `assets/ky-social-*.jpg/.mp4`, `assets/ky-reel-*.mp4`, `assets/ky-shop-the-bag.jpg`, `assets/ky-og-share.jpg`.
- **File d'archivio:** cartella `_archive/` e `UI-UX-BRAND-AUDIT.md`.

### C. Nuovi file da creare in `frontend-selfiko`

- `sections/sf-bundle-builder.liquid` (+ asset JS dedicato per il selettore *Crea il tuo Tris*)
- `sections/sf-kit-contents.liquid` (sezione visiva *Cosa trovi nella busta* con flat-lay e punti chiave)
- `sections/sf-faq-accordion.liquid` (riusa i pattern accessibili di accordion già nel tema)
- `sections/sf-tutorial-portal.liquid` (portale interattivo `/pages/inizia`)
- `snippets/sf-whatsapp-float.liquid` (pulsante discreto WhatsApp collegato a `settings.whatsapp_number`)
- `templates/page.inizia.json`
- `templates/page.advertorial.json` (layout dedicato senza header/footer per ads freddo)
- `templates/page.rivenditori.json` (punti vendita fisici e contatto B2B Italia/EU)

---

## 5. Specifiche di architettura, pagine e funzionalità

### 5.1 Header & Navigazione
- **Announcement bar (`sections/header-announcements.liquid`):** legge dinamicamente `settings.free_shipping_threshold` e `settings.free_gift_threshold` (nessun numero scritto a mano nei blocchi). Niente emoji.
- **Main header:** logo Selfiko a sinistra su desktop (centrato su mobile), **5 voci piane** (dropdown solo su *Collezioni* se necessario):
  1. `Kit Principianti` → `/collections/kit-principianti`
  2. `Bundle e Offerte` → `/collections/bundle`
  3. `Collezioni` → dropdown con *SpongeBob* (se confermato), *Stagionali*, *Filato Velvet e Extra*
  4. `Video Tutorial` → `/pages/inizia`
  5. `Chi siamo` → `/pages/chi-siamo`
- **Utility destra:** Ricerca, Account/Ordini, Carrello con contatore, Selettore Paese/Lingua (Shopify Markets).

### 5.2 Sequenza Homepage (`templates/index.json`)
1. **Hero editoriale** (`sf-hero-editorial`): immagine/scena reale del kit in mano o collezione principale, headline in `Plus Jakarta Sans` sentence case, sottotitolo chiaro, 1 CTA primaria (*Scegli il tuo primo kit*) + 1 secondaria (*Crea il tuo Tris*).
2. **Carosello Novità / Collezione in evidenza** (`sf-product-carousel`): 4 colonne desktop, 2 mobile.
3. **Sezione "Come funziona in 3 step"** (`sf-how-kits-work`): *1. Scegli un personaggio · 2. Ricevi tutto incluso con inizio già avviato · 3. Segui i video QR passo-passo*.
4. **Bundle e Offerte** (`sf-product-carousel` o griglia dedicata): *Crea il tuo Tris*, *Pack da 5*, *Rosa all'uncinetto* con focus sul risparmio reale.
5. **Social Proof / Recensioni (`templates/index.json`):** sezione app Judge.me `judge_me_reviews_carousel` (`featured_carousel` in `_blocks`) posizionata tra `ky_story_salo` e `ky_gv_newsletter` (in sostituzione/attesa di `sf-reviews-showcase`).
6. **Cosa c'è nella busta / Perché Selfiko** (`sf-kit-contents`): foto flat-lay del kit aperto + 4–5 punti tecnici reali (filato tubolare che non si apre, anello avviato, uncinetto 3,5 mm, destro/mancino, garanzia 15 giorni).
7. **Kit Principianti** (`sf-product-carousel`): i personaggi base sempre disponibili.
8. **FAQ in Home** (`sf-faq-accordion`): le 8 domande chiave (tempi di spedizione, durata lavorazione, errori/disfare il filo, contenuto busta, mancini, età consigliata 12+, materiale filato, reso 15 giorni).
9. **Storia del brand e Distribuzione ufficiale** (`sf-brand-story`): racconto della nascita di Selfiko + trasparenza sulla distribuzione ufficiale Italia ed Europa da Salò.
10. **Newsletter** (`sf-newsletter`): unico form iscrizione in homepage, senza duplicarlo nel footer.
11. **Trust Bar** (`sf-trust-bar`): 3–4 garanzie sintetiche coerenti con i settings globali.

### 5.3 Catalogo (`/collections/*`) e Product Card unificata
- **Filtri orizzontali Horizon (`blocks/filters.liquid`):** abilitare filtri tramite Shopify Search & Discovery su *Tipologia* (Kit singolo, Bundle, Filato, Omaggio/Extra), *Livello* (Principiante assoluto, Intermedio), *Collezione/Tema* (Animaletti, Stagionali, Licenza).
- **Product Card unificata (`1:1`, fondo `#FFFFFF`, bordo `1px solid #E7DFD8`, raggio `12px`):**
  - Immagine `1:1` (`8px` interno), badge sconto reale (`-25%`) solo quando `compare_at_price > price`.
  - Titolo prodotto, valutazione a stelle, prezzo attuale e prezzo barrato con `tabular-nums`.
  - Pulsante Quick Add che non copre l'immagine su mobile.

### 5.4 Scheda Prodotto (PDP — `templates/product.json`)
- **Metafield prodotto da configurare:**
  - `custom.livello` (es. *Principiante assoluto*)
  - `custom.tempo_stimato` (es. *3–4 ore*)
  - `custom.eta_consigliata` (es. *12+ anni*)
  - `custom.contenuto_kit` (lista reale componenti nella busta)
  - `custom.tutorial_slug` (collegamento diretto alla guida in `/pages/inizia`)
- **Struttura buy box:** breadcrumb collezione → titolo `H1` → badge livello/tempo + stelle recensioni → prezzo e risparmio → eventuali varianti (es. colore per filato Velvet o opzione *Senza uncinetto* se approvata) → selettore quantità + bottone primario ATC + Sticky ATC → **3 garanzie essenziali sotto il bottone** (Spedizione da Italia, Garanzia reso 15 giorni, Assistenza WhatsApp) → link diretto WhatsApp precompilato col nome del kit.
- **Accordion PDP:** 1) *Cosa c'è nella busta*, 2) *Video tutorial e livello*, 3) *Spedizione e reso 15 giorni*, 4) *Specifiche e cura*.
- **Sezione Recensioni con foto:** integrazione con app recensioni (es. Judge.me per raccolta verificata e upload foto) oppure blocco iniziale popolato con recensioni autentiche verificate, evitando contenuti fittizi.

### 5.5 Bundle Builder "Crea il tuo Tris" (`sections/sf-bundle-builder.liquid`)
Risolve il difetto critico riscontrato su `selfiko.com`:
- **Interazione:** griglia di card selezionabili (cliccare ovunque sulla card seleziona o deseleziona il kit; niente lightbox accidentale al posto della selezione).
- **Chiarezza visiva:** foto `1:1`, nome leggibile del personaggio sotto la foto, badge numerato sullo stato selezionato, eventuale selettore quantità se il cliente vuole due copie dello stesso personaggio.
- **Barra riepilogo fissa o inferiore:** mostra `X / 3 selezionati`, 3 miniature slot con pulsante rimuovi, prezzo scontato del Tris e CTA `Aggiungi il Tris al carrello` disabilitata finché non sono selezionati 3 kit.
- **Integrazione Carrello:** compatibile con app **Shopify Bundles** nativa oppure aggiunta multipla via `/cart/add.js` associata a uno sconto automatico Shopify 3+ kit (da verificare in Fase 0 in base alla gestione inventario magazzino).

### 5.6 Cart Drawer a Doppia Soglia e Upsell
- **Barra di progresso a 2 step (`snippets/sf-cart-progress-bar.liquid`):**
  - Legge `cart.total_price`, `settings.free_shipping_threshold` e `settings.free_gift_threshold`.
  - Step 1: indica l'importo mancante per la spedizione gratuita (es. `Mancano 15,00 € per la spedizione gratuita`).
  - Step 2: una volta sbloccata la spedizione, indica l'importo mancante per ricevere la **Rosa all'uncinetto in omaggio**.
  - Raggiunta la soglia 2, mostrare conferma chiara del premio sbloccato (abbinato a sconto automatico Shopify "Buy X Get Y" / GWP).
- **Upsell nel carrello (`snippets/sf-cart-upsell.liquid`):** propone 1–2 prodotti complementari pertinenti (es. *Rosa*, *Kit piccolo* o *Velvet*) con aggiunta rapida senza ricaricare la pagina.

### 5.7 Portale Video Tutorial `/pages/inizia` (`sections/sf-tutorial-portal.liquid`)
- **Scopo:** sostituire il flusso fragile del solo QR stampato che obbliga a scrivere su WhatsApp in caso di smarrimento.
- **Funzionamento:**
  1. Il cliente apre `/pages/inizia` (dal QR in busta con eventuale parametro `?kit=pengu` oppure dal menu del sito).
  2. Se previsto controllo accessi, inserisce il codice stampato sul cartoncino della busta (oppure seleziona direttamente il personaggio se ad accesso libero — vedi `[DA CONFERMARE]`).
  3. Visualizza il player video suddiviso in **capitoli cliccabili** (es. *Punto catenella*, *Punto basso*, *Aumenti e diminuzioni*, *Assemblaggio e occhi*), con **toggle Destrorsi / Mancini**.
  4. In fondo alla pagina è presente il pulsante WhatsApp precompilato (*Serve aiuto su un passaggio? Scrivici indicando il minuto del video*).

### 5.8 Pagine speciali, Ads e Mercati Europei
- **Landing Advertorial (`templates/page.advertorial.json`):** replica l'efficacia di `/pages/wellbeing-page` (niente navbar né footer standard, header minimale con solo logo, contenuto editoriale sui benefici manuali/anti-stress dell'uncinetto, recensioni reali, CTA diretta al kit principianti o al Tris).
- **Popup di benvenuto:** un solo trigger calibrato (es. exit-intent o dopo alcuni secondi di navigazione, non immediato aggressivo sul primo frame mobile), gestibile via **Shopify Forms** o **Klaviyo**, senza copia sarcastica eccessiva e senza emoji.
- **Pagine istituzionali e legali:** Chi siamo (Selfiko + Gugoltex Group Salò), Punti vendita / B2B, FAQ complete, Contatti WhatsApp + email, Privacy Policy, Cookie Policy, Condizioni di Vendita e Diritto di Recesso UE (14 giorni legali + garanzia commerciale 15 giorni).
- **Shopify Markets (Italia + UE):**
  - Mercato Italia (`EUR`, lingua `it`, tariffe corriere nazionali).
  - Mercato Europa (`EUR`, lingua `en` base + traduzioni `fr`, `de`, `es` tramite **Shopify Translate & Adapt**, gestione IVA OSS e spese di spedizione per fascia geografica).
  - Tracking GA4, Meta Pixel/CAPI, TikTok Pixel e Google Ads configurati tramite app ufficiali Shopify e condizionati al consenso GDPR di `sf-privacy.js`.

---

## 6. Roadmap operativa a fasi (checklist per l'agente AI)

### Fase 0 — Setup e Conferme
- [x] Leggere la tabella `[DA CONFERMARE]` (Sezione 7) e raccogliere le risposte dal merchant (listino EUR, soglie definitive, app recensioni/popup e ID YouTube restano provvisori).
- [x] Creare il repository forkato `frontend-selfiko` da `frontend-knit-yourself`.
- [ ] Verificare su admin Shopify (`nz0x9t-jp.myshopify.com`): catalogo ancora vuoto (`0` prodotti, solo collezione `Home page`), creare prodotti/varianti, collezioni, metafield prodotto, sconti automatici (Tris / omaggio Rosa), traduzione EN pubblicata, Markets EU e metodi di pagamento.

### Fase 1 — Pulizia Theme & Design System
- [x] Rimuovere i file `ky-*` e i riferimenti alla merceria Knit your SELF elencati nella Sezione 4.B (inclusa spunta "bagno di tintura").
- [x] Rinominare e configurare `snippets/sf-design-tokens.liquid` e `config/settings_data.json` con palette (`#24232A`, `#FAF7F4`, `#FFFFFF`, `#FFF6EE`, `#E7DFD8`, `#FF914D`), font `Plus Jakarta Sans` + `DM Sans`, raggi (`12px` / `8px` / `40px` pillole / `100px` bottoni) e motion tokens.
- [x] Implementare `config/settings_schema.json` con le impostazioni globali unificate (`free_shipping_threshold`, `free_gift_threshold`, `free_gift_product`, `free_gift_label`, `whatsapp_number`, `support_email`, `enable_whatsapp_float`).
- [x] Configurare `sections/header-group.json` (menu 5 voci con `sf-curated-nav.liquid` + `show_country` / `show_language`) e `sections/footer-group.json` (`blocks/sf-footer-links.liquid`, policy GDPR, badge pagamenti EU).

### Fase 2 — Homepage, Catalogo & Product Card
- [x] Costruire `templates/index.json` e le sezioni custom (`sf-hero-editorial`, `sf-product-carousel`, `sf-how-kits-work`, `sf-bundle-builder`, `sf-reviews-showcase`, `sf-kit-contents`, `sf-faq-accordion`, `sf-brand-story`, `sf-newsletter`, `sf-trust-bar`).
- [x] Configurare la Product Card con `tabular-nums`, badge sconto su prezzo barrato reale, disponibilità bassa reale e asset 1:1 (`assets/sf-kit-*.jpg`, `assets/sf-flatlay-*.jpg`).
- [x] Configurare `templates/collection.json` (`sf-collection-hero` + `main-collection` con filtri Horizon). *(Nota: in `admin/search-and-discovery` vanno ancora abilitati i filtri personalizzati sui metafield).*
- [ ] Valutare se aggiungere la sezione dedicata `sections/sf-social-community.liquid` prevista in Sezione 4.A (al momento assente nel tema).

### Fase 3 — Scheda Prodotto, Bundle Builder & Cart Drawer
- [x] Configurare `templates/product.json` con `blocks/sf-kit-specs.liquid`, `blocks/sf-pdp-trust.liquid`, accordion PDP e fallback contenuti. *(Metafield `custom.*` letti nel codice ma definizioni ancora da creare in Admin).*
- [x] Sviluppare `sections/sf-bundle-builder.liquid` + `assets/sf-bundle-builder.js` ("Crea il tuo Tris") con card cliccabili/tastiera, contatore `X / 3` e aggiunta multipla `/cart/add.js`. *(Da associare allo sconto automatico 3+ kit su Admin e verificare il copy `4 mm` / `30 giorni` vs `3,5 mm` / `15 giorni`).*
- [x] Implementare `snippets/sf-cart-progress-bar.liquid` a 2 traguardi (Spedizione Gratis + Rosa Omaggio) e `snippets/sf-cart-upsell.liquid` nel Cart Drawer (`snippets/cart-drawer.liquid`), senza residui di `"bagno di tintura"`. *(Da abbinare in Admin alla regola omaggio automatica "Buy X Get Y" / GWP).*

### Fase 4 — Portale Tutorial, Pagine Speciali & Conversione
- [x] Sviluppare `sections/sf-tutorial-portal.liquid` + `assets/sf-tutorial-portal.js` e `templates/page.inizia.json` con capitoli cliccabili, URL `?kit=`, codice cartolina opzionale e toggle Destrorsi/Mancini (con ID video YouTube segnaposto da sostituire).
- [x] Creare `templates/page.advertorial.json` + `sections/sf-advertorial.liquid` (senza header né footer standard in `layout/theme.liquid`).
- [x] Creare template e sezioni per Chi siamo (`page.chi-siamo.json`), Rivenditori/B2B (`page.rivenditori.json`), Contatti (`page.contact.json`), Privacy/Cookie Policy (`page.privacy-policy.json`, `page.cookie-policy.json`), integrando `snippets/sf-whatsapp-float.liquid` e `snippets/sf-cookie-banner.liquid`.
- [ ] Creare effettivamente le pagine `/pages/*` in Admin Shopify collegandole ai template caricati, e installare/configurare app popup (Shopify Forms / Klaviyo) e recensioni verificate (es. Judge.me).

### Fase 5 — Multilingua, GDPR & QA Finale
- [x] Tradurre tutte le chiavi `sf.*` e `t:*` in `locales/it.json`, `locales/en.default.json`, `locales/it.schema.json`, `locales/en.default.schema.json`.
- [x] Eseguire audit statico locale (0 errori JSON, 0 chiavi mancanti, 0 `!` o emoji) e `shopify theme check` (0 errori sui file attivi; `MatchingTranslations` ignorato per le lingue diverse da IT/EN in `.theme-check.yml`).
- [x] Eseguire `shopify theme push` su `nz0x9t-jp.myshopify.com` come tema bozza non pubblicato (`Selfiko Italia`, `#213018476889`), superando la validazione Liquid/JSON del server Shopify.
- [ ] Popolare prodotti/collezioni, configurare Search & Discovery, abilitare i pixel consenso-dipendenti e testare end-to-end da browser (desktop + mobile `375px`): add-to-cart, Tris, doppia soglia carrello, `/pages/inizia`, consenso GDPR e switch `IT`/`EN`.

---

## 7. Tabella Parametri `[DA CONFERMARE]` (stato post-push)

| Parametro | Opzioni / Contesto attuale | Stato / Valore impostato |
| :--- | :--- | :--- |
| **Colore scuro strutturale** | `#24232A` (antracite caldo neutro per lasciare protagonista `#FF914D`) | **Confermato:** `#24232A` |
| **Licenza Nickelodeon SpongeBob in Italia/UE** | In Turchia è presente (4 kit + pack 4) | **Confermata attiva dal lancio** (inserita in nav/collezioni; mancano ancora foto/SKU in `img/` e Admin) |
| **Dominio, Email e WhatsApp dedicati** | Store `selfiko.it` (`nz0x9t-jp.myshopify.com`) | **Confermati:** `selfiko.it`, WhatsApp `+39 0365 51 70 97` (`390365517097`), Email `info@gugoltex.com` |
| **Listino in Euro (€)** | Kit singolo, SpongeBob, Tris, Pack 5, Rosa pronta, Velvet | **Provvisorio / Fittizio** nei fallback tema (`24,90 €` kit, `29,90 €` barrato, `59,90 €` Tris) — da confermare |
| **Soglie Carrello e Regole Omaggio** | Spedizione gratis + Rosa all'uncinetto | **Provvisorio / Fittizio** (`49 €` spedizione, `69 €` "Rosa all'uncinetto") — sconto automatico GWP da creare in Admin |
| **Video Tutorial (`/pages/inizia`)** | YouTube (`youtube-nocookie.com`), IT/EN, codice cartoncino | **Confermato YouTube** (portale pronto; ID video YouTube e codici cartoncino ancora segnaposto) |
| **Lingue attive al lancio** | IT + EN oppure altre lingue UE | **Confermato:** solo **IT + EN** (EN ancora da pubblicare in Shopify Admin / Translate & Adapt) |
| **Nomi personaggi e variante "Senza uncinetto"** | Localizzazione nomi + variante senza uncinetto | **Confermati:** nomi localizzati IT/EN + supporto opzione `"Senza uncinetto"` in PDP/metadati |
| **App Recensioni e Popup** | Judge.me + Klaviyo / Shopify Forms | **Da scegliere** (tema predisposto con recensioni native modificabili e newsletter singola) |

---

## 8. Riepilogo gap codice/contenuti rilevati rispetto alla specifica

1. **Incongruenze di copy da allineare in locale/PDP** (rilevate rileggendo la roadmap):
   - **Misura uncinetto:** in `sf-faq-accordion.liquid`, `sf-how-kits-work.liquid`, `sf-kit-contents.liquid`, `index.json` è scritto **`3,5 mm`** (come nella roadmap), mentre in `templates/product.json` (riga 330), `locales/it.json` (`pdp_no_hook_note`) e `locales/en.default.json` (`pdp_no_hook_note`) è scritto **`4 mm`**.
   - **Giorni garanzia reso:** in roadmap, FAQ, Trust Bar e accordion PDP è **`15 giorni`**, mentre in `locales/it.json` (`adv_closing_sub`, `pdp_trust_guarantee`) e `locales/en.default.json` è scritto **`30 giorni` / `30-day`**.
2. **Sezione mancante rispetto alla Sezione 4.A:** `sections/sf-social-community.liquid` non è stata creata (valutare se serve o se restano sufficienti le recensioni con foto cliente).
3. **Asset fotografici ancora non processati:** nella cartella locale `img/` sono presenti scatti extra non ancora convertiti in `assets/` (es. `batty.png`, `gingerbread man.png`, `abidino_full`, `Caniko_Full`, `Eşşek_`, `Maymunko_`, `english season1.zip`, `raw/*.NEF`, `yazılı görseller/*`) oltre alle immagini SpongeBob da caricare quando pronte.
4. **Configurazione Admin Shopify (`nz0x9t-jp.myshopify.com`):** tema caricato come bozza `#213018476889`, ma restano da creare prodotti, collezioni (`starter`, `bundles`, `spongebob`, `seasonal`, `extras`, `upsell`), definizioni metafield (`custom.livello`, `custom.tempo_stimato`, `custom.eta_consigliata`, `custom.contenuto_kit`, `custom.tutorial_slug`), sconti automatici (Tris e Rosa omaggio), pagine `/pages/*`, menu di navigazione, traduzioni Translate & Adapt (EN), filtri Search & Discovery, pagamenti/spedizioni/IVA OSS, app recensioni/popup e pubblicazione finale del tema.

---

## 9. Aggiornamento tema live (2026-12-20)

- **Tema live scaricato e aggiornato:** `Selfiko-e53a186` (`#213799633241`) su `nz0x9t-jp.myshopify.com`.
- **Menu semplificato (desktop e mobile):** aggiunto il toggle `ky_show_collection_submenus` (default `false`) in `blocks/_header-menu.liquid`, `sections/header-group.json` e relative traduzioni schema (`locales/it.schema.json`, `locales/en.default.schema.json`). In `snippets/ky-curated-nav.liquid`, **«Tutti i Kit»** ora è un link diretto a `/collections/all` su desktop e mobile; le tendine e le sottovoci collezioni restano riattivabili dal Theme Editor quando le collezioni saranno popolate.
- **Fix traduzione mancante nel menu/footer:** risolto il bug di precedenza filtri Liquid `collections[handle].title | default: 'ky....' | t` in `snippets/ky-curated-nav.liquid` e `blocks/ky-footer-assistenza.liquid`, pre-traducendo le etichette di fallback (`fallback_*`) prima di applicare `| default:` ed `| escape`.
- **Scheda sconti multi-kit attivata:** riattivata `sf_bundle_builder` in `templates/index.json` (rimosso `"disabled": true`) con testo `Con 2 kit hai il 15% di sconto. Con 3 kit hai il 20%.` e aggiornato `assets/sf-bundle-builder.js` per consentire l'aggiunta al carrello a partire da 2 kit (regole di sconto Shopify, pagamenti e impostazioni admin invariati).
- **Verifica «Avvisami quando torna disponibile»:** Shopify non dispone di un'opzione nativa sulla scheda prodotto; `blocks/buy-buttons.liquid` mostra solo lo stato disabilitato `Esaurito`. Soluzioni disponibili: app Back-in-Stock dedicata (es. Klaviyo / Notify Me) oppure `{% form 'contact' %}` leggero su prodotto esaurito per notifica manuale.
