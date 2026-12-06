(function () {
  "use strict";
  var PTP = window.PTP || {};
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── toast ── */
  var toast = document.getElementById("toast"), toastMsg = document.getElementById("toast-msg"), tt;
  function say(msg) {
    if (!toast) return;
    toastMsg.textContent = msg;
    toast.classList.add("show");
    clearTimeout(tt);
    tt = setTimeout(function () { toast.classList.remove("show"); }, 4200);
  }
  window.ptpSay = say;

  /* ── Stripe links: real URLs live, a note in preview ── */
  var map = { monthly: "stripeMonthly", yearly: "stripeYearly", portal: "stripePortal" };
  var labels = {
    monthly: "This opens Stripe checkout for $79/month on the live site.",
    yearly: "This opens Stripe checkout for $790/year on the live site.",
    portal: "This opens the Stripe customer portal on the live site."
  };
  function wireStripe(a) {
    var kind = a.getAttribute("data-stripe");
    if (!PTP.PREVIEW && PTP[map[kind]]) { a.href = PTP[map[kind]]; return; }
    a.setAttribute("href", "#");
    a.onclick = function (ev) { ev.preventDefault(); say(labels[a.getAttribute("data-stripe")] + " Switched off in this preview."); };
  }
  document.querySelectorAll("[data-stripe]").forEach(wireStripe);

  /* ── hero: transcript → week ── */
  var sheet = document.getElementById("sheet");
  if (sheet) {
    var order = ["mon", "tue", "wed", "thu", "fri", "sat"];
    var stamps = { mon: "42:10", tue: "00:18:09", wed: "00:24:37", thu: "00:31:15", fri: "00:36:52", sat: "42:10" };
    var pct = { mon: 100, tue: 43, wed: 58, thu: 74, fri: 87, sat: 100 };
    var days = {}, hls = {};
    document.querySelectorAll(".day").forEach(function (d) { days[d.dataset.day] = d; });
    document.querySelectorAll(".hl").forEach(function (h) { hls[h.dataset.step] = h; });
    var bar = document.getElementById("scrub-bar"), stamp = document.getElementById("scrub-t");
    var strip = document.getElementById("days"), touchedAt = 0;
    var navs = document.querySelectorAll(".sn"), last = order.length - 1, cur = -1, t;
    // When the week doesn't fit, it is a sliding strip: keep the highlighted day at the left edge.
    function follow(k, force) {
      if (!strip || strip.scrollWidth <= strip.clientWidth + 2) return;      // everything fits
      if (!force && Date.now() - touchedAt < 5000) return;                    // the visitor is sliding it; don't fight them
      var pad = parseFloat(getComputedStyle(strip).paddingLeft) || 0;
      var x = strip.scrollLeft + days[k].getBoundingClientRect().left - strip.getBoundingClientRect().left - pad;
      strip.scrollTo({ left: Math.max(0, x), behavior: reduce ? "auto" : "smooth" });
    }
    // Only a sideways swipe counts as sliding the strip; scrolling the page up or down over it doesn't.
    if (strip) {
      strip.addEventListener("wheel", function (e) { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) touchedAt = Date.now(); }, { passive: true });
      var sx = 0, sy = 0;
      strip.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
      strip.addEventListener("touchmove", function (e) {
        if (Math.abs(e.touches[0].clientX - sx) > Math.abs(e.touches[0].clientY - sy)) touchedAt = Date.now();
      }, { passive: true });
    }
    function navState() {
      if (navs.length < 2) return;
      navs[0].disabled = navs[1].disabled = false;
    }
    // Light day n: its post, and every transcript line up to it, as the loop builds them.
    function show(n, force) {
      cur = n;
      var k = order[n];
      Object.keys(days).forEach(function (x) { days[x].classList.toggle("lit", x === k); });
      order.forEach(function (x, j) { if (hls[x]) hls[x].classList.toggle("on", j <= n); });
      follow(k, force);
      document.querySelectorAll(".tline").forEach(function (l) { l.classList.remove("active"); });
      if (hls[k]) hls[k].closest(".tline").classList.add("active");
      if (bar) bar.style.width = pct[k] + "%";
      if (stamp) stamp.textContent = k === "mon" ? "Full sermon" : k === "sat" ? "Your service times" : stamps[k];
      navState();
    }
    function run(n) {
      show(n);
      t = setTimeout(n === last ? reset : function () { run(n + 1); }, n === last ? 2600 : 2100);
    }
    function reset() {
      cur = -1;
      Object.keys(hls).forEach(function (x) { hls[x].classList.remove("on"); });
      Object.keys(days).forEach(function (x) { days[x].classList.remove("lit"); });
      document.querySelectorAll(".tline").forEach(function (l) { l.classList.remove("active"); });
      if (bar) bar.style.width = "8%";
      navState();
      t = setTimeout(function () { run(0); }, 900);
    }
    // Arrow buttons (desktop): step to the previous or next day, then carry on from there after 5 s.
    navs.forEach(function (b) {
      b.addEventListener("click", function () {
        clearTimeout(t);
        var d = +b.dataset.dir, n = cur < 0 ? (d > 0 ? 0 : last) : (cur + d + order.length) % order.length;   // wraps Sat ↔ Mon
        show(n, true);
        touchedAt = 0;
        if (!reduce) t = setTimeout(n === last ? reset : function () { run(n + 1); }, 5000);
      });
    });
    if (reduce) {
      Object.keys(hls).forEach(function (x) { hls[x].classList.add("on"); });
      navState();
    } else {
      navState();
      t = setTimeout(function () { run(0); }, 700);
    }
  }

  /* ── reel captions: 4 words on screen, the spoken word highlighted, never two lines at once ── */
  document.querySelectorAll(".p-reel .cap[data-text]").forEach(function (cap) {
    var words = cap.dataset.text.split(/\s+/), chunks = [];
    for (var j = 0; j < words.length; j += 4) chunks.push(words.slice(j, j + 4));
    var c = 0, w = 0;
    function render() {
      var chunk = chunks[c];
      cap.innerHTML = chunk.map(function (x, n) { return '<span class="w' + (n === w ? " now" : "") + '">' + x.replace(/</g, "&lt;") + "</span>"; }).join(" ");
    }
    render();
    if (reduce) return;
    setInterval(function () {
      w++;
      if (w >= chunks[c].length) { w = 0; c = (c + 1) % chunks.length; }
      render();
    }, 380);
  });

  /* ── church colors ──
     Works like the real system: the dark color is the background of quotes, recaps and clips,
     the accent colors the outline numbers, invite and scripture line, and every pairing is
     checked for contrast (the clip's highlighted word falls back to gold, as in real clips). */
  function rgb(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.substr(i, 2), 16); }); }
  function hex(c) { return "#" + c.map(function (v) { return ("0" + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2); }).join(""); }
  function lum(h) {
    var c = rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function toHsl(h) {
    var c = rgb(h).map(function (v) { return v / 255; }), r = c[0], g = c[1], b = c[2];
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), H = 0, S = 0, L = (mx + mn) / 2;
    if (mx !== mn) {
      var d = mx - mn; S = L > .5 ? d / (2 - mx - mn) : d / (mx + mn);
      H = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; H *= 60;
    }
    return [H, S * 100, L * 100];
  }
  function fromHsl(H, S, L) {
    S /= 100; L /= 100;
    var k = function (n) { return (n + H / 30) % 12; }, a = S * Math.min(L, 1 - L);
    var f = function (n) { return 255 * (L - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))); };
    return hex([f(0), f(8), f(4)]);
  }
  // nudge a color lighter or darker until it reads against a background
  function readable(c, bg, min) {
    var h = toHsl(c), dir = lum(bg) < 0.2 ? 1 : -1, out = c, step = 0;
    while (contrast(out, bg) < min && step < 40) { h[2] = Math.max(0, Math.min(100, h[2] + dir * 2.5)); out = fromHsl(h[0], h[1], h[2]); step++; }
    return out;
  }
  function finish(l) {
    l.on = contrast("#FFFFFF", l.accent) >= contrast(l.ink, l.accent) ? "#FFFFFF" : l.ink;
    // the highlighted word must stand out from the dark background AND from the white caption words
    l.cap = [l.accent, "#FFD54A"].filter(function (c) { return contrast(c, l.dark) >= 4 && contrast(c, "#FFFFFF") >= 1.25; })[0] || "#FFD54A";
    l.accentOnDark = readable(l.accent, l.dark, 4.5);
    l.accentOnLight = readable(l.accent, l.light, 4.5);
    return l;
  }
  var LOOKS = {
    navy:   finish({ dark: "#14213D", light: "#F6F2EA", accent: "#C98A1B", ink: "#14213D" }),
    forest: finish({ dark: "#1E3A2F", light: "#F1F0E6", accent: "#C9663B", ink: "#1E3A2F" }),
    clay:   finish({ dark: "#5A2A22", light: "#F6EEE6", accent: "#D9A441", ink: "#4A231C" }),
    harbor: finish({ dark: "#12324A", light: "#EEF4F7", accent: "#5FA8D3", ink: "#12324A" })
  };
  function fromColor(pick) {
    var h = toHsl(pick), H = h[0], S = h[1], L = h[2];
    var neutral = S < 12;                 // black, white, grays, near-grays
    var dark, accent;
    if (neutral) {
      dark = fromHsl(H, Math.min(S, 8), Math.min(Math.max(L, 10), 18));
      accent = "#C98A1B";                 // the real system falls back to gold when a logo has no color
    } else if (lum(pick) < 0.06) {        // the pick is already a deep color: use it as the background
      dark = pick;
      accent = fromHsl(H, Math.max(S, 55), 58);
    } else {                              // a mid or bright color: use it as the accent
      accent = L > 78 ? fromHsl(H, S, 66) : pick;
      // yellows and limes turn muddy olive when darkened, so they get a deep tinted charcoal instead
      var muddy = H >= 40 && H <= 100;
      dark = muddy ? fromHsl(H, 18, 13) : fromHsl(H, Math.min(Math.max(S, 35), 65), 16);
    }
    var light = fromHsl(H, neutral ? 4 : Math.min(S, 35), 96);
    var ink = readable(dark, light, 9);
    return finish({ dark: dark, light: light, accent: accent, ink: ink });
  }
  function apply(l) {
    document.querySelectorAll(".church").forEach(function (el) {
      el.style.setProperty("--c-dark", l.dark); el.style.setProperty("--c-light", l.light);
      el.style.setProperty("--c-accent", l.accent); el.style.setProperty("--c-on-accent", l.on);
      el.style.setProperty("--c-cap", l.cap); el.style.setProperty("--c-ink", l.ink);
      el.style.setProperty("--c-accent-on-dark", l.accentOnDark); el.style.setProperty("--c-accent-on-light", l.accentOnLight);
    });
  }
  window.ptpLooks = { fromColor: fromColor, contrast: contrast, LOOKS: LOOKS };
  var sws = document.querySelectorAll(".sw");
  sws.forEach(function (b) {
    b.addEventListener("click", function () {
      sws.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      apply(LOOKS[b.dataset.look]);
    });
  });
  // Two swatches, like the two colors a church gives us. The main color is the background of quotes,
  // recaps and clips (darkened only as much as white text needs, the way the real system does it);
  // the accent colors numbers, invites and highlights.
  function fromPair(main, accent) {
    // A light main color with a dark accent (white + navy, yellow + black): the dark one carries the posts.
    if (lum(main) > 0.4 && contrast("#FFFFFF", accent) >= 4.5) { var t = main; main = accent; accent = t; }
    var h = toHsl(main), neutral = h[1] < 12;
    var dark = readable(main, "#FFFFFF", 7);
    var light = fromHsl(h[0], neutral ? 0 : Math.min(h[1], 35), 96);
    return finish({ dark: dark, light: light, accent: accent, ink: readable(dark, light, 9) });
  }
  var pm = document.getElementById("pick-main"), pa = document.getElementById("pick-accent");
  var PRESET = { navy: ["#14213D", "#C98A1B"], forest: ["#1E3A2F", "#C9663B"], clay: ["#5A2A22", "#D9A441"], harbor: ["#12324A", "#5FA8D3"] };
  function custom() {
    sws.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
    apply(fromPair(pm.value, pa.value));
  }
  if (pm && pa) ["input", "change"].forEach(function (ev) {   // iPhone fires "change" for color pickers
    pm.addEventListener(ev, custom); pa.addEventListener(ev, custom);
  });
  sws.forEach(function (b) {
    b.addEventListener("click", function () { if (pm && PRESET[b.dataset.look]) { pm.value = PRESET[b.dataset.look][0]; pa.value = PRESET[b.dataset.look][1]; } });
  });
  window.ptpLooks.fromPair = fromPair;
  apply(LOOKS.navy);

  /* ── pricing toggle ── */
  var tb = document.querySelectorAll(".toggle button");
  var toggle = document.querySelector(".toggle"), thumb = toggle && toggle.querySelector(".thumb");
  function sizeButtons() {
    // Both options get the same width, so the highlight only ever slides (smoothest possible animation).
    tb.forEach(function (x) { x.style.width = ""; });
    var w = 0; tb.forEach(function (x) { w = Math.max(w, x.offsetWidth); });
    tb.forEach(function (x) { x.style.width = w + "px"; });
    if (thumb) thumb.style.width = w + "px";
  }
  function moveThumb() {
    if (!thumb) return;
    var on = toggle.querySelector('button[aria-pressed="true"]');
    thumb.style.transform = "translate3d(" + on.offsetLeft + "px,0,0)";
  }
  if (thumb) {
    var snap = function () { thumb.style.transition = "none"; sizeButtons(); moveThumb(); thumb.offsetWidth; thumb.style.transition = ""; };
    snap();
    toggle.classList.add("ready");
    window.addEventListener("resize", snap);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(snap);
  }
  tb.forEach(function (b) {
    b.addEventListener("click", function () {
      var yearly = b.dataset.plan === "yearly";
      tb.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      moveThumb();
      document.getElementById("amt").textContent = yearly ? "790" : "79";
      document.getElementById("per").textContent = yearly ? "/ year" : "/ month";
      document.getElementById("saving").textContent = yearly ? "2 months free · saves $158" : "Cancel anytime yourself";
      var s = document.getElementById("sub-btn");
      s.setAttribute("data-stripe", yearly ? "yearly" : "monthly");
      s.innerHTML = (yearly ? "Subscribe yearly, $790/year" : "Subscribe, $79/month") + ' <span class="arr">→</span>';
      wireStripe(s);
    });
  });

  /* ── reveal: only for things that scroll in later; everything is visible at rest ── */
  if (!reduce && "IntersectionObserver" in window) {
    var targets = document.querySelectorAll(".band .h2, .run li, .prog li, .stagecomp > div, .verify, .promises li, .incl, .qa, .finale h2");
    var seen = new WeakSet();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var first = !seen.has(en.target); seen.add(en.target);
        if (en.isIntersecting) {
          if (!first) en.target.classList.add("in");
          io.unobserve(en.target);
        } else if (first) {
          en.target.classList.add("reveal");   // below the fold at load: rises in when reached
        }
      });
    }, { rootMargin: "0px 0px -6% 0px" });
    targets.forEach(function (t) { io.observe(t); });
  }
})();
