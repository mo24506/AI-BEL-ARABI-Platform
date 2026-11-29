/* =====================================================================
   AI Biovision Tickets — spin wheel
   ---------------------------------------------------------------------
   • One spin per person: saved in this browser (survives refresh) AND
     tied to the phone number through a shared online counter, so the
     same number can't spin again from another browser or device.
   • Free ticket: max 20 winners in total (shared online counter).
     If 20 are gone, or the counter can't be reached, a "free ticket"
     spin becomes 50% instead.
   • "Better luck next time" is on the wheel but never wins.
   • Odds (when free tickets remain): 50% → 40, 20% → 30, 10% → 22, free → 8
   ===================================================================== */
(function () {
  "use strict";
  const A = window.AIB;
  const root = document.getElementById("spinWheel");
  if (!root || !A) return;
  const { $, esc, icon } = A;

  const CFG = {
    ns: "aibelaraby-biovision-2026",          // change to start a fresh campaign
    freeLimit: 20,
    odds: [["p50", 40], ["p20", 30], ["p10", 22], ["free", 8]],
    api: "https://abacus.jasoncameron.dev"
  };
  const SEG = [
    { id: "p10", label: "10%", sub: "OFF", color: "#bf182a" },
    { id: "p50", label: "50%", sub: "OFF", color: "#0f0f11" },
    { id: "free", label: "FREE", sub: "TICKET", color: "#d9a441" },
    { id: "p20", label: "20%", sub: "OFF", color: "#7f0e1b" },
    { id: "none", label: "Better luck", sub: "next time", color: "#2e2e35" }
  ];
  const TEXT = {
    p10: ["10% off", "You won 10% off your AI Biovision ticket."],
    p20: ["20% off", "You won 20% off your AI Biovision ticket."],
    p50: ["50% off", "You won 50% off your AI Biovision ticket!"],
    free: ["A free ticket!", "You won a free AI Biovision ticket. Only 20 people can win this."]
  };
  const KEY = "aib:biovision:spin";

  /* ---------- saved result (localStorage + cookie) ---------- */
  const readSaved = () => {
    try { const v = localStorage.getItem(KEY); if (v) return JSON.parse(v); } catch (e) {}
    const m = document.cookie.match(/(?:^|; )aibspin=([^;]+)/);
    if (m) { try { return JSON.parse(decodeURIComponent(m[1])); } catch (e) {} }
    return null;
  };
  const save = (r) => {
    const s = JSON.stringify(r);
    try { localStorage.setItem(KEY, s); } catch (e) {}
    document.cookie = "aibspin=" + encodeURIComponent(s) + "; max-age=31536000; path=/; SameSite=Lax";
  };

  /* ---------- shared counter ---------- */
  const hit = (key) => fetch(`${CFG.api}/hit/${CFG.ns}/${key}`, { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => Number(j.value));
  const sha = async (s) => {
    try {
      const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(CFG.ns + s));
      return Array.from(new Uint8Array(b)).slice(0, 10).map((x) => x.toString(16).padStart(2, "0")).join("");
    } catch (e) { return s.replace(/\D/g, ""); }
  };

  const pick = () => {
    const tot = CFG.odds.reduce((a, o) => a + o[1], 0);
    let r = Math.random() * tot;
    for (const [id, w] of CFG.odds) { if ((r -= w) < 0) return id; }
    return "p50";
  };
  const code = (id) => "BV-" + id.replace("p", "").toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();

  /* ---------- render ---------- */
  const n = SEG.length, ang = 360 / n, R = 150, C = 160;
  const pt = (a, r) => [C + r * Math.sin(a * Math.PI / 180), C - r * Math.cos(a * Math.PI / 180)];
  const slices = SEG.map((s, i) => {
    const a0 = i * ang, a1 = a0 + ang, [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), mid = a0 + ang / 2;
    const [tx, ty] = pt(mid, R * 0.62), small = s.id === "none";
    return `<path d="M${C},${C} L${x0},${y0} A${R},${R} 0 0 1 ${x1},${y1} Z" fill="${s.color}" stroke="#fff" stroke-width="3"/>
      <g transform="rotate(${mid} ${tx} ${ty})"><text x="${tx}" y="${ty - (small ? 4 : 2)}" text-anchor="middle" fill="${s.id === "free" ? "#1a0a0e" : "#fff"}" font-family="Bricolage Grotesque, system-ui, sans-serif" font-weight="800" font-size="${small ? 13 : 26}">${s.label}</text>
      <text x="${tx}" y="${ty + (small ? 12 : 18)}" text-anchor="middle" fill="${s.id === "free" ? "#1a0a0e" : "rgba(255,255,255,.8)"}" font-family="IBM Plex Mono, monospace" font-size="${small ? 10 : 11}" letter-spacing="1.5">${s.sub}</text></g>`;
  }).join("");
  const dots = Array.from({ length: 20 }, (_, i) => { const [x, y] = pt(i * 18, 156); return `<circle cx="${x}" cy="${y}" r="3.2" fill="${i % 2 ? "#d9a441" : "#fff"}"/>`; }).join("");

  root.innerHTML = `
    <div class="wrap sw-grid">
      <div class="sw-copy">
        <span class="sw-tag">${icon("spark")} Limited offer</span>
        <h2>AI Biovision <em>Tickets</em><br>Spin Wheel</h2>
        <p>Spin once for a discount on your AI Biovision ticket, or win one of only <b>${CFG.freeLimit} free tickets</b>.</p>
        <div id="swPanel"></div>
      </div>
      <div class="sw-stage">
        <div class="sw-pointer" aria-hidden="true"></div>
        <svg class="sw-wheel" id="swWheel" viewBox="0 0 320 320" role="img" aria-label="Prize wheel: 10%, 50%, free ticket, 20%, better luck next time">
          <circle cx="160" cy="160" r="159" fill="#1a1a1f"/>${slices}${dots}
        </svg>
        <button class="sw-hub" id="swHub" aria-label="Spin">SPIN</button>
      </div>
    </div>`;

  const panel = $("#swPanel"), wheel = $("#swWheel"), hub = $("#swHub");

  function showResult(r, fresh) {
    hub.disabled = true; hub.textContent = "✓";
    const [t, d] = TEXT[r.prize] || TEXT.p10;
    panel.innerHTML = `<div class="sw-result ${fresh ? "pop" : ""}">
      <span class="sw-r-k">${fresh ? "Congratulations" : "You already spun"}</span>
      <b>${esc(t)}</b><p>${esc(d)}</p>
      <div class="sw-code"><span>Your code</span><strong>${esc(r.code)}</strong><button type="button" id="swCopy">${icon("copy")} Copy</button></div>
      <p class="sw-how">Send this code and your name on WhatsApp to claim your prize.</p>
      <a class="btn btn-primary" href="${A.phoneHref()}" target="_blank" rel="noopener">${icon("chat")} Claim on WhatsApp</a>
    </div>`;
    $("#swCopy").addEventListener("click", () => { (navigator.clipboard ? navigator.clipboard.writeText(r.code) : Promise.reject()).then(() => A.toast("Code copied"), () => A.toast(r.code)); });
    const seg = SEG.findIndex((s) => s.id === r.prize);
    if (!fresh) wheel.style.transform = `rotate(${360 - (seg * ang + ang / 2)}deg)`;
  }

  function showForm(msg) {
    hub.disabled = false; hub.textContent = "SPIN";
    panel.innerHTML = `<form class="sw-form" id="swForm" novalidate>
      <label><span>Your name</span><input name="name" required autocomplete="name" placeholder="Full name"></label>
      <label><span>WhatsApp number</span><input name="phone" required inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx"></label>
      <button class="btn btn-primary btn-lg" type="submit">${icon("refresh")} Spin the wheel</button>
      <p class="sw-err" id="swErr" role="alert">${msg ? esc(msg) : ""}</p>
      <p class="sw-fine">One spin per person. Your number is only used to verify your prize.</p>
    </form>`;
    $("#swForm").addEventListener("submit", (e) => { e.preventDefault(); go(); });
  }

  let busy = false;
  hub.addEventListener("click", () => { if (!busy && !hub.disabled) { const f = $("#swForm"); if (f) f.requestSubmit ? f.requestSubmit() : go(); } });

  async function go() {
    if (busy) return;
    const f = $("#swForm"), err = $("#swErr");
    const name = f.name.value.trim(), phone = f.phone.value.replace(/[^\d]/g, "").replace(/^20/, "").replace(/^(?=1)/, "0");
    if (name.length < 2) { err.textContent = "Please enter your name."; f.name.focus(); return; }
    if (!/^01[0125]\d{8}$/.test(phone)) { err.textContent = "Please enter a valid Egyptian mobile number (01xxxxxxxxx)."; f.phone.focus(); return; }
    if (readSaved()) return showResult(readSaved(), false);
    busy = true; f.querySelector("button").disabled = true; err.textContent = "";
    // one spin per phone number, across devices
    try {
      const uses = await hit("p" + (await sha(phone)));
      if (uses > 1) { busy = false; return showForm("This number has already used its spin."); }
    } catch (e) { /* counter unreachable: the browser lock still applies */ }
    let prize = pick();
    if (prize === "free") {
      try { const used = await hit("free-tickets"); if (!(used <= CFG.freeLimit)) prize = "p50"; }
      catch (e) { prize = "p50"; }
    }
    const r = { prize, code: code(prize), name, phone, at: new Date().toISOString() };
    save(r);
    try { hit("spins-total"); hit("won-" + prize); } catch (e) {}
    // animate to the chosen slice
    const seg = SEG.findIndex((s) => s.id === prize);
    const jitter = (Math.random() - 0.5) * (ang * 0.6);
    const target = 360 * 6 + (360 - (seg * ang + ang / 2)) + jitter;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    wheel.style.transition = reduce ? "none" : "transform 5.2s cubic-bezier(.12,.72,.08,1)";
    wheel.style.transform = `rotate(${target}deg)`;
    hub.disabled = true;
    setTimeout(() => { busy = false; showResult(r, true); }, reduce ? 50 : 5400);
  }

  const saved = readSaved();
  saved ? showResult(saved, false) : showForm();
})();
