/* ==========================================================================
   DREAM CAR SALES – VEHICLES (public site)
   Runs the Home, Inventory and Vehicle-details pages. Everything comes from
   the database that the administrator manages.
   ========================================================================== */
(function () {
  "use strict";
  var DCS = window.DCS, db = DCS.db, CFG = DCS.config;
  var COLS = "id,make,model,variant,year,price,old_price,mileage,engine_capacity,transmission,fuel_type,condition,availability,featured,images,body_type_id,created_at";
  var V = (DCS.Vehicles = {});

  function imagesOf(v) {
    var imgs = v.images;
    if (typeof imgs === "string") { try { imgs = JSON.parse(imgs); } catch (e) { imgs = []; } }
    if (!Array.isArray(imgs)) return [];
    return imgs.map(function (i) { return typeof i === "string" ? { url: i, thumb_url: i } : i; }).filter(function (i) { return i && i.url; });
  }
  V.imagesOf = imagesOf;
  function listOf(x) {
    if (typeof x === "string") { try { x = JSON.parse(x); } catch (e) { x = []; } }
    return Array.isArray(x) ? x : [];
  }
  V.cleanSearch = function (q) { return String(q || "").replace(/[,()%*\\"'`]/g, " ").replace(/\s+/g, " ").trim(); };
  var STATUS_LABEL = { available: "Available", reserved: "Reserved", sold: "Sold" };
  V.statusBadge = function (v) { return '<span class="badge badge-status badge-' + DCS.esc(v.availability) + '">' + DCS.esc(STATUS_LABEL[v.availability] || v.availability) + "</span>"; };

  V.cardHtml = function (v) {
    var imgs = imagesOf(v), first = imgs[0];
    var media = first
      ? '<img src="' + DCS.esc(first.thumb_url || first.url) + '" alt="' + DCS.esc(DCS.vehicleFullName(v)) + '" loading="lazy" decoding="async" width="640" height="480">'
      : DCS.noImageHtml("Photos coming soon");
    var old = Number(v.old_price) > Number(v.price) ? '<span class="old-price">' + DCS.money(v.old_price) + "</span>" : "";
    var chips = [];
    if (v.mileage != null) chips.push(DCS.num(v.mileage) + " km");
    chips.push(DCS.cap(v.transmission)); chips.push(DCS.cap(v.fuel_type));
    if (v.engine_capacity) chips.push(DCS.num(v.engine_capacity) + " cc");
    var wa = DCS.waLink(DCS.settings.whatsapp_primary, DCS.vehicleMessage(v));
    return '<article class="vehicle-card' + (v.availability === "sold" ? " is-sold" : "") + '">' +
      '<a class="card-link" href="vehicle.html?id=' + encodeURIComponent(v.id) + '" aria-label="' + DCS.esc(DCS.vehicleFullName(v)) + '">' +
      '<div class="vehicle-media">' + media + V.statusBadge(v) + (v.featured ? '<span class="badge badge-feature badge-feat">Featured</span>' : "") + "</div>" +
      '<div class="vehicle-body"><h3 class="vehicle-title">' + DCS.esc(DCS.vehicleName(v)) + '</h3><p class="vehicle-variant">' + DCS.esc(v.variant || "") + "</p>" +
      '<div class="price-row"><span class="price">' + DCS.money(v.price) + "</span>" + old + "</div>" +
      '<ul class="spec-chips">' + chips.map(function (c) { return "<li>" + DCS.esc(c) + "</li>"; }).join("") + "</ul></div></a>" +
      '<div class="vehicle-foot"><a class="btn btn-ghost btn-sm" href="vehicle.html?id=' + encodeURIComponent(v.id) + '">View details</a>' +
      '<a class="btn btn-whatsapp btn-sm" href="' + DCS.esc(wa) + '" target="_blank" rel="noopener" data-enquiry data-source="vehicle_card" data-vehicle-id="' + DCS.esc(v.id) + '" data-label="' + DCS.esc(DCS.vehicleFullName(v)) + '">' + DCS.icon("wa") + "Enquire</a></div></article>";
  };

  function skeletons(n) { var s = ""; for (var i = 0; i < n; i++) s += '<div class="skeleton" aria-hidden="true"></div>'; return s; }

  /* ---------- data ---------- */
  V.fetchTypes = async function () {
    if (!db) return [];
    var r = await db.from("vehicle_types").select("id,name,slug,description,sort_order").order("sort_order", { ascending: true }).order("name", { ascending: true });
    if (r.error) throw r.error;
    return r.data || [];
  };

  /* opts: q, typeId, make, minPrice, maxPrice, minYear, maxYear, maxMileage, transmission, fuel, condition,
           featured, availableOnly, hideSold, sort, from, to, exclude */
  V.fetchVehicles = async function (opts) {
    opts = opts || {};
    var qb = db.from("vehicles").select(COLS, { count: "exact" }).eq("is_published", true);
    if (opts.typeId) qb = qb.eq("body_type_id", opts.typeId);
    if (opts.make) qb = qb.ilike("make", opts.make);
    if (opts.minPrice != null) qb = qb.gte("price", opts.minPrice);
    if (opts.maxPrice != null) qb = qb.lte("price", opts.maxPrice);
    if (opts.minYear != null) qb = qb.gte("year", opts.minYear);
    if (opts.maxYear != null) qb = qb.lte("year", opts.maxYear);
    if (opts.maxMileage != null) qb = qb.lte("mileage", opts.maxMileage);
    if (opts.transmission) qb = qb.eq("transmission", opts.transmission);
    if (opts.fuel) qb = qb.eq("fuel_type", opts.fuel);
    if (opts.condition) qb = qb.eq("condition", opts.condition);
    if (opts.featured) qb = qb.eq("featured", true);
    if (opts.availableOnly) qb = qb.eq("availability", "available");
    else if (opts.hideSold) qb = qb.neq("availability", "sold");
    if (opts.exclude) qb = qb.neq("id", opts.exclude);
    V.cleanSearch(opts.q).toLowerCase().split(" ").filter(Boolean).forEach(function (tok) { qb = qb.ilike("search_text", "%" + tok + "%"); });
    qb = qb.order("availability", { ascending: true }); // available, reserved, sold
    var sort = opts.sort || "newest";
    if (sort === "price_asc") qb = qb.order("price", { ascending: true });
    else if (sort === "price_desc") qb = qb.order("price", { ascending: false });
    else if (sort === "year_desc") qb = qb.order("year", { ascending: false });
    else if (sort === "mileage_asc") qb = qb.order("mileage", { ascending: true, nullsFirst: false });
    qb = qb.order("created_at", { ascending: false });
    var from = opts.from || 0, to = opts.to != null ? opts.to : from + (CFG.PAGE_SIZE || 12) - 1;
    var r = await qb.range(from, to);
    if (r.error) throw r.error;
    return { rows: r.data || [], total: r.count == null ? (r.data || []).length : r.count };
  };

  V.fetchMakes = async function () {
    if (!db) return [];
    var r = await db.from("vehicles").select("make").eq("is_published", true).limit(1000);
    if (r.error) throw r.error;
    var seen = {};
    return (r.data || []).map(function (x) { return String(x.make || "").trim(); }).filter(function (m) {
      if (!m || seen[m.toLowerCase()]) return false; seen[m.toLowerCase()] = 1; return true;
    }).sort(function (a, b) { return a.localeCompare(b); });
  };

  var PRICE_STEPS = [5000, 10000, 15000, 20000, 30000, 40000, 50000, 75000, 100000];
  function priceOptions(selected) {
    return '<option value="">Any price</option>' + PRICE_STEPS.map(function (p) { return '<option value="' + p + '"' + (String(selected) === String(p) ? " selected" : "") + ">Up to " + DCS.money(p) + "</option>"; }).join("");
  }

  /* ================= HOME ================= */
  function initHome() {
    var heroTitle = document.getElementById("hero-title"), heroSub = document.getElementById("hero-subtitle");
    var heroBg = document.getElementById("hero-bg"), heroTitle2 = document.getElementById("hero-title-2");
    function applyText() {
      var s = DCS.settings;
      /* Headline: the first sentence is white, anything after it is shown in blue italics */
      var m = String(s.hero_title || "").match(/^(.*?[.!?])\s+(.+)$/);
      heroTitle.textContent = m ? m[1] : s.hero_title; heroTitle2.textContent = m ? m[2] : "";
      heroSub.textContent = s.hero_subtitle;
      var img = s.hero_image_url || DCS.defaultHero;
      heroBg.style.backgroundImage = 'url("' + String(img).replace(/"/g, "%22") + '")';
      var wa = DCS.waLink(s.whatsapp_primary, DCS.generalMessage());
      ["hero-wa", "cta-wa"].forEach(function (id) { var a = document.getElementById(id); if (a) a.href = wa; });
      var call = document.getElementById("cta-call"); if (call) call.href = DCS.telLink(s.phone || s.whatsapp_primary);
      document.getElementById("cta-number").textContent = DCS.formatPhone(s.whatsapp_primary);
      var t = document.getElementById("testimonials"), list = (s.testimonials || []).filter(function (x) { return x && x.text; });
      document.getElementById("testimonials-section").classList.toggle("hidden", !list.length);
      t.innerHTML = list.slice(0, 6).map(function (x) {
        return '<figure class="testimonial"><div class="stars" aria-label="5 out of 5 stars">★★★★★</div><blockquote>' + DCS.esc(x.text) + "</blockquote>" +
          "<figcaption><strong>" + DCS.esc(x.name || "") + "</strong><span>" + DCS.esc(x.vehicle || "") + "</span></figcaption></figure>";
      }).join("");
    }
    applyText();
    document.addEventListener("dcs:settings", applyText);

    var typeSel = document.getElementById("s-type"), priceSel = document.getElementById("s-price"), typeHost = document.getElementById("home-types");
    var feat = document.getElementById("home-featured"), latest = document.getElementById("home-latest");
    priceSel.innerHTML = priceOptions("");
    document.getElementById("search-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var u = new URLSearchParams(), q = document.getElementById("s-q").value.trim();
      if (q) u.set("q", q); if (typeSel.value) u.set("type", typeSel.value); if (priceSel.value) u.set("max_price", priceSel.value);
      location.href = "inventory.html" + (u.toString() ? "?" + u.toString() : "");
    });
    if (!db) { feat.innerHTML = DCS.setupNoticeHtml(); typeHost.innerHTML = ""; document.getElementById("home-latest-section").classList.add("hidden"); return; }
    typeHost.innerHTML = skeletons(4); feat.innerHTML = skeletons(3); latest.innerHTML = skeletons(4);

    Promise.all([V.fetchTypes(), db.from("vehicles").select("body_type_id").eq("is_published", true).eq("availability", "available").limit(2000)]).then(function (res) {
      var types = res[0], counts = {};
      ((res[1].data) || []).forEach(function (r) { if (r.body_type_id) counts[r.body_type_id] = (counts[r.body_type_id] || 0) + 1; });
      typeSel.innerHTML = '<option value="">All vehicle types</option>' + types.map(function (t) { return '<option value="' + DCS.esc(t.slug) + '">' + DCS.esc(t.name) + "</option>"; }).join("");
      if (!types.length) { document.getElementById("home-types-section").classList.add("hidden"); return; }
      typeHost.innerHTML = types.map(function (t) {
        var n = counts[t.id] || 0;
        return '<a class="type-tile" href="inventory.html?type=' + encodeURIComponent(t.slug) + '">' + DCS.typeIcon(t.slug) + "<span>" + DCS.esc(t.name) + "</span><small>" + n + (n === 1 ? " vehicle" : " vehicles") + "</small></a>";
      }).join("");
    }).catch(function (err) { console.error(err); typeHost.innerHTML = '<div class="alert alert-error">' + DCS.esc(DCS.explainError(err)) + "</div>"; });

    function fill(host, opts, sectionId, emptyMsg) {
      return V.fetchVehicles(Object.assign({ from: 0, to: 5, hideSold: true }, opts)).then(function (res) {
        if (!res.rows.length) { if (sectionId) document.getElementById(sectionId).classList.add("hidden"); else host.innerHTML = '<div class="empty-state"><h3>' + emptyMsg + "</h3><p>Check back soon.</p></div>"; return; }
        host.innerHTML = res.rows.map(V.cardHtml).join("");
      }).catch(function (err) { console.error(err); host.innerHTML = '<div class="alert alert-error" style="grid-column:1/-1">' + DCS.esc(DCS.explainError(err)) + "</div>"; });
    }
    fill(feat, { featured: true }, "home-featured-section");
    fill(latest, { sort: "newest", to: 3 }, null, "No vehicles yet");
  }

  /* ================= INVENTORY ================= */
  function initInventory() {
    var $ = function (id) { return document.getElementById(id); };
    var grid = $("inv-grid"), countEl = $("result-count"), moreWrap = $("load-more-wrap"), moreBtn = $("load-more"), status = $("inv-status");
    var body = $("filters-body"), toggle = $("filter-toggle");
    toggle.addEventListener("click", function () { var o = body.classList.toggle("open"); toggle.setAttribute("aria-expanded", o ? "true" : "false"); });
    if (!db) { status.innerHTML = DCS.setupNoticeHtml(); grid.innerHTML = ""; return; }

    var yearNow = new Date().getFullYear(), yearOpts = "";
    for (var y = yearNow + 1; y >= 1995; y--) yearOpts += '<option value="' + y + '">' + y + "</option>";
    $("f-min-year").innerHTML = '<option value="">From year</option>' + yearOpts;
    $("f-max-year").innerHTML = '<option value="">To year</option>' + yearOpts;
    $("f-max-mileage").innerHTML = '<option value="">Any mileage</option>' + [10000, 25000, 50000, 75000, 100000, 150000, 200000].map(function (m) { return '<option value="' + m + '">Up to ' + DCS.num(m) + " km</option>"; }).join("");

    var P = new URLSearchParams(location.search);
    function numParam(k) { var v = P.get(k); return v !== null && v !== "" && !isNaN(Number(v)) ? String(Number(v)) : ""; }
    var state = {
      q: P.get("q") || "", type: P.get("type") || "", make: P.get("make") || "", min_price: numParam("min_price"), max_price: numParam("max_price"),
      min_year: numParam("min_year"), max_year: numParam("max_year"), max_mileage: numParam("max_mileage"),
      transmission: ["manual", "automatic"].indexOf(P.get("transmission")) > -1 ? P.get("transmission") : "",
      fuel: ["petrol", "diesel", "hybrid", "electric"].indexOf(P.get("fuel")) > -1 ? P.get("fuel") : "",
      condition: ["new", "used"].indexOf(P.get("condition")) > -1 ? P.get("condition") : "",
      featured: P.get("featured") === "1", available: P.get("available") === "1",
      sort: ["newest", "price_asc", "price_desc", "year_desc", "mileage_asc"].indexOf(P.get("sort")) > -1 ? P.get("sort") : "newest"
    };
    var types = [], loaded = 0, total = 0, req = 0;

    function syncUrl() {
      var u = new URLSearchParams();
      Object.keys(state).forEach(function (k) { var v = state[k]; if (v === true) u.set(k, "1"); else if (v && v !== false && !(k === "sort" && v === "newest")) u.set(k, v); });
      try { history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u.toString() : "")); } catch (e) { /* ignore */ }
    }
    function chips(label, value, active, attr) { return '<button type="button" class="chip' + (active ? " active" : "") + '" ' + attr + '="' + DCS.esc(value) + '" aria-pressed="' + (active ? "true" : "false") + '">' + DCS.esc(label) + "</button>"; }
    function paint() {
      $("f-q").value = state.q; $("f-type").value = state.type; $("f-make").value = state.make;
      $("f-min-price").value = state.min_price; $("f-max-price").value = state.max_price;
      $("f-min-year").value = state.min_year; $("f-max-year").value = state.max_year; $("f-max-mileage").value = state.max_mileage;
      $("f-trans").innerHTML = chips("Any", "", !state.transmission, "data-trans") + ["automatic", "manual"].map(function (t) { return chips(DCS.cap(t), t, state.transmission === t, "data-trans"); }).join("");
      $("f-fuel").innerHTML = chips("Any", "", !state.fuel, "data-fuel") + ["petrol", "diesel", "hybrid", "electric"].map(function (t) { return chips(DCS.cap(t), t, state.fuel === t, "data-fuel"); }).join("");
      $("f-cond").innerHTML = chips("Any", "", !state.condition, "data-cond") + ["new", "used"].map(function (t) { return chips(DCS.cap(t), t, state.condition === t, "data-cond"); }).join("");
      $("f-featured").checked = state.featured; $("f-available").checked = state.available; $("sort-select").value = state.sort;
    }
    async function load(reset) {
      var my = ++req;
      if (reset) { loaded = 0; grid.innerHTML = skeletons(6); moreWrap.classList.add("hidden"); status.innerHTML = ""; }
      moreBtn.disabled = true;
      try {
        var t = types.filter(function (x) { return x.slug === state.type; })[0], size = CFG.PAGE_SIZE || 12;
        if (state.type && !t) { grid.innerHTML = ""; countEl.textContent = "0 vehicles"; status.innerHTML = '<div class="empty-state"><h3>No vehicles found</h3><p>That vehicle type does not exist. <a href="inventory.html">See all vehicles</a></p></div>'; return; }
        var res = await V.fetchVehicles({
          q: state.q, typeId: t ? t.id : null, make: state.make, minPrice: state.min_price ? Number(state.min_price) : null, maxPrice: state.max_price ? Number(state.max_price) : null,
          minYear: state.min_year ? Number(state.min_year) : null, maxYear: state.max_year ? Number(state.max_year) : null, maxMileage: state.max_mileage ? Number(state.max_mileage) : null,
          transmission: state.transmission, fuel: state.fuel, condition: state.condition, featured: state.featured, availableOnly: state.available, sort: state.sort, from: loaded, to: loaded + size - 1
        });
        if (my !== req) return;
        total = res.total;
        var html = res.rows.map(V.cardHtml).join("");
        if (reset) grid.innerHTML = html; else grid.insertAdjacentHTML("beforeend", html);
        loaded += res.rows.length;
        countEl.textContent = total + (total === 1 ? " vehicle" : " vehicles");
        if (!total) { grid.innerHTML = ""; status.innerHTML = '<div class="empty-state"><h3>No vehicles found</h3><p>Try a different search or clear the filters, or <a href="' + DCS.esc(DCS.waLink(DCS.settings.whatsapp_primary, "Hello " + DCS.settings.business_name + ", I am looking for a vehicle. Can you help?")) + '" target="_blank" rel="noopener">ask us on WhatsApp</a>.</p></div>'; }
        moreWrap.classList.toggle("hidden", loaded >= total);
      } catch (err) {
        if (my !== req) return;
        console.error(err); grid.innerHTML = ""; status.innerHTML = '<div class="alert alert-error">' + DCS.esc(DCS.explainError(err)) + "</div>";
      } finally { moreBtn.disabled = false; }
    }
    function change(patch) { Object.assign(state, patch); syncUrl(); paint(); load(true); }

    var timer = null;
    function debounced(patch) { Object.assign(state, patch); syncUrl(); clearTimeout(timer); timer = setTimeout(function () { load(true); }, 400); }
    $("f-q").addEventListener("input", function () { debounced({ q: this.value.trim() }); });
    $("search-form").addEventListener("submit", function (e) { e.preventDefault(); clearTimeout(timer); change({ q: $("f-q").value.trim() }); });
    $("f-min-price").addEventListener("input", function () { debounced({ min_price: this.value.trim() }); });
    $("f-max-price").addEventListener("input", function () { debounced({ max_price: this.value.trim() }); });
    [["f-type", "type"], ["f-make", "make"], ["f-min-year", "min_year"], ["f-max-year", "max_year"], ["f-max-mileage", "max_mileage"], ["sort-select", "sort"]].forEach(function (p) {
      $(p[0]).addEventListener("change", function () { var o = {}; o[p[1]] = this.value; change(o); });
    });
    $("f-featured").addEventListener("change", function () { change({ featured: this.checked }); });
    $("f-available").addEventListener("change", function () { change({ available: this.checked }); });
    [["f-trans", "data-trans", "transmission"], ["f-fuel", "data-fuel", "fuel"], ["f-cond", "data-cond", "condition"]].forEach(function (c) {
      $(c[0]).addEventListener("click", function (e) { var b = e.target.closest("[" + c[1] + "]"); if (b) { var o = {}; o[c[2]] = b.getAttribute(c[1]); change(o); } });
    });
    $("clear-filters").addEventListener("click", function () { change({ q: "", type: "", make: "", min_price: "", max_price: "", min_year: "", max_year: "", max_mileage: "", transmission: "", fuel: "", condition: "", featured: false, available: false, sort: "newest" }); });
    moreBtn.addEventListener("click", function () { load(false); });

    (async function start() {
      try { types = await V.fetchTypes(); } catch (err) { status.innerHTML = '<div class="alert alert-error">' + DCS.esc(DCS.explainError(err)) + "</div>"; }
      $("f-type").innerHTML = '<option value="">All types</option>' + types.map(function (t) { return '<option value="' + DCS.esc(t.slug) + '">' + DCS.esc(t.name) + "</option>"; }).join("");
      paint(); load(true);
      try {
        var makes = await V.fetchMakes();
        $("f-make").innerHTML = '<option value="">All makes</option>' + makes.map(function (m) { return '<option value="' + DCS.esc(m) + '">' + DCS.esc(m) + "</option>"; }).join("");
        $("f-make").value = state.make;
      } catch (e) { /* optional */ }
    })();
  }

  /* ================= VEHICLE DETAILS ================= */
  function initVehicle() {
    var root = document.getElementById("vehicle-root"), id = new URLSearchParams(location.search).get("id");
    if (!db) { root.innerHTML = DCS.setupNoticeHtml(); return; }
    if (!id) { root.innerHTML = '<div class="empty-state"><h3>No vehicle selected</h3><p><a href="inventory.html">Browse our inventory</a></p></div>'; return; }
    root.innerHTML = '<div class="skeleton" style="min-height:420px;margin-top:16px"></div>';

    (async function () {
      try {
        var r = await db.from("vehicles").select("*, vehicle_types(name,slug)").eq("id", id).maybeSingle();
        if (r.error) throw r.error;
        if (!r.data) { root.innerHTML = '<div class="empty-state" style="margin-top:24px"><h3>Vehicle not found</h3><p>It may have been removed. <a href="inventory.html">Browse our inventory</a></p></div>'; return; }
        await DCS.ready;
        render(r.data); loadSimilar(r.data);
      } catch (err) {
        console.error(err);
        var msg = /invalid input syntax for type uuid/i.test(String(err && err.message)) ? "That vehicle link is not valid." : DCS.explainError(err);
        root.innerHTML = '<div class="alert alert-error" style="margin-top:16px">' + DCS.esc(msg) + "</div>";
      }
    })();

    function render(v) {
      var imgs = imagesOf(v), type = v.vehicle_types || null, idx = 0, name = DCS.vehicleFullName(v);
      document.title = name + " | " + DCS.settings.business_name;
      var old = Number(v.old_price) > Number(v.price) ? Number(v.old_price) : 0;
      var wa = DCS.waLink(DCS.settings.whatsapp_primary, DCS.vehicleMessage(v));
      var waAttrs = 'target="_blank" rel="noopener" data-enquiry data-source="vehicle_page" data-vehicle-id="' + DCS.esc(v.id) + '" data-label="' + DCS.esc(name) + '"';
      var waText = v.availability === "sold" ? "Ask for similar vehicles" : "Enquire on WhatsApp";
      var key = [["Year", v.year], ["Mileage", v.mileage != null ? DCS.num(v.mileage) + " km" : ""], ["Transmission", DCS.cap(v.transmission)], ["Fuel", DCS.cap(v.fuel_type)],
        ["Engine", v.engine_capacity ? DCS.num(v.engine_capacity) + " cc" : ""], ["Condition", DCS.cap(v.condition)]].filter(function (k) { return k[1]; });
      var rows = [["Make", v.make], ["Model", v.model], ["Variant", v.variant], ["Year of manufacture", v.year], ["Price", DCS.money(v.price) + " USD"], ["Mileage", v.mileage != null ? DCS.num(v.mileage) + " km" : ""],
        ["Engine capacity", v.engine_capacity ? DCS.num(v.engine_capacity) + " cc" : ""], ["Transmission", DCS.cap(v.transmission)], ["Fuel type", DCS.cap(v.fuel_type)], ["Condition", DCS.cap(v.condition)],
        ["Body type", type ? type.name : ""], ["Colour", v.color], ["Drive", v.drive_type], ["Seats", v.seats]];
      listOf(v.specifications).forEach(function (s) { if (s && s.label && s.value) rows.push([s.label, s.value]); });
      rows = rows.filter(function (r) { return r[1] !== null && r[1] !== undefined && String(r[1]).trim() !== ""; });
      var feats = listOf(v.features).filter(Boolean);
      var thumbs = imgs.length > 1 ? '<div class="thumbs" id="thumbs">' + imgs.map(function (im, i) { return '<button type="button" class="thumb' + (i === 0 ? " active" : "") + '" data-i="' + i + '" aria-label="Photo ' + (i + 1) + '"><img src="' + DCS.esc(im.thumb_url || im.url) + '" alt="" loading="lazy" width="84" height="62"></button>'; }).join("") + "</div>" : "";

      root.innerHTML =
        '<nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a> / <a href="inventory.html">Inventory</a>' + (type ? ' / <a href="inventory.html?type=' + encodeURIComponent(type.slug) + '">' + DCS.esc(type.name) + "</a>" : "") + "</nav>" +
        (!v.is_published ? '<div class="alert alert-warn" style="margin-top:16px">Hidden preview – customers cannot see this vehicle yet.</div>' : "") +
        '<div class="pd-layout"><div><div class="gallery-main" id="gallery">' + V.statusBadge(v) +
        (imgs.length ? '<img id="gallery-img" src="' + DCS.esc(imgs[0].url) + '" alt="' + DCS.esc(name) + '" decoding="async">' +
          (imgs.length > 1 ? '<button class="gallery-nav prev" type="button" aria-label="Previous photo">‹</button><button class="gallery-nav next" type="button" aria-label="Next photo">›</button>' : "") +
          '<span class="gallery-count" id="gallery-count">1 / ' + imgs.length + "</span>" : DCS.noImageHtml("Photos coming soon")) + "</div>" + thumbs + "</div>" +
        '<div class="pd-info"><h1>' + DCS.esc(DCS.vehicleName(v)) + '</h1><p class="pd-variant">' + DCS.esc(v.variant || "") + "</p>" +
        '<div class="price-row"><span class="pd-price">' + DCS.money(v.price) + "</span>" + (old ? '<span class="old-price">' + DCS.money(old) + "</span>" : "") + "</div>" +
        '<div class="key-specs">' + key.map(function (k) { return '<div class="key-spec"><span>' + DCS.esc(k[0]) + "</span><strong>" + DCS.esc(k[1]) + "</strong></div>"; }).join("") + "</div>" +
        '<div class="pd-actions"><a class="btn btn-whatsapp" id="ask-wa" href="' + DCS.esc(wa) + '" ' + waAttrs + ">" + DCS.icon("wa") + waText + "</a>" +
        '<a class="btn btn-outline" href="' + DCS.telLink(DCS.settings.phone || DCS.settings.whatsapp_primary) + '" data-enquiry data-source="call" data-vehicle-id="' + DCS.esc(v.id) + '" data-label="' + DCS.esc(name) + '">' + DCS.icon("phone") + "Call us</a></div></div></div>" +
        '<div class="two-col" style="padding-bottom:24px"><div>' +
        (v.description ? '<div class="detail-box" style="margin-top:0"><h3>Description</h3><div class="box-body pre-wrap">' + DCS.esc(v.description) + "</div></div>" : "") +
        (feats.length ? '<div class="detail-box"><h3>Features</h3><div class="box-body"><ul class="feature-list">' + feats.map(function (f) { return "<li>" + DCS.esc(f) + "</li>"; }).join("") + "</ul></div></div>" : "") +
        '</div><div><div class="detail-box" style="margin-top:0"><h3>Specifications</h3><div class="box-body"><table class="spec-table"><tbody>' + rows.map(function (r) { return "<tr><th>" + DCS.esc(r[0]) + "</th><td>" + DCS.esc(r[1]) + "</td></tr>"; }).join("") + "</tbody></table></div></div></div></div>" +
        '<div class="mobile-cta"><span class="price">' + DCS.money(v.price) + '</span><a class="btn btn-whatsapp" href="' + DCS.esc(wa) + '" ' + waAttrs + ">" + DCS.icon("wa") + "WhatsApp</a></div>";

      if (!imgs.length) return;
      var main = document.getElementById("gallery-img"), count = document.getElementById("gallery-count");
      function show(i) {
        idx = (i + imgs.length) % imgs.length; main.src = imgs[idx].url; count.textContent = (idx + 1) + " / " + imgs.length;
        var th = document.getElementById("thumbs");
        if (th) Array.prototype.forEach.call(th.children, function (c, n) { c.classList.toggle("active", n === idx); });
      }
      var g = document.getElementById("gallery");
      g.addEventListener("click", function (e) { if (e.target.closest(".prev")) show(idx - 1); else if (e.target.closest(".next")) show(idx + 1); else if (e.target === main) openLightbox(); });
      var th = document.getElementById("thumbs");
      if (th) th.addEventListener("click", function (e) { var b = e.target.closest(".thumb"); if (b) show(parseInt(b.getAttribute("data-i"), 10)); });
      var x0 = null;
      g.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      g.addEventListener("touchend", function (e) { if (x0 === null || imgs.length < 2) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(idx + (dx < 0 ? 1 : -1)); x0 = null; }, { passive: true });

      function openLightbox() {
        var lb = document.createElement("div"); lb.className = "lightbox"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-label", "Photo viewer");
        lb.innerHTML = '<img alt="' + DCS.esc(name) + '"><button class="lb-close" type="button" aria-label="Close">✕</button>' + (imgs.length > 1 ? '<button class="lb-prev" type="button" aria-label="Previous">‹</button><button class="lb-next" type="button" aria-label="Next">›</button>' : "");
        var im = lb.querySelector("img"); im.src = imgs[idx].url;
        function close() { document.removeEventListener("keydown", key); lb.remove(); }
        function step(d) { show(idx + d); im.src = imgs[idx].url; }
        function key(e) { if (e.key === "Escape") close(); else if (e.key === "ArrowLeft") step(-1); else if (e.key === "ArrowRight") step(1); }
        lb.addEventListener("click", function (e) { if (e.target.closest(".lb-close") || e.target === lb) close(); else if (e.target.closest(".lb-prev")) step(-1); else if (e.target.closest(".lb-next")) step(1); });
        document.addEventListener("keydown", key); document.body.appendChild(lb);
      }
    }

    async function loadSimilar(v) {
      var host = document.getElementById("similar-grid"), sec = document.getElementById("similar-section");
      try {
        var parts = ["make.ilike." + V.cleanSearch(v.make).replace(/\./g, " ")]; if (v.body_type_id) parts.push("body_type_id.eq." + v.body_type_id);
        var r = await db.from("vehicles").select(COLS).eq("is_published", true).neq("availability", "sold").neq("id", v.id).or(parts.join(",")).limit(24);
        if (r.error) throw r.error;
        var rows = (r.data || []).map(function (x) {
          var score = 0; if (x.body_type_id && x.body_type_id === v.body_type_id) score += 3; if (String(x.make).toLowerCase() === String(v.make).toLowerCase()) score += 2;
          score -= Math.min(Math.abs(Number(x.price) - Number(v.price)) / Math.max(Number(v.price), 1), 2); return { x: x, s: score };
        }).sort(function (a, b) { return b.s - a.s; }).slice(0, 4).map(function (o) { return o.x; });
        if (!rows.length) return;
        host.innerHTML = rows.map(V.cardHtml).join(""); sec.classList.remove("hidden");
      } catch (e) { console.warn("Similar vehicles failed:", e); }
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var page = document.body.getAttribute("data-page");
    if (page === "home") initHome(); else if (page === "inventory") initInventory(); else if (page === "vehicle") initVehicle();
  });
})();
