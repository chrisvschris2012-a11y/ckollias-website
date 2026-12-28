/* Restored short UI feedback from the original site prototype.
   Pure Web Audio, no downloads, tracking or autoplay. */
(() => {
  "use strict";
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;

  let enabled = true;
  try { enabled = localStorage.getItem("ckSound") !== "off"; } catch {}
  let context = null;
  let master = null;
  let toggle = null;

  // Original quiet, short sine feedback; not background music.
  const patterns = {
    tap: [[290, .07, .075, 0], [410, .07, .045, .025]],
    open: [[300, .1, .09, 0], [445, .14, .07, .045], [580, .18, .05, .09]],
    success: [[430, .12, .08, 0], [560, .16, .07, .09], [690, .22, .055, .18]],
    toggle: [[470, .11, .07, 0]]
  };

  function prepare() {
    if (!enabled) return false;
    try {
      if (!context) {
        context = new Context();
        master = context.createGain();
        master.gain.value = 1;
        master.connect(context.destination);
      }
      if (context.state === "suspended") context.resume().catch(() => {});
      return true;
    } catch { return false; }
  }

  function play(kind = "tap") {
    const notes = Object.prototype.hasOwnProperty.call(patterns, kind) ? patterns[kind] : null;
    if (!notes || !prepare()) return;
    try {
      const t = context.currentTime + .005;
      for (const [frequency, duration, volume, delay] of notes) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const start = t + delay;
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + .01);
        gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
        oscillator.connect(gain);
        gain.connect(master);
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
        oscillator.start(start);
        oscillator.stop(start + duration + .05);
      }
    } catch {}
  }

  function updateToggle() {
    if (master) master.gain.value = enabled ? 1 : 0;
    if (!toggle) return;
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.title = enabled ? "Σίγαση ήχων κουμπιών" : "Ενεργοποίηση ήχων κουμπιών";
  }

  function setup() {
    const header = document.querySelector(".header-actions");
    if (!header) return;
    toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "ui-sound-toggle";
    toggle.setAttribute("aria-label", "Ήχοι κουμπιών");
    toggle.setAttribute("data-ui-sound-toggle", "");
    // Fixed local icon markup. The other career ambient switch is unchanged.
    toggle.innerHTML = '<svg class="ui-sound-on" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4ZM16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/></svg><svg class="ui-sound-off" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Zm12 1 5 5m0-5-5 5"/></svg>';
    header.prepend(toggle);
    updateToggle();
    toggle.addEventListener("click", () => {
      enabled = !enabled;
      try { localStorage.setItem("ckSound", enabled ? "on" : "off"); } catch {}
      updateToggle();
      if (enabled) play("toggle");
    });
  }

  // Delegation covers present and later-created controls, including forms,
  // both consent choices equally, menus, filters, and button-styled links.
  document.addEventListener("click", event => {
    if (!event.isTrusted) return;
    const control = event.target?.closest?.(
      "button, input[type='button'], input[type='submit'], input[type='reset'], a[href], [role='button'], .knowledge-open, summary"
    );
    if (!control || control.disabled || control.getAttribute("aria-disabled") === "true" ||
        control.matches("[data-ui-sound-toggle]")) return;
    // The existing successful drawer-open functions play the distinct open
    // sound, so never play two sounds for the same action.
    if (control.matches("[data-service], .knowledge-open, [data-knowledge-index]")) {
      prepare();
      return;
    }
    play("tap");
  }, true);
  document.addEventListener("change", event => {
    if (event.isTrusted && event.target?.matches?.("select, input[type='checkbox'], input[type='radio']")) play("tap");
  }, true);
  document.addEventListener("submit", event => {
    if (event.isTrusted) prepare();
  }, true);
  window.addEventListener("storage", event => {
    if (event.key !== "ckSound" && event.key !== null) return;
    try { enabled = localStorage.getItem("ckSound") !== "off"; } catch { return; }
    updateToggle();
  });

  window.ckolliasUISound = Object.freeze({ play });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup, { once: true });
  else setup();
})();
