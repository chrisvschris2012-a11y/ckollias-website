/* A single service reveal, triggered by the first real downward scroll. */
(() => {
  "use strict";
  const root = document.documentElement;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Without motion (or if JavaScript is unavailable), the service buttons
  // remain visible and usable in their normal layout.
  if (motion.matches) return;
  root.classList.add("hero-services-waiting");

  let played = false;
  let previousY = window.scrollY;
  let ready = document.readyState !== "loading";
  let userDownUntil = 0;
  let ignoreNavigationUntil = 0;
  let touchY = null;
  const passive = { passive: true };

  function show(animate) {
    if (played) return;
    played = true;
    root.classList.remove("hero-services-waiting");
    if (animate && !motion.matches) root.classList.add("hero-services-playing");
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("touchmove", onTouchMove);
    window.removeEventListener("touchend", onTouchEnd);
    window.removeEventListener("touchcancel", onTouchEnd);
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("click", onAnchor, true);
    window.removeEventListener("hashchange", ignoreNavigation);
    motion.removeEventListener?.("change", onMotionChange);
  }

  function markDown() {
    userDownUntil = performance.now() + 1500;
  }

  function ignoreNavigation() {
    userDownUntil = 0;
    ignoreNavigationUntil = performance.now() + 1800;
  }

  function onAnchor(event) {
    const link = event.target?.closest?.('a[href^="#"]');
    if (link) ignoreNavigation();
  }

  function onWheel(event) {
    if (!event.ctrlKey && event.deltaY > 0 &&
        Math.abs(event.deltaY) >= Math.abs(event.deltaX)) markDown();
    else if (event.deltaY < 0 || event.ctrlKey) userDownUntil = 0;
  }

  function onTouchStart(event) {
    touchY = event.touches.length === 1 ? event.touches[0].clientY : null;
  }
  function onTouchMove(event) {
    if (touchY === null || event.touches.length !== 1) {
      touchY = null;
      userDownUntil = 0;
      return;
    }
    const next = event.touches[0].clientY;
    if (touchY - next > 4) markDown();
    else if (next - touchY > 4) userDownUntil = 0;
    touchY = next;
  }
  function onTouchEnd() { touchY = null; }

  function onKey(event) {
    if (event.target?.closest?.("input,textarea,select,button,[contenteditable]")) return;
    if (event.key === "ArrowDown" || event.key === "PageDown" ||
        (event.key === " " && !event.shiftKey)) markDown();
  }

  function onScroll() {
    const current = window.scrollY;
    const movedDown = current > previousY;
    previousY = current;
    if (!movedDown) return;
    const now = performance.now();
    // Native scrollbar and keyboard scrolling also work. Ignore initial
    // browser scroll restoration and automatic in-page anchor navigation.
    if (userDownUntil > now || (ready && now > ignoreNavigationUntil)) show(true);
  }

  function onMotionChange(event) {
    if (event.matches) show(false);
  }

  document.addEventListener("DOMContentLoaded", () => {
    previousY = window.scrollY;
    ready = true;
  }, { once: true });
  window.addEventListener("pageshow", () => {
    previousY = window.scrollY;
    if (window.location.hash && !played) ignoreNavigation();
  }, { once: true });
  window.addEventListener("scroll", onScroll, passive);
  window.addEventListener("wheel", onWheel, passive);
  window.addEventListener("touchstart", onTouchStart, passive);
  window.addEventListener("touchmove", onTouchMove, passive);
  window.addEventListener("touchend", onTouchEnd, passive);
  window.addEventListener("touchcancel", onTouchEnd, passive);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("click", onAnchor, true);
  window.addEventListener("hashchange", ignoreNavigation);
  motion.addEventListener?.("change", onMotionChange);
})();
