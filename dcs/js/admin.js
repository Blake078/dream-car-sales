/* ==========================================================================
   DREAM CAR SALES – ADMIN PORTAL
   Pages: dashboard, vehicles, types, settings.
   Only works for the logged-in administrator – the database (Row Level
   Security) enforces that, not just this file.
   ========================================================================== */
(function () {
  "use strict";
  var CFG = window.DCS_CONFIG || {}, db = CFG.db, Auth = window.DCSAuth;
  var BUCKET = CFG.STORAGE_BUCKET || "vehicle-images";
  var MAX_BYTES = (CFG.MAX_IMAGE_MB || 5) * 1048576, MAX_INPUT = (CFG.MAX_INPUT_MB || 25) * 1048576, MAX_IMAGES = CFG.MAX_IMAGES_PER_VEHICLE || 12;
  var ALLOWED = ["image/jpeg", "image/png", "image/webp"];
  var A = (window.DCS_Admin = {});

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(n) { n = Number(n) || 0; var c = Math.round(n * 100) % 100 !== 0; return "$" + n.toLocaleString("en-US", { minimumFractionDigits: c ? 2 : 0, maximumFractionDigits: 2 }); }
  function cap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }
  function slugify(s) { return String(s || "").toLowerCase().trim().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) { var r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 3) | 8).toString(16); });
  }
  function listOf(x) { if (typeof x === "string") { try { x = JSON.parse(x); } catch (e) { x = []; } } return Array.isArray(x) ? x : []; }
  function name(v) { return [v.year, v.make, v.model, v.variant].filter(Boolean).join(" "); }
  function explain(err) {
    var msg = (err && (err.message || err.error_description)) || String(err || "Unknown error"), code = err && err.code;
    if (code === "42501" || /row-level security|permission denied|not authorized/i.test(msg)) return "Permission denied. Log out and log in again. If it continues, make sure database/policies.sql and admin-setup.sql were run.";
    if (code === "23505") return "That name already exists. Please use a different name.";
    if (code === "23503") return "This is still in use, so it cannot be removed yet.";
    if (/Failed to fetch|NetworkError/i.test(msg)) return "Cannot reach the database. Check your internet connection.";
    if (/Bucket not found/i.test(msg)) return "The photo storage is missing. Run database/storage-policies.sql in Supabase.";
    if (/mime type|not supported|invalid_mime/i.test(msg)) return "That photo type is not allowed. Use JPG, PNG or WebP.";
    if (/exceeded the maximum allowed size|too large|payload/i.test(msg)) return "That photo is too large.";
    return msg;
  }
  A.explain = explain;
  function toast(msg, type) {
    var wrap = $("toast-wrap");
    if (!wrap) { wrap = document.createElement("div"); wrap.id = "toast-wrap"; wrap.className = "toast-wrap"; wrap.setAttribute("aria-live", "polite"); document.body.appendChild(wrap); }
    var t = document.createElement("div"); t.className = "toast" + (type ? " " + type : ""); t.textContent = msg; wrap.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 4200);
  }
  A.toast = toast;
  function imagesOf(v) { return listOf(v.images).filter(function (i) { return i && i.url; }); }
  function pathsOf(images) { var out = []; images.forEach(function (i) { if (i.path) out.push(i.path); if (i.thumb_path) out.push(i.thumb_path); }); return out; }

  function renderShell(page) {
    var host = $("admin-shell"); if (!host) return;
    var items = [["dashboard", "Dashboard", "dashboard.html"], ["vehicles", "Inventory", "vehicles.html"], ["types", "Vehicle types", "types.html"], ["settings", "Settings", "settings.html"]];
    host.innerHTML = '<header class="admin-bar"><div class="admin-bar-inner"><a class="admin-brand" href="dashboard.html"><img src="../assets/logo/logo.png" alt="Dream Car Sales" height="38" width="122"><span>Admin</span></a>' +
      '<nav class="admin-nav" aria-label="Admin">' + items.map(function (i) { return '<a href="' + i[2] + '"' + (i[0] === page ? ' class="active" aria-current="page"' : "") + ">" + i[1] + "</a>"; }).join("") + "</nav>" +
      '<div class="admin-bar-actions"><a class="btn btn-ghost btn-sm" href="../index.html" target="_blank" rel="noopener">View website</a><button type="button" class="btn btn-outline btn-sm" id="logout-btn">Log out</button></div></div></header>';
    $("logout-btn").addEventListener("click", function () { Auth.logout(); });
  }

  /* ---------------- DASHBOARD ---------------- */
  function head(table, f) { var q = db.from(table).select("id", { count: "exact", head: true }); if (f) q = f(q); return q.then(function (r) { if (r.error) throw r.error; return r.count || 0; }); }
  async function initDashboard() {
    var since = function (days) { return new Date(Date.now() - days * 86400000).toISOString(); };
    try {
      var r = await Promise.all([
        head("vehicles"), head("vehicles", function (q) { return q.eq("availability", "available"); }), head("vehicles", function (q) { return q.eq("availability", "reserved"); }),
        head("vehicles", function (q) { return q.eq("availability", "sold"); }), head("vehicles", function (q) { return q.eq("featured", true); }), head("vehicles", function (q) { return q.eq("is_published", false); }),
        head("enquiries", function (q) { return q.gte("created_at", since(7)); }), head("enquiries", function (q) { return q.gte("created_at", since(30)); }), head("enquiries"),
        db.from("vehicles").select("id,make,model,variant,year,price,availability,images,is_published").order("created_at", { ascending: false }).limit(6),
        db.from("enquiries").select("vehicle_id,vehicle_label,source,created_at").gte("created_at", since(30)).order("created_at", { ascending: false }).limit(5000)
      ]);
      if (r[9].error) throw r[9].error; if (r[10].error) throw r[10].error;
      $("stats").innerHTML = [["Total vehicles", r[0], "vehicles.html"], ["Available", r[1], "vehicles.html?status=available"], ["Reserved", r[2], "vehicles.html?status=reserved"], ["Sold", r[3], "vehicles.html?status=sold"],
        ["Featured", r[4], "vehicles.html?featured=yes"], ["Hidden from website", r[5], "vehicles.html?visible=hidden"]].map(function (c) {
        return '<a class="stat" href="' + c[2] + '"><span class="stat-num">' + c[1] + '</span><span class="stat-label">' + c[0] + "</span></a>"; }).join("");
      $("enq-stats").innerHTML = [["Last 7 days", r[6]], ["Last 30 days", r[7]], ["All time", r[8]]].map(function (c) {
        return '<div class="stat"><span class="stat-num">' + c[1] + '</span><span class="stat-label">' + c[0] + "</span></div>"; }).join("");
      var rows = r[10].data || [], counts = {};
      rows.forEach(function (e) { if (!e.vehicle_label) return; var k = e.vehicle_label; counts[k] = (counts[k] || 0) + 1; });
      var top = Object.keys(counts).map(function (k) { return [k, counts[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5), max = top.length ? top[0][1] : 1;
      $("top-vehicles").innerHTML = top.length ? top.map(function (t) { return '<div class="bar-row"><span>' + esc(t[0]) + "</span><strong>" + t[1] + '</strong><div class="bar"><i style="width:' + Math.round((t[1] / max) * 100) + '%"></i></div></div>'; }).join("") : '<div class="empty-state">No vehicle enquiries yet.</div>';
      var label = { vehicle_page: "Vehicle page", vehicle_card: "Vehicle list", general: "General", floating_button: "WhatsApp button", contact_page: "Contact page", call: "Call" };
      $("recent-enq").innerHTML = rows.length ? rows.slice(0, 8).map(function (e) {
        return '<div class="mini-row"><span class="mini-main"><strong>' + esc(e.vehicle_label || "General enquiry") + "</strong><small>" + esc(label[e.source] || e.source) + " · " + esc(new Date(e.created_at).toLocaleString()) + "</small></span></div>"; }).join("") : '<div class="empty-state">No enquiries yet.</div>';
      var vs = r[9].data || [];
      $("recent").innerHTML = vs.length ? vs.map(function (v) {
        var img = imagesOf(v)[0];
        return '<a class="mini-row" href="vehicles.html?edit=' + esc(v.id) + '"><span class="mini-thumb">' + (img ? '<img src="' + esc(img.thumb_url || img.url) + '" alt="">' : "") + '</span><span class="mini-main"><strong>' + esc(name(v)) + "</strong><small>" + money(v.price) + (v.is_published ? "" : " · hidden") + '</small></span><span class="badge badge-' + esc(v.availability) + '">' + esc(cap(v.availability)) + "</span></a>"; }).join("")
        : '<div class="empty-state">No vehicles yet. <a href="vehicles.html?new=1">Add your first vehicle</a>.</div>';
    } catch (err) { console.error(err); $("stats").innerHTML = ""; $("page-alert").innerHTML = '<div class="alert alert-error">' + esc(explain(err)) + "</div>"; }
  }

  /* ---------------- IMAGES ---------------- */
  function validateImage(file) {
    if (ALLOWED.indexOf(file.type) === -1) return '"' + file.name + '" is not a JPG, PNG or WebP photo.';
    if (file.size > MAX_INPUT) return '"' + file.name + '" is too big (' + (file.size / 1048576).toFixed(1) + " MB). The limit is " + (CFG.MAX_INPUT_MB || 25) + " MB.";
    if (file.size === 0) return '"' + file.name + '" is empty.';
    return null;
  }
  A.validateImage = validateImage;

  /* Shrink a photo in the browser. Returns a JPEG Blob (or null if the browser cannot). */
  A.compress = async function (file, maxDim, quality) {
    try {
      var bmp = null;
      if (window.createImageBitmap) { try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { bmp = null; } }
      var w, h, src;
      if (bmp) { w = bmp.width; h = bmp.height; src = bmp; }
      else {
        src = await new Promise(function (res, rej) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { URL.revokeObjectURL(u); res(im); }; im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("decode")); }; im.src = u; });
        w = src.naturalWidth; h = src.naturalHeight;
      }
      var scale = Math.min(1, maxDim / Math.max(w, h)), cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
      var cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
      var ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cw, ch); ctx.drawImage(src, 0, 0, cw, ch);
      if (bmp && bmp.close) bmp.close();
      return await new Promise(function (res) { cv.toBlob(function (b) { res(b); }, "image/jpeg", quality); });
    } catch (e) { console.warn("Could not shrink photo:", e); return null; }
  };

  /* Uploads a File/Blob; onProgress(0..1). Returns { path, url }. */
  A.uploadFile = async function (blob, folder, onProgress) {
    var sr = await db.auth.getSession(), session = sr.data && sr.data.session;
    if (!session) throw new Error("You are logged out. Please log in again.");
    var type = blob.type || "image/jpeg", ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
    var path = folder + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
    await new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open("POST", CFG.SUPABASE_URL + "/storage/v1/object/" + BUCKET + "/" + path.split("/").map(encodeURIComponent).join("/"));
      xhr.setRequestHeader("Authorization", "Bearer " + session.access_token); xhr.setRequestHeader("apikey", CFG.SUPABASE_ANON_KEY);
      xhr.setRequestHeader("Content-Type", type); xhr.setRequestHeader("cache-control", "max-age=31536000");
      xhr.upload.onprogress = function (e) { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
      xhr.onerror = function () { reject(new Error("Failed to fetch")); };
      xhr.onload = function () {
        if (xhr.status >= 200 && xhr.status < 300) { if (onProgress) onProgress(1); resolve(); return; }
        var m = "Upload failed (" + xhr.status + ")"; try { var j = JSON.parse(xhr.responseText); m = j.message || j.error || m; } catch (e) { /* keep */ }
        reject(new Error(m));
      };
      xhr.send(blob);
    });
    return { path: path, url: db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
  };
  A.removeFiles = async function (paths) {
    paths = (paths || []).filter(Boolean); if (!paths.length) return;
    var r = await db.storage.from(BUCKET).remove(paths); if (r.error) throw r.error;
  };
  /* Make full-size + thumbnail versions and upload both. */
  A.uploadVehiclePhoto = async function (file, folder, onProgress) {
    var full = (await A.compress(file, 1600, 0.82)) || file;
    if (full.size > MAX_BYTES) throw new Error('"' + (file.name || "photo") + '" is still too big after shrinking. Try a smaller photo.');
    var thumb = await A.compress(file, 640, 0.78);
    var main = await A.uploadFile(full, folder, function (f) { if (onProgress) onProgress(thumb ? f * 0.85 : f); });
    var out = { path: main.path, url: main.url };
    if (thumb) {
      try { var t = await A.uploadFile(thumb, folder, null); out.thumb_path = t.path; out.thumb_url = t.url; }
      catch (e) { try { await A.removeFiles([main.path]); } catch (e2) { /* ignore */ } throw e; }
    }
    if (onProgress) onProgress(1);
    return out;
  };

  /* ---------------- VEHICLES ---------------- */
  var VS = { types: [], vehicles: [], editing: null, existing: [], removed: [], pending: [], saving: false };
  A.vehicleState = VS;
  function typeName(id) { var t = VS.types.filter(function (x) { return x.id === id; })[0]; return t ? t.name : "—"; }

  function filtered() {
    var q = $("f-search").value.trim().toLowerCase(), st = $("f-status").value, vis = $("f-visible").value, ty = $("f-type").value, ft = $("f-featured").value;
    return VS.vehicles.filter(function (v) {
      if (q && name(v).toLowerCase().indexOf(q) === -1) return false;
      if (st && v.availability !== st) return false;
      if (vis === "shown" && !v.is_published) return false; if (vis === "hidden" && v.is_published) return false;
      if (ty && v.body_type_id !== ty) return false; if (ft === "yes" && !v.featured) return false;
      return true;
    });
  }
  function renderList() {
    var rows = filtered(), host = $("vehicle-list");
    $("v-count").textContent = rows.length + (rows.length === 1 ? " vehicle" : " vehicles") + (rows.length !== VS.vehicles.length ? " (filtered from " + VS.vehicles.length + ")" : "");
    if (!rows.length) { host.innerHTML = '<div class="empty-state">' + (VS.vehicles.length ? "No vehicles match your filters." : "No vehicles yet. Tap <strong>Add vehicle</strong> to create your first one.") + "</div>"; return; }
    host.innerHTML = rows.map(function (v) {
      var img = imagesOf(v)[0];
      return '<article class="prow" data-id="' + esc(v.id) + '"><div class="prow-thumb">' + (img ? '<img src="' + esc(img.thumb_url || img.url) + '" alt="" loading="lazy">' : '<span class="muted small">No photo</span>') + "</div>" +
        '<div class="prow-main"><strong>' + esc(name(v)) + '</strong><div class="muted small">' + esc(typeName(v.body_type_id)) + (v.mileage != null ? " · " + Number(v.mileage).toLocaleString("en-US") + " km" : "") + " · " + esc(cap(v.transmission)) + " · " + esc(cap(v.fuel_type)) + "</div>" +
        '<div class="prow-badges"><span class="badge badge-' + esc(v.availability) + '">' + esc(cap(v.availability)) + "</span>" + (v.is_published ? "" : '<span class="badge badge-hidden">Hidden</span>') + (v.featured ? '<span class="badge badge-feature">Featured</span>' : "") + "</div></div>" +
        '<div class="prow-price"><strong>' + money(v.price) + "</strong></div>" +
        '<div class="prow-actions"><select class="form-control status-select" data-act="status" aria-label="Availability">' + ["available", "reserved", "sold"].map(function (s) { return '<option value="' + s + '"' + (v.availability === s ? " selected" : "") + ">" + cap(s) + "</option>"; }).join("") + "</select>" +
        '<button type="button" class="btn btn-ghost btn-sm" data-act="edit">Edit</button><button type="button" class="btn btn-ghost btn-sm" data-act="price">Price</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-act="feature">' + (v.featured ? "Unfeature" : "Feature") + '</button><button type="button" class="btn btn-ghost btn-sm" data-act="toggle">' + (v.is_published ? "Hide" : "Show") + "</button>" +
        '<button type="button" class="btn btn-danger btn-sm" data-act="delete">Delete</button></div></article>';
    }).join("");
  }
  async function quickUpdate(id, patch, okMsg) {
    var r = await db.from("vehicles").update(patch).eq("id", id).select().single();
    if (r.error) { toast(explain(r.error), "error"); renderList(); return false; }
    VS.vehicles = VS.vehicles.map(function (v) { return v.id === id ? r.data : v; }); renderList(); toast(okMsg, "success"); return true;
  }
  A.deleteVehicle = async function (id) {
    var v = VS.vehicles.filter(function (x) { return x.id === id; })[0]; if (!v) return false;
    var paths = pathsOf(imagesOf(v)), r = await db.from("vehicles").delete().eq("id", id);
    if (r.error) { toast(explain(r.error), "error"); return false; }
    VS.vehicles = VS.vehicles.filter(function (x) { return x.id !== id; }); renderList();
    try { await A.removeFiles(paths); } catch (e) { console.warn(e); toast("Vehicle deleted, but some photos could not be removed from storage.", "error"); return true; }
    toast("Vehicle deleted.", "success"); return true;
  };

  function showForm(show) { $("vehicle-form-wrap").classList.toggle("hidden", !show); $("vehicle-list-wrap").classList.toggle("hidden", show); if (show) window.scrollTo({ top: 0 }); }
  function specRow(l, v) {
    var row = document.createElement("div"); row.className = "spec-row";
    row.innerHTML = '<input class="form-control" data-spec="label" type="text" placeholder="e.g. Doors" maxlength="60" value="' + esc(l || "") + '" aria-label="Specification name"><input class="form-control" data-spec="value" type="text" placeholder="e.g. 4" maxlength="200" value="' + esc(v || "") + '" aria-label="Specification value"><button type="button" class="btn btn-ghost btn-sm" data-remove-spec aria-label="Remove">✕</button>';
    return row;
  }
  function readSpecs() {
    var out = []; Array.prototype.forEach.call($("spec-rows").querySelectorAll(".spec-row"), function (r) {
      var l = r.querySelector('[data-spec="label"]').value.trim(), v = r.querySelector('[data-spec="value"]').value.trim(); if (l && v) out.push({ label: l, value: v }); });
    return out;
  }
  function renderImages() {
    var items = [];
    VS.existing.forEach(function (img, i) {
      items.push('<div class="img-tile"><img src="' + esc(img.thumb_url || img.url) + '" alt="Saved photo ' + (i + 1) + '">' + (i === 0 ? '<span class="img-main">Main photo</span>' : "") +
        '<div class="img-tile-actions">' + (i > 0 ? '<button type="button" data-img="main" data-i="' + i + '">Make main</button>' : "") + '<button type="button" data-img="remove-saved" data-i="' + i + '">Remove</button></div></div>');
    });
    VS.pending.forEach(function (p, i) {
      items.push('<div class="img-tile pending"><img src="' + esc(p.previewUrl) + '" alt="New photo ' + (i + 1) + '"><span class="img-new">New – not uploaded yet</span><div class="progress hidden" data-progress="' + i + '"><div></div></div><div class="img-tile-actions"><button type="button" data-img="remove-new" data-i="' + i + '">Remove</button></div></div>');
    });
    $("image-grid").innerHTML = items.join("") || '<p class="muted small" style="margin:0">No photos yet.</p>';
    $("image-count").textContent = (VS.existing.length + VS.pending.length) + " of " + MAX_IMAGES + " photos";
  }
  A.addFiles = function (list) {
    var errors = [];
    Array.prototype.forEach.call(list, function (f) {
      var e = validateImage(f); if (e) { errors.push(e); return; }
      if (VS.existing.length + VS.pending.length >= MAX_IMAGES) { errors.push("You can add up to " + MAX_IMAGES + " photos per vehicle."); return; }
      VS.pending.push({ file: f, previewUrl: (window.URL && URL.createObjectURL) ? URL.createObjectURL(f) : "" });
    });
    renderImages(); $("image-errors").innerHTML = errors.length ? '<div class="alert alert-error">' + errors.map(esc).join("<br>") + "</div>" : "";
  };
  function resetForm() {
    $("vehicle-form").reset(); $("spec-rows").innerHTML = ""; $("form-errors").innerHTML = ""; $("image-errors").innerHTML = ""; $("upload-status").textContent = "";
    VS.existing = []; VS.removed = []; VS.pending.forEach(function (p) { try { URL.revokeObjectURL(p.previewUrl); } catch (e) { /* ignore */ } }); VS.pending = [];
    document.querySelectorAll(".invalid").forEach(function (el) { el.classList.remove("invalid"); }); document.querySelectorAll(".field-error").forEach(function (el) { el.remove(); });
  }
  function fillTypeSelects() {
    var opts = VS.types.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.name) + "</option>"; }).join("");
    $("v-type").innerHTML = '<option value="">Choose a type…</option>' + opts; $("f-type").innerHTML = '<option value="">All types</option>' + opts;
  }
  A.openForm = function (v) {
    resetForm(); VS.editing = v || null;
    $("form-title").textContent = v ? "Edit vehicle" : "Add vehicle";
    if (v) {
      $("v-make").value = v.make || ""; $("v-model").value = v.model || ""; $("v-variant").value = v.variant || ""; $("v-year").value = v.year || "";
      $("v-price").value = v.price != null ? v.price : ""; $("v-old-price").value = v.old_price != null ? v.old_price : ""; $("v-mileage").value = v.mileage != null ? v.mileage : "";
      $("v-engine").value = v.engine_capacity != null ? v.engine_capacity : ""; $("v-trans").value = v.transmission || "automatic"; $("v-fuel").value = v.fuel_type || "petrol";
      $("v-condition").value = v.condition || "used"; $("v-type").value = v.body_type_id || ""; $("v-color").value = v.color || ""; $("v-drive").value = v.drive_type || "";
      $("v-seats").value = v.seats != null ? v.seats : ""; $("v-desc").value = v.description || ""; $("v-features").value = listOf(v.features).join("\n");
      $("v-avail").value = v.availability || "available"; $("v-published").checked = !!v.is_published; $("v-featured").checked = !!v.featured;
      listOf(v.specifications).forEach(function (s) { $("spec-rows").appendChild(specRow(s.label, s.value)); });
      VS.existing = imagesOf(v).map(function (i) { return { path: i.path, url: i.url, thumb_path: i.thumb_path, thumb_url: i.thumb_url }; });
    } else { $("v-published").checked = true; for (var i = 0; i < 2; i++) $("spec-rows").appendChild(specRow("", "")); }
    renderImages(); showForm(true);
  };
  function setFieldError(id, msg) { var el = $(id); el.classList.add("invalid"); var e = document.createElement("div"); e.className = "field-error"; e.textContent = msg; el.parentNode.appendChild(e); }
  function intField(id, min, max, label, errors, required) {
    var raw = $(id).value.trim();
    if (raw === "") { if (required) { setFieldError(id, "Please enter " + label + "."); errors.push(label + " is required."); } return null; }
    var n = Number(raw);
    if (!/^\d+$/.test(raw) || n < min || n > max) { setFieldError(id, "Enter a whole number between " + min + " and " + max + "."); errors.push(label + " is not valid."); return null; }
    return n;
  }
  A.validateVehicle = function () {
    document.querySelectorAll(".invalid").forEach(function (el) { el.classList.remove("invalid"); }); document.querySelectorAll(".field-error").forEach(function (el) { el.remove(); });
    var errors = [], make = $("v-make").value.trim(), model = $("v-model").value.trim();
    if (!make) { setFieldError("v-make", "Please enter the make."); errors.push("Make is required."); }
    if (!model) { setFieldError("v-model", "Please enter the model."); errors.push("Model is required."); }
    var year = intField("v-year", 1950, new Date().getFullYear() + 1, "the year", errors, true);
    var priceRaw = $("v-price").value.trim(), price = Number(priceRaw);
    if (priceRaw === "" || isNaN(price) || price < 0) { setFieldError("v-price", "Enter the price in USD, for example 28500."); errors.push("A valid price is required."); }
    else if (price > 99999999) { setFieldError("v-price", "That price is too big."); errors.push("Price too big."); }
    var oldRaw = $("v-old-price").value.trim(), oldPrice = null;
    if (oldRaw !== "") { oldPrice = Number(oldRaw); if (isNaN(oldPrice) || oldPrice < 0) { setFieldError("v-old-price", "Enter a valid previous price or leave it empty."); errors.push("Previous price is not valid."); } else if (!isNaN(price) && oldPrice <= price) { setFieldError("v-old-price", "Must be higher than the price, or leave empty."); errors.push("Previous price must be higher than the price."); } }
    var mileage = intField("v-mileage", 0, 5000000, "the mileage", errors, false), engine = intField("v-engine", 50, 20000, "the engine capacity", errors, false), seats = intField("v-seats", 1, 80, "the seats", errors, false);
    if (!$("v-type").value) { setFieldError("v-type", "Please choose a vehicle type."); errors.push("Vehicle type is required."); }
    if (errors.length) return { errors: errors };
    function val(id) { var v = $(id).value.trim(); return v === "" ? null : v; }
    return { values: {
      make: make, model: model, variant: val("v-variant"), year: year, price: Math.round(price * 100) / 100, old_price: oldPrice == null ? null : Math.round(oldPrice * 100) / 100,
      mileage: mileage, engine_capacity: engine, transmission: $("v-trans").value, fuel_type: $("v-fuel").value, condition: $("v-condition").value, body_type_id: $("v-type").value,
      color: val("v-color"), drive_type: val("v-drive"), seats: seats, description: val("v-desc"),
      features: $("v-features").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 60), specifications: readSpecs(),
      availability: $("v-avail").value, is_published: $("v-published").checked, featured: $("v-featured").checked } };
  };
  function setSaving(on, label) { VS.saving = on; ["save-vehicle", "cancel-form"].forEach(function (id) { $(id).disabled = on; }); if (label !== undefined) $("upload-status").textContent = label; }

  A.saveVehicle = async function () {
    if (VS.saving) return; $("form-errors").innerHTML = "";
    var v = A.validateVehicle();
    if (v.errors) {
      $("form-errors").innerHTML = '<div class="alert alert-error"><strong>Please fix the following:</strong><br>' + v.errors.map(esc).join("<br>") + "</div>";
      var first = document.querySelector(".invalid"); if (first) first.scrollIntoView({ behavior: "smooth", block: "center" }); return;
    }
    setSaving(true, "Saving…");
    var isNew = !VS.editing, id = isNew ? uuid() : VS.editing.id, uploaded = [];
    try {
      for (var i = 0; i < VS.pending.length; i++) {
        var bar = document.querySelector('[data-progress="' + i + '"]'); if (bar) bar.classList.remove("hidden");
        setSaving(true, "Uploading photo " + (i + 1) + " of " + VS.pending.length + "…");
        uploaded.push(await A.uploadVehiclePhoto(VS.pending[i].file, "vehicles/" + id, function (f) { if (bar) bar.firstElementChild.style.width = Math.round(f * 100) + "%"; }));
      }
      setSaving(true, "Saving vehicle…");
      var payload = Object.assign({}, v.values, { images: VS.existing.map(function (x) { return { path: x.path, url: x.url, thumb_path: x.thumb_path, thumb_url: x.thumb_url }; }).concat(uploaded) });
      var r = isNew ? await db.from("vehicles").insert(Object.assign({ id: id }, payload)).select().single() : await db.from("vehicles").update(payload).eq("id", id).select().single();
      if (r.error) throw r.error;
      if (VS.removed.length) { try { await A.removeFiles(pathsOf(VS.removed)); } catch (e) { console.warn("Old photos not removed:", e); } }
      VS.vehicles = isNew ? [r.data].concat(VS.vehicles) : VS.vehicles.map(function (x) { return x.id === id ? r.data : x; });
      setSaving(false, ""); toast("Vehicle saved.", "success"); closeForm(); renderList();
    } catch (err) {
      console.error(err);
      if (uploaded.length) { try { await A.removeFiles(pathsOf(uploaded)); } catch (e) { /* ignore */ } }
      setSaving(false, ""); $("form-errors").innerHTML = '<div class="alert alert-error"><strong>Could not save.</strong> ' + esc(explain(err)) + "</div>"; $("form-errors").scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };
  function closeForm() { resetForm(); VS.editing = null; showForm(false); try { history.replaceState(null, "", location.pathname); } catch (e) { /* ignore */ } }

  async function initVehicles() {
    try {
      var tr = await db.from("vehicle_types").select("id,name,slug").order("sort_order").order("name"); if (tr.error) throw tr.error; VS.types = tr.data || [];
      var vr = await db.from("vehicles").select("*").order("created_at", { ascending: false }).limit(1000); if (vr.error) throw vr.error; VS.vehicles = vr.data || [];
    } catch (err) { $("page-alert").innerHTML = '<div class="alert alert-error">' + esc(explain(err)) + "</div>"; return; }
    fillTypeSelects();
    var makes = {}; VS.vehicles.forEach(function (v) { if (v.make) makes[v.make] = 1; });
    $("make-list").innerHTML = Object.keys(makes).sort().map(function (m) { return '<option value="' + esc(m) + '">'; }).join("");
    var P = new URLSearchParams(location.search);
    [["status", "f-status"], ["visible", "f-visible"], ["featured", "f-featured"]].forEach(function (p) { if (P.get(p[0])) $(p[1]).value = P.get(p[0]); });
    renderList();
    ["f-search", "f-status", "f-visible", "f-type", "f-featured"].forEach(function (id) { $(id).addEventListener(id === "f-search" ? "input" : "change", renderList); });
    $("clear-filters").addEventListener("click", function () { ["f-search", "f-status", "f-visible", "f-type", "f-featured"].forEach(function (id) { $(id).value = ""; }); renderList(); });
    $("add-vehicle").addEventListener("click", function () { if (!VS.types.length) { toast("Create a vehicle type first (Vehicle types page).", "error"); return; } A.openForm(null); });
    $("cancel-form").addEventListener("click", function () { if (VS.pending.length && !window.confirm("Leave without saving? New photos you picked will be discarded.")) return; closeForm(); });

    $("vehicle-list").addEventListener("change", function (e) {
      var sel = e.target.closest('select[data-act="status"]'); if (!sel) return;
      var id = sel.closest(".prow").getAttribute("data-id"); quickUpdate(id, { availability: sel.value }, "Marked as " + cap(sel.value) + ".");
    });
    $("vehicle-list").addEventListener("click", async function (e) {
      var btn = e.target.closest("button[data-act]"); if (!btn) return;
      var id = btn.closest(".prow").getAttribute("data-id"), v = VS.vehicles.filter(function (x) { return x.id === id; })[0]; if (!v) return;
      var act = btn.getAttribute("data-act");
      if (act === "edit") A.openForm(v);
      else if (act === "toggle") quickUpdate(id, { is_published: !v.is_published }, v.is_published ? "Vehicle hidden from the website." : "Vehicle is now shown on the website.");
      else if (act === "feature") quickUpdate(id, { featured: !v.featured }, v.featured ? "Removed from featured." : "Marked as featured.");
      else if (act === "price") {
        var raw = window.prompt("New price in USD for " + name(v) + ":", v.price); if (raw === null) return;
        var p = Number(String(raw).replace(/[$,\s]/g, ""));
        if (raw.trim() === "" || isNaN(p) || p < 0 || p > 99999999) { toast("Please enter a valid price, for example 28500.", "error"); return; }
        var patch = { price: Math.round(p * 100) / 100 }; if (v.old_price != null && Number(v.old_price) <= patch.price) patch.old_price = null;
        quickUpdate(id, patch, "Price updated to " + money(patch.price) + ".");
      } else if (act === "delete") { if (window.confirm('Delete "' + name(v) + '" permanently?\n\nIts photos will be deleted too. This cannot be undone.')) A.deleteVehicle(id); }
    });
    $("add-spec").addEventListener("click", function () { $("spec-rows").appendChild(specRow("", "")); });
    $("spec-rows").addEventListener("click", function (e) { var b = e.target.closest("[data-remove-spec]"); if (b) b.closest(".spec-row").remove(); });
    $("v-files").addEventListener("change", function (e) { A.addFiles(e.target.files); e.target.value = ""; });
    $("image-grid").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-img]"); if (!b) return; var i = parseInt(b.getAttribute("data-i"), 10), act = b.getAttribute("data-img");
      if (act === "remove-saved") { VS.removed.push(VS.existing[i]); VS.existing.splice(i, 1); }
      else if (act === "remove-new") { try { URL.revokeObjectURL(VS.pending[i].previewUrl); } catch (er) { /* ignore */ } VS.pending.splice(i, 1); }
      else if (act === "main") { var m = VS.existing.splice(i, 1)[0]; VS.existing.unshift(m); }
      renderImages();
    });
    $("vehicle-form").addEventListener("submit", function (e) { e.preventDefault(); A.saveVehicle(); });
    if (P.get("new") === "1") $("add-vehicle").click();
    if (P.get("edit")) { var ev = VS.vehicles.filter(function (x) { return x.id === P.get("edit"); })[0]; if (ev) A.openForm(ev); }
  }

  /* ---------------- VEHICLE TYPES ---------------- */
  var TS = { list: [], counts: {} };
  A.typeState = TS;
  async function loadTypes() {
    var r = await Promise.all([db.from("vehicle_types").select("*").order("sort_order").order("name"), db.from("vehicles").select("body_type_id").limit(2000)]);
    if (r[0].error) throw r[0].error; if (r[1].error) throw r[1].error;
    TS.list = r[0].data || []; TS.counts = {}; (r[1].data || []).forEach(function (v) { if (v.body_type_id) TS.counts[v.body_type_id] = (TS.counts[v.body_type_id] || 0) + 1; });
  }
  function renderTypes() {
    var host = $("type-list");
    if (!TS.list.length) { host.innerHTML = '<div class="empty-state">No vehicle types yet. Add one above.</div>'; return; }
    host.innerHTML = TS.list.map(function (c) {
      var n = TS.counts[c.id] || 0;
      return '<article class="crow" data-id="' + esc(c.id) + '"><div class="crow-main"><strong>' + esc(c.name) + '</strong><div class="muted small">' + n + (n === 1 ? " vehicle" : " vehicles") + (c.description ? " · " + esc(c.description) : "") + "</div></div>" +
        '<div class="crow-actions"><button type="button" class="btn btn-ghost btn-sm" data-act="rename">Rename</button><button type="button" class="btn btn-danger btn-sm" data-act="delete">Delete</button></div></article>';
    }).join("");
  }
  function uniqueSlug(base, ignoreId) { var s = base || "type", n = 2, c = s; while (TS.list.some(function (x) { return x.slug === c && x.id !== ignoreId; })) { c = s + "-" + n; n++; } return c; }
  function sortTypes() { TS.list.sort(function (a, b) { return (a.sort_order - b.sort_order) || a.name.localeCompare(b.name); }); }
  A.addType = async function (nm, desc) {
    nm = String(nm || "").trim();
    if (!nm) return { ok: false, message: "Please type a name." }; if (nm.length > 80) return { ok: false, message: "The name is too long (max 80 characters)." };
    if (TS.list.some(function (c) { return c.name.toLowerCase() === nm.toLowerCase(); })) return { ok: false, message: 'A type called "' + nm + '" already exists.' };
    var max = TS.list.reduce(function (m, c) { return Math.max(m, c.sort_order || 0); }, 0);
    var r = await db.from("vehicle_types").insert({ name: nm, slug: uniqueSlug(slugify(nm)), description: (desc || "").trim() || null, sort_order: max + 10 }).select().single();
    if (r.error) return { ok: false, message: explain(r.error) };
    TS.list.push(r.data); sortTypes(); renderTypes(); return { ok: true };
  };
  A.renameType = async function (id, nm) {
    nm = String(nm || "").trim(); if (!nm) return { ok: false, message: "The name cannot be empty." };
    if (TS.list.some(function (c) { return c.id !== id && c.name.toLowerCase() === nm.toLowerCase(); })) return { ok: false, message: "Another type already has that name." };
    var r = await db.from("vehicle_types").update({ name: nm, slug: uniqueSlug(slugify(nm), id) }).eq("id", id).select().single();
    if (r.error) return { ok: false, message: explain(r.error) };
    TS.list = TS.list.map(function (c) { return c.id === id ? r.data : c; }); sortTypes(); renderTypes(); return { ok: true };
  };
  A.deleteType = async function (id) {
    var cnt = await db.from("vehicles").select("id", { count: "exact", head: true }).eq("body_type_id", id);
    if (cnt.error) return { ok: false, message: explain(cnt.error) };
    if ((cnt.count || 0) > 0) return { ok: false, blocked: true, message: "This type still has " + cnt.count + (cnt.count === 1 ? " vehicle" : " vehicles") + ". Move them to another type first (Inventory → Edit), then delete it." };
    var r = await db.from("vehicle_types").delete().eq("id", id); if (r.error) return { ok: false, message: explain(r.error) };
    TS.list = TS.list.filter(function (c) { return c.id !== id; }); renderTypes(); return { ok: true };
  };
  async function initTypes() {
    try { await loadTypes(); } catch (err) { $("page-alert").innerHTML = '<div class="alert alert-error">' + esc(explain(err)) + "</div>"; return; }
    renderTypes();
    $("type-form").addEventListener("submit", async function (e) {
      e.preventDefault(); var r = await A.addType($("t-name").value, $("t-desc").value);
      if (r.ok) { $("t-name").value = ""; $("t-desc").value = ""; toast("Vehicle type added.", "success"); } else toast(r.message, "error");
    });
    $("type-list").addEventListener("click", async function (e) {
      var btn = e.target.closest("button[data-act]"); if (!btn) return;
      var id = btn.closest(".crow").getAttribute("data-id"), c = TS.list.filter(function (x) { return x.id === id; })[0]; if (!c) return;
      if (btn.getAttribute("data-act") === "rename") { var nm = window.prompt("New name for this type:", c.name); if (nm === null) return; var r = await A.renameType(id, nm); toast(r.ok ? "Renamed." : r.message, r.ok ? "success" : "error"); }
      else { if (!window.confirm('Delete the type "' + c.name + '"?')) return; var d = await A.deleteType(id); toast(d.ok ? "Vehicle type deleted." : d.message, d.ok ? "success" : "error"); }
    });
  }

  /* ---------------- SETTINGS ---------------- */
  var SS = { heroFile: null, heroPreview: "", currentHero: "", oldHeroPath: "", testimonials: [] };
  A.settingsState = SS;
  A.cleanNumber = function (raw) { return String(raw || "").replace(/[^\d]/g, ""); };
  function renderTestimonials() {
    $("testimonial-editor").innerHTML = SS.testimonials.map(function (t, i) {
      return '<div class="loc-edit" data-i="' + i + '"><div class="loc-edit-head"><strong>Testimonial ' + (i + 1) + '</strong><span><button type="button" class="btn btn-danger btn-sm" data-t="remove">Remove</button></span></div>' +
        '<div class="form-grid"><div class="form-group"><label>Customer name</label><input class="form-control" data-f="name" type="text" maxlength="80" value="' + esc(t.name) + '"></div>' +
        '<div class="form-group"><label>Vehicle bought</label><input class="form-control" data-f="vehicle" type="text" maxlength="100" value="' + esc(t.vehicle) + '"></div>' +
        '<div class="form-group full"><label>Review</label><textarea class="form-control" data-f="text" maxlength="500" style="min-height:80px">' + esc(t.text) + "</textarea></div></div></div>";
    }).join("") || '<p class="muted">No testimonials – the section is hidden on the website.</p>';
  }
  function syncTestimonials() {
    SS.testimonials = Array.prototype.map.call($("testimonial-editor").querySelectorAll(".loc-edit"), function (n) {
      function f(k) { return n.querySelector('[data-f="' + k + '"]').value.trim(); } return { name: f("name"), vehicle: f("vehicle"), text: f("text") }; });
  }
  function renderHero() {
    $("hero-preview").src = SS.heroPreview || SS.currentHero || "../assets/images/hero-default.jpg";
    $("hero-reset").classList.toggle("hidden", !(SS.currentHero || SS.heroFile));
  }
  A.saveSettings = async function () {
    var box = $("form-errors"); box.innerHTML = ""; syncTestimonials();
    var errors = [], nm = $("s-name").value.trim(); if (!nm) errors.push("Business name is required.");
    var wa = A.cleanNumber($("s-wa").value), ph = A.cleanNumber($("s-phone").value);
    if (!/^\d{8,15}$/.test(wa)) errors.push("The WhatsApp number must have 8 to 15 digits, including the country code (e.g. 263787307327).");
    if (ph && !/^\d{8,15}$/.test(ph)) errors.push("The call number must have 8 to 15 digits, including the country code.");
    var email = $("s-email").value.trim(); if (email && !DCS_isPlaceholder(email) && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.push("The email address does not look right.");
    var tests = SS.testimonials.filter(function (t) { return t.name || t.text || t.vehicle; });
    tests.forEach(function (t, i) { if (!t.text) errors.push("Testimonial " + (i + 1) + " needs a review text."); });
    if (errors.length) { box.innerHTML = '<div class="alert alert-error"><strong>Please fix:</strong><br>' + errors.map(esc).join("<br>") + "</div>"; box.scrollIntoView({ behavior: "smooth", block: "center" }); return { ok: false, errors: errors }; }
    var btn = $("save-settings"); btn.disabled = true; btn.textContent = "Saving…";
    var up = null;
    try {
      var heroUrl = SS.currentHero;
      if (SS.heroFile) { var blob = (await A.compress(SS.heroFile, 1920, 0.82)) || SS.heroFile; up = await A.uploadFile(blob, "branding", null); heroUrl = up.url; }
      function v(id) { return $(id).value.trim() || null; }
      var row = { id: 1, business_name: nm, tagline: v("s-tagline"), whatsapp_primary: wa, phone: ph || null, email: email || null, address: v("s-address"), opening_hours: v("s-hours"),
        instagram: v("s-instagram"), facebook: v("s-facebook"), tiktok: v("s-tiktok"), hero_title: v("s-hero-title"), hero_subtitle: v("s-hero-sub"), hero_image_url: heroUrl || null, about_text: v("s-about"), testimonials: tests };
      var r = await db.from("site_settings").upsert(row, { onConflict: "id" }).select().single(); if (r.error) throw r.error;
      if (up && SS.oldHeroPath) { try { await A.removeFiles([SS.oldHeroPath]); } catch (e) { /* ignore */ } }
      SS.currentHero = r.data.hero_image_url || ""; SS.heroFile = null; SS.heroPreview = ""; if (up) SS.oldHeroPath = up.path;
      renderHero(); toast("Settings saved.", "success"); return { ok: true };
    } catch (err) {
      console.error(err); if (up) { try { await A.removeFiles([up.path]); } catch (e) { /* ignore */ } }
      box.innerHTML = '<div class="alert alert-error"><strong>Could not save.</strong> ' + esc(explain(err)) + "</div>"; return { ok: false, errors: [explain(err)] };
    } finally { btn.disabled = false; btn.textContent = "Save settings"; }
  };
  function DCS_isPlaceholder(v) { return /^\s*\[/.test(String(v || "")); }

  async function initSettings() {
    var s = null;
    try { var r = await db.from("site_settings").select("*").eq("id", 1).maybeSingle(); if (r.error) throw r.error; s = r.data; }
    catch (err) { $("page-alert").innerHTML = '<div class="alert alert-error">' + esc(explain(err)) + "</div>"; return; }
    if (!s) $("page-alert").innerHTML = '<div class="alert alert-warn">No settings found yet – fill the form and press Save to create them.</div>';
    s = s || {};
    var set = function (id, v, d) { $(id).value = v || d || ""; };
    set("s-name", s.business_name, "Dream Car Sales"); set("s-tagline", s.tagline); set("s-wa", s.whatsapp_primary, "263787307327"); set("s-phone", s.phone); set("s-email", s.email); set("s-address", s.address);
    set("s-hours", s.opening_hours); set("s-instagram", s.instagram); set("s-facebook", s.facebook); set("s-tiktok", s.tiktok); set("s-hero-title", s.hero_title); set("s-hero-sub", s.hero_subtitle); set("s-about", s.about_text);
    SS.currentHero = s.hero_image_url || "";
    var marker = "/object/public/" + BUCKET + "/"; SS.oldHeroPath = SS.currentHero.indexOf(marker) > -1 ? decodeURIComponent(SS.currentHero.split(marker)[1]) : "";
    SS.testimonials = listOf(s.testimonials); renderTestimonials(); renderHero();

    $("hero-file").addEventListener("change", function (e) {
      var f = e.target.files[0]; e.target.value = ""; if (!f) return;
      var msg = validateImage(f); if (msg) { toast(msg, "error"); return; }
      SS.heroFile = f; SS.heroPreview = (window.URL && URL.createObjectURL) ? URL.createObjectURL(f) : ""; renderHero();
    });
    $("hero-reset").addEventListener("click", function () { SS.heroFile = null; SS.heroPreview = ""; SS.currentHero = ""; renderHero(); toast("The default showroom photo will be used after you save."); });
    $("add-testimonial").addEventListener("click", function () { syncTestimonials(); SS.testimonials.push({ name: "", vehicle: "", text: "" }); renderTestimonials(); });
    $("testimonial-editor").addEventListener("click", function (e) {
      var b = e.target.closest("[data-t]"); if (!b) return; syncTestimonials();
      if (!window.confirm("Remove this testimonial?")) return; SS.testimonials.splice(parseInt(b.closest(".loc-edit").getAttribute("data-i"), 10), 1); renderTestimonials();
    });
    $("settings-form").addEventListener("submit", function (e) { e.preventDefault(); A.saveSettings(); });
    $("password-form").addEventListener("submit", async function (e) {
      e.preventDefault(); var p = $("new-password").value, c = $("confirm-password").value, box = $("password-msg");
      if (p.length < 8) { box.innerHTML = '<div class="alert alert-error">Use at least 8 characters.</div>'; return; }
      if (p !== c) { box.innerHTML = '<div class="alert alert-error">The two passwords do not match.</div>'; return; }
      var r = await db.auth.updateUser({ password: p });
      if (r.error) { box.innerHTML = '<div class="alert alert-error">' + esc(r.error.message) + "</div>"; return; }
      box.innerHTML = '<div class="alert alert-success">Password changed. Use the new password next time you log in.</div>'; $("new-password").value = ""; $("confirm-password").value = "";
    });
  }

  document.addEventListener("DOMContentLoaded", async function () {
    var page = document.body.getAttribute("data-admin"); if (!page) return;
    var session = await Auth.guard(); if (!session) return;
    renderShell(page);
    if (page === "dashboard") initDashboard(); else if (page === "vehicles") initVehicles(); else if (page === "types") initTypes(); else if (page === "settings") initSettings();
  });
})();
