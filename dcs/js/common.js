/* ==========================================================================
   DREAM CAR SALES – SHARED HELPERS (used by every public page)
   settings, header, footer, WhatsApp links, enquiry logging, small helpers
   ========================================================================== */
(function () {
  "use strict";
  var CFG = window.DCS_CONFIG || {};

  /* Default dealership details. Values in [square brackets] are placeholders.
     Once the database is connected, values saved in Admin -> Settings replace these. */
  var DEFAULT_SETTINGS = {
    business_name: "Dream Car Sales",
    tagline: "Quality vehicles. Clear prices. Easy enquiries.",
    whatsapp_primary: "263787307327",
    phone: "263787307327",
    email: "[info@dreamcarsales.co.zw]",
    address: "[Dealership street address, City]",
    opening_hours: "[Mon – Fri: 8:00 – 17:00]\n[Saturday: 8:00 – 13:00]",
    instagram: "[@dreamcarsales]",
    facebook: "[dreamcarsales]",
    tiktok: "[@dreamcarsales]",
    hero_title: "Premium Cars. Better Deals.",
    hero_subtitle: "Discover a wide range of quality new and pre-owned vehicles at unbeatable prices.",
    hero_image_url: "",
    about_text: "Dream Car Sales is a vehicle dealership. Browse our stock online, see photos, prices and full specifications, and message us on WhatsApp to ask questions or arrange a viewing.\n\nOur team will gladly help you find the right vehicle for your needs and budget.",
    testimonials: [
      { name: "[Customer name]", vehicle: "[Vehicle bought]", text: "[Sample testimonial – replace with a real customer review in Admin → Settings.] Friendly service and the car was exactly as described." },
      { name: "[Customer name]", vehicle: "[Vehicle bought]", text: "[Sample testimonial – replace with a real customer review in Admin → Settings.] Easy to enquire on WhatsApp and quick replies." },
      { name: "[Customer name]", vehicle: "[Vehicle bought]", text: "[Sample testimonial – replace with a real customer review in Admin → Settings.] A smooth, honest buying experience." }
    ]
  };

  var DCS = (window.DCS = window.DCS || {});
  DCS.config = CFG;
  DCS.db = CFG.db || null;
  DCS.defaults = DEFAULT_SETTINGS;
  DCS.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));

  /* ---------- helpers ---------- */
  DCS.esc = function (v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  };
  DCS.cap = function (s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); };
  DCS.num = function (n) { return (Number(n) || 0).toLocaleString("en-US"); };
  DCS.money = function (n) {
    n = Number(n) || 0;
    var cents = Math.round(n * 100) % 100 !== 0;
    return "$" + n.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 });
  };
  DCS.digits = function (s) { return String(s || "").replace(/\D/g, ""); };
  DCS.formatPhone = function (num) {
    var d = DCS.digits(num);
    if (d.indexOf("263") === 0 && d.length === 12) return "+263 " + d.slice(3, 6) + " " + d.slice(6, 9) + " " + d.slice(9);
    return d ? "+" + d : "";
  };
  DCS.waLink = function (number, text) {
    var url = "https://wa.me/" + DCS.digits(number);
    if (text) url += "?text=" + encodeURIComponent(text);
    return url;
  };
  DCS.telLink = function (number) { return "tel:+" + DCS.digits(number); };
  DCS.isPlaceholder = function (v) { return /^\s*\[/.test(String(v || "")); };
  DCS.slugify = function (s) { return String(s || "").toLowerCase().trim().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); };
  DCS.mapsLink = function (q) { return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q); };

  /* Social handle or full link -> real URL (empty when still a placeholder) */
  DCS.socialUrl = function (kind, v) {
    v = String(v || "").trim();
    if (!v || DCS.isPlaceholder(v)) return "";
    if (/^https?:\/\//i.test(v)) return v;
    var h = v.replace(/^@/, "").replace(/\s+/g, "");
    if (!h) return "";
    return { instagram: "https://instagram.com/", facebook: "https://facebook.com/", tiktok: "https://tiktok.com/@" }[kind] + h;
  };

  DCS.logoUrl = function () { return document.body.getAttribute("data-page") === "home" ? "assets/logo/logo-light.png" : "assets/logo/logo.png"; };
  DCS.defaultHero = "assets/images/hero-default.jpg";
  DCS.vehicleName = function (v) { return [v.year, v.make, v.model].filter(Boolean).join(" "); };
  DCS.vehicleFullName = function (v) { return [DCS.vehicleName(v), v.variant].filter(Boolean).join(" "); };
  DCS.vehicleUrl = function (id) { return new URL("vehicle.html?id=" + encodeURIComponent(id), location.href).href; };

  /* The pre-filled WhatsApp message for one vehicle */
  DCS.vehicleMessage = function (v) {
    var s = DCS.settings;
    var lines = ["Hello " + s.business_name + ", "];
    var name = DCS.vehicleFullName(v);
    if (v.availability === "sold") lines[0] += "I saw the " + name + " listed as SOLD. Do you have something similar?";
    else if (v.availability === "reserved") lines[0] += "I'm interested in the " + name + ", which is marked as RESERVED. Please let me know if it becomes available.";
    else lines[0] += "I'm interested in the " + name + ". Is it still available?";
    lines.push("");
    lines.push("Price: " + DCS.money(v.price));
    if (v.mileage != null) lines.push("Mileage: " + DCS.num(v.mileage) + " km");
    lines.push("Transmission: " + DCS.cap(v.transmission) + " | Fuel: " + DCS.cap(v.fuel_type));
    if (v.engine_capacity) lines.push("Engine: " + DCS.num(v.engine_capacity) + " cc");
    lines.push("Link: " + DCS.vehicleUrl(v.id));
    return lines.join("\n");
  };
  DCS.generalMessage = function () { return "Hello " + DCS.settings.business_name + ", I have a question about your vehicles."; };

  DCS.explainError = function (err) {
    var msg = (err && (err.message || err.error_description || err.details)) || String(err || "Unknown error");
    var code = err && err.code;
    if (/Failed to fetch|NetworkError|network request failed/i.test(msg)) return "Cannot reach the database. Check your internet connection and the Supabase URL in js/supabase-config.js.";
    if (/Invalid API key|apikey|JWT/i.test(msg)) return "The Supabase key looks wrong. Check the anon/public key in js/supabase-config.js.";
    if (code === "42501" || /row-level security|permission denied|not authorized|Unauthorized/i.test(msg)) return "Permission denied. Log in as the administrator and make sure policies.sql was run.";
    if (code === "42P01" || /does not exist|schema cache|relation/i.test(msg)) return "A database table is missing. Run database/schema.sql in the Supabase SQL Editor.";
    return msg;
  };

  DCS.toast = function (message, type) {
    var wrap = document.getElementById("toast-wrap");
    if (!wrap) { wrap = document.createElement("div"); wrap.id = "toast-wrap"; wrap.className = "toast-wrap"; wrap.setAttribute("aria-live", "polite"); document.body.appendChild(wrap); }
    var t = document.createElement("div");
    t.className = "toast" + (type ? " " + type : "");
    t.textContent = message;
    wrap.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3600);
  };

  DCS.setupNoticeHtml = function () {
    var why = CFG.initError === "LIBRARY_MISSING"
      ? "The Supabase library could not load. Check your internet connection and reload."
      : "The website is not connected to Supabase yet. Open <strong>js/supabase-config.js</strong> and paste your Project URL and anon key (see the Setup Guide).";
    return '<div class="alert alert-warn" role="alert"><strong>Website not connected.</strong> ' + why + "</div>";
  };

  /* ---------- enquiry logging (counts button taps for the admin dashboard) ---------- */
  DCS.logEnquiry = function (vehicleId, label, source) {
    if (!DCS.db) return;
    try {
      var p = DCS.db.from("enquiries").insert({ vehicle_id: vehicleId || null, vehicle_label: label ? String(label).slice(0, 200) : null, source: source || "general" });
      if (p && p.then) p.then(function () {}, function () {});
    } catch (e) { /* never block the visitor */ }
  };
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[data-enquiry]");
    if (!a) return;
    DCS.logEnquiry(a.getAttribute("data-vehicle-id"), a.getAttribute("data-label"), a.getAttribute("data-source"));
  });

  /* ---------- icons ---------- */
  var ICON = {
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.5A9.9 9.9 0 1 0 12.04 2zm0 1.8a8.1 8.1 0 1 1-4.2 15.03l-.3-.18-3.1.89.9-3.02-.2-.31A8.1 8.1 0 0 1 12.04 3.8zM8.6 7.6c-.2 0-.5.07-.75.35-.26.28-1 .98-1 2.4s1.03 2.78 1.17 2.97c.15.2 2 3.2 4.9 4.36 2.4.95 2.9.76 3.42.7.52-.05 1.7-.7 1.94-1.37.24-.68.24-1.26.17-1.38-.07-.12-.26-.2-.55-.34-.29-.15-1.7-.84-1.97-.94-.26-.1-.46-.14-.65.15-.2.29-.75.94-.92 1.13-.17.2-.34.22-.63.07-.29-.15-1.22-.45-2.32-1.43-.86-.77-1.44-1.7-1.6-1.99-.17-.29-.02-.45.13-.6.13-.13.29-.34.43-.5.15-.17.2-.29.29-.48.1-.2.05-.36-.02-.5-.07-.15-.65-1.58-.9-2.16-.23-.55-.47-.48-.65-.49h-.55z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".8" fill="currentColor"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21z"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 3c.3 2.3 1.6 3.7 3.9 3.9v3.1a7 7 0 0 1-3.8-1.2v6.1a5.9 5.9 0 1 1-5.9-5.9c.3 0 .6 0 .9.1v3.2a2.8 2.8 0 1 0 1.9 2.6V3z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.2"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.7-5A8.5 8.5 0 1 1 21 12z"/></svg>',
    key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/></svg>'
  };
  DCS.icon = function (n) { return ICON[n] || ""; };

  /* Simple side-view icons for vehicle types */
  var WHEELS = '<circle cx="17" cy="23" r="4.5"/><circle cx="47" cy="23" r="4.5"/>';
  var CAR = {
    sedan: '<path d="M4 22v-4q0-2 2-2.5L16 13l6-6q1-1 3-1h15q2 0 3 1l6 6 9 2q2 .5 2 2.5v4"/>',
    suv: '<path d="M4 22v-5q0-1.5 2-2l6-2 4-7h30q2 0 3 2l3 5 6 2q2 .5 2 2v5"/>',
    hatchback: '<path d="M4 22v-4q0-2 2-2.5l8-2 6-6.5h20q3 0 5 2.5l5 4.5 8 1.5q2 .5 2 2.5v4"/>',
    pickup: '<path d="M3 22v-6q0-1.5 2-2l5-1 4-6h16l3 6h26q2 0 2 2v7"/>',
    van: '<path d="M3 22V8q0-2 2-2h39l12 8q4 1 4 4v4"/>',
    wagon: '<path d="M4 22v-4q0-2 2-2.5l8-2 6-6.5h28q2 0 3 2l2 7 4 1q2 .5 2 2.5v3"/>',
    coupe: '<path d="M4 22v-4q0-2 2-2.5l12-2.5 8-5h12q3 0 5 3l4 3 10 2q2 .5 2 2.5v3"/>'
  };
  DCS.typeIcon = function (slug) {
    var body = CAR[slug] || CAR.sedan;
    return '<svg viewBox="0 0 64 30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + WHEELS + "</svg>";
  };
  DCS.noImageHtml = function (msg) {
    return '<span class="no-image">' + DCS.typeIcon("sedan") + "<span>" + DCS.esc(msg || "Photos coming soon") + "</span></span>";
  };

  /* ---------- header & footer ---------- */
  var NAV = [
    { id: "home", label: "Home", href: "index.html" },
    { id: "inventory", label: "Inventory", href: "inventory.html" },
    { id: "about", label: "About", href: "about.html" },
    { id: "contact", label: "Contact", href: "contact.html" }
  ];
  function activePage() { var p = document.body.getAttribute("data-page") || ""; return p === "vehicle" ? "inventory" : p; }

  function renderHeader() {
    var host = document.getElementById("site-header");
    if (!host) return;
    var s = DCS.settings;
    var link = function (n, cls) { return '<a href="' + n.href + '"' + (activePage() === n.id ? ' class="' + (cls || "") + ' active" aria-current="page"' : (cls ? ' class="' + cls + '"' : "")) + ">" + n.label + "</a>"; };
    var wa = DCS.waLink(s.whatsapp_primary, DCS.generalMessage());
    host.innerHTML =
      '<header class="site-header"><div class="container"><div class="header-row">' +
      '<a class="brand" href="index.html" aria-label="' + DCS.esc(s.business_name) + ' – home"><img src="' + DCS.logoUrl() + '" alt="' + DCS.esc(s.business_name) + '" width="147" height="46"></a>' +
      '<nav class="main-nav" aria-label="Main">' + NAV.map(function (n) { return link(n); }).join("") + "</nav>" +
      '<div class="header-actions">' +
      '<a class="btn btn-ghost btn-sm" href="' + DCS.telLink(s.phone || s.whatsapp_primary) + '" data-enquiry data-source="call">' + ICON.phone + "Call</a>" +
      '<a class="btn btn-blue btn-sm" href="' + DCS.esc(wa) + '" target="_blank" rel="noopener" data-enquiry data-source="general">' + ICON.wa + "Chat on WhatsApp</a>" +
      '<button class="icon-btn menu-toggle" id="menu-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-menu">' + ICON.menu + "</button>" +
      "</div></div></div>" +
      '<nav class="mobile-menu" id="mobile-menu" aria-label="Mobile">' + NAV.map(function (n) { return link(n); }).join("") +
      '<a href="' + DCS.telLink(s.phone || s.whatsapp_primary) + '" data-enquiry data-source="call">Call ' + DCS.esc(DCS.formatPhone(s.phone || s.whatsapp_primary)) + "</a></nav></header>";
    var btn = document.getElementById("menu-toggle"), menu = document.getElementById("mobile-menu");
    btn.addEventListener("click", function () { var open = menu.classList.toggle("open"); btn.setAttribute("aria-expanded", open ? "true" : "false"); });
  }

  function valueOrPlaceholder(v, linkHtml) {
    if (!v) return "";
    return DCS.isPlaceholder(v) ? '<span class="placeholder">' + DCS.esc(v) + "</span>" : linkHtml;
  }

  DCS.socialHtml = function () {
    var s = DCS.settings, out = [];
    [["instagram", "Instagram"], ["facebook", "Facebook"], ["tiktok", "TikTok"]].forEach(function (k) {
      var v = s[k[0]];
      if (!v) return;
      var url = DCS.socialUrl(k[0], v);
      out.push(url
        ? '<a href="' + DCS.esc(url) + '" target="_blank" rel="noopener" aria-label="' + k[1] + '">' + ICON[k[0]] + DCS.esc(v) + "</a>"
        : '<span class="placeholder">' + ICON[k[0]] + DCS.esc(v) + "</span>");
    });
    return out.join("");
  };

  DCS.emailHtml = function () {
    var e = DCS.settings.email;
    return valueOrPlaceholder(e, '<a href="mailto:' + DCS.esc(e) + '">' + DCS.esc(e) + "</a>");
  };

  function renderFooter() {
    var host = document.getElementById("site-footer");
    if (!host) return;
    var s = DCS.settings, year = new Date().getFullYear();
    var phone = s.phone || s.whatsapp_primary;
    var hours = String(s.opening_hours || "").split("\n").filter(Boolean).map(function (l) { return '<li class="' + (DCS.isPlaceholder(l) ? "placeholder" : "") + '">' + DCS.esc(l) + "</li>"; }).join("");
    host.innerHTML =
      '<footer class="site-footer"><div class="container"><div class="footer-grid">' +
      '<div class="footer-brand"><img src="assets/logo/logo-light.png" alt="' + DCS.esc(s.business_name) + '" width="180" height="56"><p>' + DCS.esc(s.tagline) + '</p><div class="social-list">' + DCS.socialHtml() + "</div></div>" +
      '<div><h4>Explore</h4><ul><li><a href="inventory.html">All vehicles</a></li><li><a href="inventory.html?featured=1">Featured vehicles</a></li><li><a href="inventory.html?sort=newest">Latest arrivals</a></li><li><a href="about.html">About us</a></li><li><a href="contact.html">Contact us</a></li></ul></div>' +
      '<div><h4>Opening hours</h4><ul>' + hours + "</ul></div>" +
      '<div><h4>Contact</h4><ul>' +
      '<li><a href="' + DCS.telLink(phone) + '" data-enquiry data-source="call">Call ' + DCS.esc(DCS.formatPhone(phone)) + "</a></li>" +
      '<li><a href="' + DCS.esc(DCS.waLink(s.whatsapp_primary, DCS.generalMessage())) + '" target="_blank" rel="noopener" data-enquiry data-source="general">WhatsApp ' + DCS.esc(DCS.formatPhone(s.whatsapp_primary)) + "</a></li>" +
      "<li>" + DCS.emailHtml() + "</li>" +
      "<li>" + (s.address ? (DCS.isPlaceholder(s.address) ? '<span class="placeholder">' + DCS.esc(s.address) + "</span>" : DCS.esc(s.address)) : "") + "</li></ul></div>" +
      "</div></div>" +
      '<div class="footer-bottom"><div class="container"><span>&copy; ' + year + " " + DCS.esc(s.business_name) + '. All rights reserved.</span>' +
      '<span>Developed by <a href="https://www.apextechnologies.co.zw" target="_blank" rel="noopener">Apex Technologies</a></span></div></div></footer>' +
      '<a class="wa-float" href="' + DCS.esc(DCS.waLink(s.whatsapp_primary, DCS.generalMessage())) + '" target="_blank" rel="noopener" aria-label="Chat on WhatsApp" data-enquiry data-source="floating_button">' + ICON.wa + "</a>";
  }

  DCS.renderChrome = function () { renderHeader(); renderFooter(); };

  /* ---------- load settings ---------- */
  var settingsPromise = null;
  DCS.loadSettings = function () {
    if (settingsPromise) return settingsPromise;
    settingsPromise = (async function () {
      if (!DCS.db) return DCS.settings;
      try {
        var res = await DCS.db.from("site_settings").select("*").eq("id", 1).maybeSingle();
        if (res.error) throw res.error;
        if (res.data) {
          Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
            var v = res.data[k];
            if (v !== null && v !== undefined && v !== "") DCS.settings[k] = v;
          });
          if (typeof DCS.settings.testimonials === "string") { try { DCS.settings.testimonials = JSON.parse(DCS.settings.testimonials); } catch (e) { DCS.settings.testimonials = []; } }
          if (!Array.isArray(DCS.settings.testimonials)) DCS.settings.testimonials = [];
        }
      } catch (e) { console.warn("Could not load site settings, using defaults:", e); }
      return DCS.settings;
    })();
    return settingsPromise;
  };

  DCS.ready = (async function () {
    renderHeader(); renderFooter();
    await DCS.loadSettings();
    renderHeader(); renderFooter();
    document.dispatchEvent(new CustomEvent("dcs:settings"));
    return DCS.settings;
  })();
})();
