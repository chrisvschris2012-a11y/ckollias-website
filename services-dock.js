/* Route showcase links to the existing, canonical service drawers. */
document.addEventListener("DOMContentLoaded", () => {
  if (document.body?.dataset.page !== "home") return;
  const drawer = document.getElementById("serviceDrawer");
  const closeButton = document.getElementById("drawerClose");
  if (!drawer || !closeButton) return;

  const services = new Map(
    [...document.querySelectorAll(".area-row[data-service]")]
      .map(button => [button.dataset.service, button])
  );
  let returnFocus = null;

  function openService(key, activator) {
    const button = services.get(key);
    if (!button) return false;
    // Use the canonical homepage button so the original drawer, form,
    // service-specific contact mode, and consent-gated event stay intact.
    button.click();
    if (drawer.getAttribute("aria-hidden") !== "false") return false;
    returnFocus = activator || button;
    closeButton.focus({ preventScroll: true });
    return true;
  }

  for (const link of document.querySelectorAll(".services-dock-link[data-quick-service]")) {
    link.addEventListener("click", event => {
      if (event.defaultPrevented || event.button > 0 ||
          event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (openService(link.dataset.quickService, link)) event.preventDefault();
    });
  }

  function openLinkedService() {
    const match = /^#service-([a-z]+)$/.exec(window.location.hash);
    if (match) openService(match[1], null);
  }

  new MutationObserver(() => {
    if (drawer.getAttribute("aria-hidden") === "true" && returnFocus) {
      const target = returnFocus;
      returnFocus = null;
      target.focus({ preventScroll: true });
    }
  }).observe(drawer, { attributes: true, attributeFilter: ["aria-hidden"] });

  window.addEventListener("hashchange", openLinkedService);
  openLinkedService();
});
