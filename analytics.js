/* ckollias.gr: opt-in site analytics. No Google tag until valid consent. */
(() => {
  "use strict";
  const MEASUREMENT_ID = "G-7EC3XC9VQS"; // ckollias.gr web measurement ID.
  const allowedPages = new Map([
    ["/", "/"], ["/index.html", "/"], ["/career.html", "/career.html"],
    ["/knowledge.html", "/knowledge.html"], ["/privacy.html", "/privacy.html"],
    ["/career", "/career.html"], ["/career/", "/career.html"],
    ["/knowledge", "/knowledge.html"], ["/knowledge/", "/knowledge.html"],
    ["/privacy", "/privacy.html"], ["/privacy/", "/privacy.html"]
  ]);
  if (!/^G-[A-Z0-9]+$/.test(MEASUREMENT_ID) ||
      !["ckollias.gr", "www.ckollias.gr"].includes(location.hostname) ||
      !allowedPages.has(location.pathname)) return;
  const consentKey = "ckolliasAnalyticsConsentV1";
  const maxAge = 60 * 24 * 60 * 60 * 1000;
  let consent = null;
  let tagLoaded = false;
  let pageSent = false;
  let consentTime = 0;
  let tagNode = null;
  const allowedEvents = new Set([
    "contact_phone_click", "contact_email_click", "service_details_open",
    "knowledge_details_open", "contact_form_start", "contact_form_success",
    "career_form_start", "career_form_success", "newsletter_form_start", "newsletter_form_success"
  ]);
  // Static public page identifiers only. No path/query/fragment values or form contents.
  const pageUrl = "https://www.ckollias.gr" + allowedPages.get(location.pathname);
  const sanitizedReferrer = (() => {
    try {
      const url = new URL(document.referrer);
      if (!["http:", "https:"].includes(url.protocol)) return "";
      if (["ckollias.gr", "www.ckollias.gr"].includes(url.hostname))
        return "https://www.ckollias.gr" + (allowedPages.get(url.pathname) || "/");
      return url.origin;
    } catch { return ""; }
  })();
  const consentValues = (stats) => ({
    analytics_storage: stats ? "granted" : "denied",
    ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied"
  });
  const willTrack = () => consent === "allow" && Date.now() - consentTime < maxAge;
  function gtag() {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(arguments);
  }
  function send(name) {
    if (consent === "allow" && !willTrack()) { window["ga-disable-" + MEASUREMENT_ID] = true; clearAnalyticsCookies(); consent = null; banner.hidden = false; return; }
    if (!willTrack() || !tagLoaded || !allowedEvents.has(name)) return;
    gtag("event", name);
  }
  function readConsent() {
    try {
      const saved = JSON.parse(localStorage.getItem(consentKey) || "null");
      if (saved && ["allow","deny"].includes(saved.choice) &&
          Number.isFinite(saved.time) && saved.time <= Date.now() &&
          Date.now() - saved.time < maxAge) { consentTime = saved.time; return saved.choice; }
    } catch {}
    return null;
  }
  function loadTag() {
    if (!willTrack() || tagLoaded) return;
    window["ga-disable-" + MEASUREMENT_ID] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = gtag;
    gtag("consent", "default", consentValues(false));
    gtag("consent", "update", consentValues(true));
    gtag("set", "ads_data_redaction", true);
    gtag("set", "url_passthrough", false);
    gtag("js", new Date());
    gtag("config", MEASUREMENT_ID, {
      send_page_view: false, allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: pageUrl, page_referrer: sanitizedReferrer,
      cookie_expires: 60 * 24 * 60 * 60, cookie_update: false,
      cookie_flags: "SameSite=Lax;Secure"
    });
    tagLoaded = true;
    if (!pageSent) {
      pageSent = true;
      gtag("event", "page_view", {page_location: pageUrl, page_referrer: sanitizedReferrer});
    }
    tagNode = document.createElement("script");
    tagNode.async = true;
    tagNode.referrerPolicy = "no-referrer";
    tagNode.src = "https://www.googletagmanager.com/gtag/js?id=" + MEASUREMENT_ID;
    document.head.appendChild(tagNode);
  }
  function clearAnalyticsCookies() {
    const names = document.cookie.split(";").map(v => v.split("=")[0].trim())
      .filter(n => n === "_ga" || n.startsWith("_ga_"));
    for (const name of names) {
      for (const domain of ["", "; domain=ckollias.gr", "; domain=www.ckollias.gr"]) {
        try {
          document.cookie = name + "=; Max-Age=0; path=/" + domain + "; SameSite=Lax; Secure";
        } catch {}
      }
    }
  }
  // A first or changed preference is an operational count, not a visitor identity.
  // Never send the current page, referrer, form contents, cookies, or any identifier.
  function reportChoice(choice) {
    if (choice !== "allow" && choice !== "deny") return;
    try {
      void fetch(choice === "allow" ? "/consent-metrics/allow.txt" : "/consent-metrics/deny.txt", {
        method: "GET", credentials: "omit", cache: "no-store",
        referrerPolicy: "no-referrer", mode: "same-origin", keepalive: true
      }).catch(() => {});
    } catch {}
  }
  function setChoice(choice) {
    const changed = consent !== choice;
    consent = choice;
    consentTime = Date.now();
    let persisted = false;
    try { localStorage.setItem(consentKey, JSON.stringify({choice, time: consentTime})); persisted = true; } catch {}
    if (changed) reportChoice(choice);
    if (choice === "allow") {
      if (tagLoaded) {
        window["ga-disable-" + MEASUREMENT_ID] = false;
        gtag("consent", "update", consentValues(true));
      } else loadTag();
    } else {
      window["ga-disable-" + MEASUREMENT_ID] = true;
      // Disable reporting immediately. Reload after revocation to remove the running library.
      const wasLoaded = tagLoaded;
      clearAnalyticsCookies();
      if (tagNode) tagNode.remove();
      if (wasLoaded) {
        if (persisted) location.reload();
        else banner.hidden = false;
        return;
      }
    }
    banner.hidden = true;
  }
  const banner = document.createElement("section");
  banner.className = "analytics-consent";
  banner.setAttribute("aria-label", "Προαιρετικά στατιστικά επισκεψιμότητας");
  banner.hidden = true;
  // Constant first-party markup, never sourced from user inputs.
  banner.innerHTML = '<div class="analytics-consent-copy"><strong>Στατιστικά επισκεψιμότητας (προαιρετικά)</strong><p>Με την άδειά σου, το Google Analytics μάς βοηθά να καταλάβουμε ποιες σελίδες και λειτουργίες είναι χρήσιμες. Δεν καταγράφουμε περιεχόμενο φορμών και δεν κάνουμε διαφημιστική παρακολούθηση. Μετράμε συνολικά τις επιλογές σου στον δικό μας διακομιστή, χωρίς πρόσθετα αναγνωριστικά. Μπορείς να συνεχίσεις είτε αποδεχτείς είτε αρνηθείς. <a href="/privacy.html#analytics">Πολιτική Απορρήτου</a></p></div><div class="analytics-consent-actions"><button type="button" data-analytics-choice="deny">Απόρριψη στατιστικών</button><button type="button" data-analytics-choice="allow">Αποδοχή στατιστικών</button></div>';
  document.body.appendChild(banner);
  banner.addEventListener("click", e => {
    const choice = e.target?.closest?.("[data-analytics-choice]")?.dataset.analyticsChoice;
    if (choice === "allow" || choice === "deny") setChoice(choice);
  });
  const footer = document.querySelector(".footer-bottom") || document.querySelector(".career-legal-link") || document.querySelector("footer");
  const prefs = document.createElement("button");
  prefs.type = "button";
  prefs.className = "analytics-preferences";
  prefs.textContent = "Ρυθμίσεις στατιστικών";
  prefs.addEventListener("click", () => { banner.hidden = !banner.hidden; if (!banner.hidden) banner.querySelector("button")?.focus(); });
  if (footer) footer.prepend(prefs); else document.body.appendChild(prefs);
  consent = readConsent();
  if (consent === "allow") loadTag();
  else {
    window["ga-disable-" + MEASUREMENT_ID] = true;
    clearAnalyticsCookies();
    banner.hidden = consent !== null;
  }

  document.addEventListener("click", e => {
    const a = e.target?.closest?.("a[href]");
    if (!a) return;
    const href = a.getAttribute("href") || "";
    if (/^tel:/i.test(href)) send("contact_phone_click");
    else if (/^mailto:/i.test(href)) send("contact_email_click");
  }, true);
  const formTypes = new Map([
    ["homepage-contact", "contact"], ["service-interest", "contact"],
    ["knowledge-contact", "contact"], ["career-interest", "career"],
    ["knowledge-newsletter", "newsletter"]
  ]);
  const started = new WeakSet();
  function typeFor(form) {
    return form?.matches(".js-netlify-form") ? formTypes.get(form.querySelector('input[type="hidden"][name="form-name"]')?.value) : undefined;
  }
  document.addEventListener("focusin", e => {
    if (!willTrack()) return;
    const field = e.target?.closest?.("input:not([type=hidden]), textarea, select");
    const form = field?.closest("form");
    const type = typeFor(form);
    if (!type || started.has(form)) return;
    started.add(form);
    send(type + "_form_start");
  });
  function formSuccess(form) {
    const type = typeFor(form);
    if (type) send(type + "_form_success");
  }
  window.ckolliasAnalytics = Object.freeze({ track: send, formSuccess });
  window.addEventListener("storage", e => {
    if (e.key !== consentKey && e.key !== null) return;
    const updated = readConsent();
    if (updated === "allow") {
      // Apply the stored choice on a reload rather than replaying earlier actions.
      if (consent !== "allow") location.reload();
    } else {
      consent = updated;
      window["ga-disable-" + MEASUREMENT_ID] = true;
      clearAnalyticsCookies();
      if (tagLoaded) location.reload();
      else banner.hidden = updated !== null;
    }
  });
})();
