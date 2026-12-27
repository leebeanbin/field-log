  // Touch ripple (M3 state layer): a soft circle grows from where a button was pressed. Skipped under 움직임 줄이기.
  document.addEventListener("pointerdown", (e) => {
    const b = e.target instanceof Element && e.target.closest("button:not(:disabled), [role=button], label.hit");
    if (!b || document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (getComputedStyle(b).position === "static") b.style.position = "relative";
    const r = b.getBoundingClientRect(), d = Math.hypot(r.width, r.height) * 2;
    const host = document.createElement("span"), dot = document.createElement("span");
    host.className = "rp-host"; dot.className = "rp";
    Object.assign(dot.style, { width: d + "px", height: d + "px", left: e.clientX - r.left - d / 2 + "px", top: e.clientY - r.top - d / 2 + "px" });
    host.appendChild(dot); b.appendChild(host);
    setTimeout(() => host.remove(), 550);
  }, { passive: true });
  // The glass app bar gets its edge and shadow once the page scrolls under it.
  // Designer review: on a phone three bars stayed fixed (app bar, 근무 bar, tabs). Scrolling down past the first screen
  // slides the app bar away; any scroll up, the top of the page, or focus inside it brings it back.
  let lastY = 0;
  addEventListener("scroll", () => {
    const el = document.getElementById("appbar"), y = scrollY;
    if (!el) return;
    el.classList.toggle("scrolled", y > 4);
    const phone = innerWidth < 768, held = el.contains(document.activeElement);
    if (!phone || held || y < 160 || y < lastY - 6) el.classList.remove("away");
    else if (y > lastY + 6) el.classList.add("away");
    if (Math.abs(y - lastY) > 6) lastY = y;
  }, { passive: true });
  addEventListener("focusin", (e) => { const el = document.getElementById("appbar"); if (el?.contains(e.target)) el.classList.remove("away"); });

  ReactDOM.createRoot(document.getElementById("root")).render(html`<${App} />`);
