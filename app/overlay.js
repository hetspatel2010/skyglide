// Corner shapes follow the system, as in Opensky's other windows.
if (!/Mac/.test(navigator.platform))
  document.documentElement.classList.add("win");
const place = (el, left, top, width, height) =>
  Object.assign(el.style, {
    left: left + "px",
    top: top + "px",
    width: width + "px",
    height: height + "px",
  });
function add(action) {
  const el = document.createElement("div");
  el.className = "mark " + action;
  document.body.append(el);
  return el;
}
// A box stands a little outside its target, but never off the screen.
function drawBox(el, x, y, w, h) {
  const edge = 4;
  const left = Math.max(edge, x - 10);
  const top = Math.max(edge, y - 10);
  const right = Math.min(innerWidth - edge, x + w + 10);
  const bottom = Math.min(innerHeight - edge, y + h + 10);
  place(el, left, top, Math.max(0, right - left), Math.max(0, bottom - top));
}
function drawLine(el, x, y, w, h) {
  place(el, x, y, w, h);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  svg.innerHTML = '<line x2="100%" y2="100%"/>';
  el.append(svg);
}
function drawCircle(el, x, y, w, h) {
  drawBox(el, x, y, w, h);
}
function drawArrow(el, x, y, w, h) {
  const minW = Math.max(8, w);
  const minH = Math.max(8, h);
  place(el, x, y, minW, minH);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  svg.innerHTML =
    '<defs><marker id="sg-arrow-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 9 5 L 0 9 z"/></marker></defs><line x1="0" y1="0" x2="' +
    w +
    '" y2="' +
    h +
    '" marker-end="url(#sg-arrow-head)"/>';
  el.append(svg);
}
function showToast(el, text) {
  el.textContent = text;
}
// SkyGlide's dedicated AI pointer. The tip sits on the exact target coordinate,
// keeping a crisp cyan-to-electric-indigo arrow, click ripple, and state badge.
let peak, pill;
function pointerMarkup() {
  return (
    '<span class="sg-ripple" aria-hidden="true"></span>' +
    '<svg viewBox="12 20 102 80" aria-hidden="true">' +
    '<defs><linearGradient id="sg-cursor-grad" x1="0%" y1="0%" x2="100%" y2="100%">' +
    '<stop offset="0%" style="stop-color: var(--color-ice)"/>' +
    '<stop offset="100%" style="stop-color: var(--color-indigo)"/>' +
    "</linearGradient></defs>" +
    '<path d="M18 87 65 29q4-5 7 1l37 57-38-24z" fill="url(#sg-cursor-grad)"/>' +
    '<polygon class="sg-wing" points="68,31 54,67 68,61"/>' +
    "</svg>" +
    '<em class="sg-pill" hidden></em>'
  );
}
function movePointer({ x, y, slow, speedMode, label }) {
  const at = `translate(${(x * innerWidth) / 1000}px, ${(y * innerHeight) / 1000}px)`;
  if (!peak?.isConnected) {
    peak = document.createElement("div");
    peak.innerHTML = pointerMarkup();
    peak.className = "pointer";
    pill = peak.querySelector(".sg-pill");
    document.body.append(peak);
    // The first time, it comes up from a little below.
    peak.style.transform = at + " translate(40px, 60px)";
    void peak.offsetWidth;
  }
  const pace =
    slow || speedMode === "deliberate"
      ? "slow"
      : speedMode === "balanced"
        ? "balanced"
        : "fast";
  peak.className = "pointer " + pace;
  if (pill) {
    const clean = typeof label === "string" ? label.trim() : "";
    pill.textContent = clean;
    pill.hidden = !clean;
  }
  peak.style.transform = at;
}
function tapPointer() {
  if (!peak) return;
  peak.classList.remove("tap");
  void peak.offsetWidth;
  peak.classList.add("tap");
}
function fadePointer() {
  if (peak?.isConnected) peak.classList.add("leaving");
}
sky.on("clear", () => {
  peak = null;
  pill = null;
  document.body.replaceChildren();
});
sky.on("mark", (s) => {
  if (s.action === "pointer") return movePointer(s);
  if (s.action === "tap") return tapPointer();
  if (s.action === "fade") return fadePointer();
  if (s.action === "numbers") {
    document.body.replaceChildren();
    for (const [i, { x, y }] of s.points.entries()) {
      const badge = add("number");
      badge.style.left = x + "px";
      badge.style.top = y + "px";
      badge.textContent = String(i + 1);
    }
    return;
  }
  const el = add(s.action);
  if (s.action === "toast") return showToast(el, s.text);
  const x = (s.x * innerWidth) / 1000;
  const y = (s.y * innerHeight) / 1000;
  if (s.action === "label") {
    place(el, x, y, 0, 0);
    return placeLabel(el, s);
  }
  const w = ((s.w || 0) * innerWidth) / 1000;
  const h = ((s.h || 0) * innerHeight) / 1000;
  if (s.action === "line") drawLine(el, x, y, w, h);
  else if (s.action === "circle") drawCircle(el, x, y, w, h);
  else if (s.action === "arrow") drawArrow(el, x, y, w, h);
  else drawBox(el, x, y, w, h);
  if (s.text) placeCaption(el, s.text);
});
