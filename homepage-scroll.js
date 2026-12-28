/* Homepage-only, gentle forward snapping after a manual downward scroll. */
(() => {
  "use strict";

  if (document.body?.dataset.page !== "home") return;
  const sections = [...document.querySelectorAll("main > section")];
  const header = document.querySelector(".site-header");
  if (sections.length < 2) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.scrollingElement || document.documentElement;
  const passive = { passive: true };
  const settleDelay = 140;
  const intentDuration = 1500;
  let previousY = window.scrollY;
  let downwardIntentUntil = 0;
  let snapLockUntil = 0;
  let timer = 0;
  let touch = null;
  let lastDirection = 0;

  const clearTimer = () => {
    window.clearTimeout(timer);
    timer = 0;
  };

  function resetIntent() {
    downwardIntentUntil = 0;
    lastDirection = 0;
    clearTimer();
  }

  function isInteractive(node) {
    return Boolean(node?.closest?.(
      "input, textarea, select, [contenteditable], [role='dialog'], .drawer, .main-nav.open, [aria-modal='true']"
    ));
  }

  function canSnap() {
    return !reducedMotion.matches &&
      !document.body.classList.contains("drawer-open") &&
      !document.querySelector(".main-nav.open") &&
      !isInteractive(document.activeElement);
  }

  function snapAfterManualScroll() {
    timer = 0;
    const now = performance.now();
    if (lastDirection !== 1 || now > downwardIntentUntil ||
        now < snapLockUntil || !canSnap()) return;

    const viewportHeight = window.innerHeight;
    const viewportTop = Math.max(0,
      Math.min(viewportHeight, header?.getBoundingClientRect().bottom || 0));
    const usableHeight = viewportHeight - viewportTop;
    if (usableHeight <= 0) return;

    const currentY = window.scrollY;
    const maxY = Math.max(0, root.scrollHeight - viewportHeight);

    // Skip sections already passed so a long section can be read normally.
    for (const section of sections.slice(1)) {
      const rect = section.getBoundingClientRect();
      if (rect.top <= viewportTop + 8 || rect.top >= viewportHeight) continue;
      const visible = Math.max(0, Math.min(rect.bottom, viewportHeight) -
        Math.max(rect.top, viewportTop));
      if (visible <= usableHeight * 0.5) continue;

      const target = Math.min(maxY, Math.max(0, currentY + rect.top - viewportTop));
      if (target <= currentY + 8) return;

      // Programmatic movement must not trigger another automatic section jump.
      resetIntent();
      snapLockUntil = now + 800;
      window.scrollTo({ top: target, behavior: "smooth" });
      return;
    }
  }

  function markDownwardIntent() {
    if (canSnap() && performance.now() >= snapLockUntil) {
      downwardIntentUntil = performance.now() + intentDuration;
    }
  }

  window.addEventListener("wheel", (event) => {
    if (event.ctrlKey || isInteractive(event.target)) {
      resetIntent();
      return;
    }
    if (event.deltaY > 0 && Math.abs(event.deltaY) >= Math.abs(event.deltaX)) {
      markDownwardIntent();
    } else if (event.deltaY < 0) {
      resetIntent();
    }
  }, passive);

  window.addEventListener("touchstart", (event) => {
    resetIntent();
    touch = event.touches.length === 1 && !isInteractive(event.target)
      ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
  }, passive);

  window.addEventListener("touchmove", (event) => {
    if (!touch || event.touches.length !== 1) {
      resetIntent();
      touch = null;
      return;
    }
    const point = event.touches[0];
    const dy = touch.y - point.clientY;
    const dx = Math.abs(touch.x - point.clientX);
    if (dy > 4 && dy > dx) markDownwardIntent();
    else if (dy < -4 || dx > Math.abs(dy)) resetIntent();
    touch = { x: point.clientX, y: point.clientY };
  }, passive);

  window.addEventListener("touchend", () => { touch = null; }, passive);
  window.addEventListener("touchcancel", () => {
    touch = null;
    resetIntent();
  }, passive);

  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    const difference = y - previousY;
    previousY = y;
    if (difference < 0) {
      resetIntent();
      return;
    }
    if (difference === 0) return;
    lastDirection = 1;
    clearTimer();
    const now = performance.now();
    if (now <= downwardIntentUntil && now >= snapLockUntil && canSnap()) {
      // Allow native touch/trackpad momentum to settle before the gentle nudge.
      downwardIntentUntil = now + intentDuration;
      timer = window.setTimeout(snapAfterManualScroll, settleDelay);
    }
  }, passive);

  // Keyboard, navigation, focus, split-screen/resize and overlays remain native.
  document.addEventListener("keydown", resetIntent, true);
  document.addEventListener("click", resetIntent, true);
  document.addEventListener("focusin", resetIntent, true);
  window.addEventListener("hashchange", resetIntent);
  window.addEventListener("resize", () => {
    previousY = window.scrollY;
    resetIntent();
  }, passive);
  reducedMotion.addEventListener?.("change", resetIntent);
})();
