/* Homepage-only, bidirectional section settling to the first readable line. */
(() => {
  "use strict";

  if (document.body?.dataset.page !== "home") return;
  const sections = [...document.querySelectorAll("main > section")];
  const header = document.querySelector(".site-header");
  if (sections.length < 2) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.scrollingElement || document.documentElement;
  const passive = { passive: true };
  const settleDelay = 110;
  const intentDuration = 1500;
  let previousY = window.scrollY;
  let intentUntil = 0;
  let intentDirection = 0;
  let lastDirection = 0;
  let timer = 0;
  let touch = null;
  let animation = null;

  function clearTimer() {
    window.clearTimeout(timer);
    timer = 0;
  }

  function resetIntent() {
    intentUntil = 0;
    intentDirection = 0;
    lastDirection = 0;
    clearTimer();
  }

  function stopGlide() {
    if (animation) {
      window.cancelAnimationFrame(animation.frame);
      animation = null;
    }
    previousY = window.scrollY;
  }

  function resetNavigation() {
    stopGlide();
    resetIntent();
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

  function sectionTarget(section) {
    // All homepage sections have a first title/label. Offset geometry ignores
    // the temporary translateY of the existing reveal-in animations.
    const firstLine = section.querySelector(".section-label, .eyebrow, h1, h2");
    let top = 0;
    if (firstLine) {
      for (let node = firstLine; node; node = node.offsetParent) {
        top += node.offsetTop;
      }
    } else {
      top = window.scrollY + section.getBoundingClientRect().top;
    }
    const headerBottom = Math.max(0,
      Math.min(window.innerHeight, header?.getBoundingClientRect().bottom || 0));
    const maxY = Math.max(0, root.scrollHeight - window.innerHeight);
    // Keep a small, readable gap below the fixed navigation, not a whole
    // section's decorative top padding.
    return Math.min(maxY, Math.max(0, top - headerBottom - 10));
  }

  function glideTo(section) {
    const startY = window.scrollY;
    const distance = sectionTarget(section) - startY;
    if (Math.abs(distance) < 9) return;
    resetIntent();

    // Explicit frames override the page's native smooth scrolling. A slower,
    // eased glide gives the incoming section time to reveal its content.
    const duration = Math.min(1750, Math.max(680, 580 + Math.abs(distance) * 1.05));
    const glide = { frame: 0, startTime: null };
    animation = glide;

    function frame(timestamp) {
      if (animation !== glide) return;
      if (!canSnap()) {
        resetNavigation();
        return;
      }
      if (glide.startTime === null) glide.startTime = timestamp;
      const progress = Math.min(1, (timestamp - glide.startTime) / duration);
      const eased = 0.5 - Math.cos(progress * Math.PI) / 2;
      // Recalculate the destination as layout settles (including the hero's
      // new expanding showcase), so the last frame lands on the actual line.
      const target = sectionTarget(section);
      const y = progress === 1 ? target : startY + (target - startY) * eased;
      window.scrollTo({ top: y, behavior: "instant" });
      if (progress < 1) {
        glide.frame = window.requestAnimationFrame(frame);
      } else {
        animation = null;
        previousY = window.scrollY;
      }
    }
    glide.frame = window.requestAnimationFrame(frame);
  }

  function snapAfterManualScroll() {
    timer = 0;
    if (touch || animation || !canSnap() ||
        !intentDirection || intentDirection !== lastDirection ||
        performance.now() > intentUntil) return;

    const viewportHeight = window.innerHeight;
    const viewportTop = Math.max(0,
      Math.min(viewportHeight, header?.getBoundingClientRect().bottom || 0));
    const usableHeight = viewportHeight - viewportTop;
    if (usableHeight <= 0) return;

    const currentY = window.scrollY;
    const candidates = intentDirection > 0
      ? sections.slice(1)
      : sections.slice(0, -1).reverse();

    for (const section of candidates) {
      const rect = section.getBoundingClientRect();
      const visible = Math.max(0, Math.min(rect.bottom, viewportHeight) -
        Math.max(rect.top, viewportTop));
      if (visible <= usableHeight * 0.5) continue;

      if (intentDirection > 0) {
        // Only an incoming section whose first line is still below the header.
        if (rect.top >= viewportHeight || rect.bottom <= viewportTop) continue;
      } else {
        // A previous section is entering from above. Its first line, not its
        // bottom edge, is the destination even when the section is tall.
        if (rect.bottom >= viewportHeight - 8 || rect.bottom <= viewportTop ||
            rect.top >= viewportTop - 8) continue;
      }

      const target = sectionTarget(section);
      if ((target - currentY) * intentDirection <= 8) continue;
      glideTo(section);
      return;
    }
  }

  function markIntent(direction) {
    // Every intentional wheel/touch movement may take control back instantly.
    if (animation) stopGlide();
    if (!canSnap()) {
      resetIntent();
      return;
    }
    if (direction !== intentDirection) {
      clearTimer();
      lastDirection = 0;
    }
    intentDirection = direction;
    intentUntil = performance.now() + intentDuration;
  }

  function scheduleSettle() {
    clearTimer();
    if (!touch && intentDirection && intentDirection === lastDirection &&
        performance.now() <= intentUntil && canSnap()) {
      timer = window.setTimeout(snapAfterManualScroll, settleDelay);
    }
  }

  window.addEventListener("wheel", (event) => {
    if (event.ctrlKey || isInteractive(event.target)) {
      resetNavigation();
      return;
    }
    if (Math.abs(event.deltaY) >= Math.abs(event.deltaX) && event.deltaY !== 0) {
      markIntent(Math.sign(event.deltaY));
    } else {
      resetNavigation();
    }
  }, passive);

  window.addEventListener("touchstart", (event) => {
    resetNavigation();
    touch = event.touches.length === 1 && !isInteractive(event.target)
      ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
  }, passive);

  window.addEventListener("touchmove", (event) => {
    if (!touch || event.touches.length !== 1) {
      resetNavigation();
      touch = null;
      return;
    }
    const point = event.touches[0];
    const dy = touch.y - point.clientY;
    const dx = Math.abs(touch.x - point.clientX);
    if (Math.abs(dy) > 4 && Math.abs(dy) > dx) markIntent(Math.sign(dy));
    else if (dx > Math.abs(dy)) resetIntent();
    touch = { x: point.clientX, y: point.clientY };
  }, passive);

  window.addEventListener("touchend", () => {
    touch = null;
    scheduleSettle();
  }, passive);
  window.addEventListener("touchcancel", () => {
    touch = null;
    resetNavigation();
  }, passive);

  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    const difference = y - previousY;
    previousY = y;
    if (animation || difference === 0) return;
    const direction = Math.sign(difference);
    if (direction !== intentDirection) {
      resetIntent();
      return;
    }
    lastDirection = direction;
    if (performance.now() <= intentUntil) {
      // Wait until native touch/trackpad momentum has settled.
      intentUntil = performance.now() + intentDuration;
      scheduleSettle();
    }
  }, passive);

  // Keyboard, anchors, scrollbars, focus changes, overlays and resize
  // keep their native behavior, and interrupt any running glide.
  document.addEventListener("keydown", resetNavigation, true);
  document.addEventListener("pointerdown", resetNavigation, true);
  document.addEventListener("click", resetNavigation, true);
  document.addEventListener("focusin", resetNavigation, true);
  window.addEventListener("hashchange", resetNavigation);
  window.addEventListener("resize", resetNavigation, passive);
  reducedMotion.addEventListener?.("change", resetNavigation);
})();
