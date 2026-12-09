/* DREAM CAR SALES – ABOUT and CONTACT pages (text comes from Admin -> Settings) */
(function () {
  "use strict";
  var DCS = window.DCS;
  function about() {
    var textEl = document.getElementById("about-text"), tagEl = document.getElementById("about-tagline");
    function paint() {
      textEl.textContent = DCS.settings.about_text; tagEl.textContent = DCS.settings.tagline;
      var wa = document.getElementById("about-wa"); if (wa) wa.href = DCS.waLink(DCS.settings.whatsapp_primary, DCS.generalMessage());
    }
    paint(); document.addEventListener("dcs:settings", paint);
    var host = document.getElementById("about-types");
    if (!DCS.db) { host.innerHTML = ""; return; }
    DCS.Vehicles.fetchTypes().then(function (t) {
      host.innerHTML = t.map(function (x) { return '<a class="chip" href="inventory.html?type=' + encodeURIComponent(x.slug) + '">' + DCS.esc(x.name) + "</a>"; }).join("");
    }).catch(function () { host.innerHTML = ""; });
  }
  function contact() {
    function line(v) { return !v ? "" : DCS.isPlaceholder(v) ? '<span class="placeholder">' + DCS.esc(v) + "</span>" : DCS.esc(v); }
    function paint() {
      var s = DCS.settings, phone = s.phone || s.whatsapp_primary;
      document.getElementById("c-wa").href = DCS.waLink(s.whatsapp_primary, DCS.generalMessage());
      document.getElementById("c-wa").setAttribute("data-source", "contact_page");
      document.getElementById("c-wa-num").textContent = DCS.formatPhone(s.whatsapp_primary);
      var call = document.getElementById("c-call"); call.href = DCS.telLink(phone);
      document.getElementById("c-call-num").textContent = DCS.formatPhone(phone);
      document.getElementById("c-email").innerHTML = DCS.emailHtml();
      document.getElementById("c-address").innerHTML = line(s.address);
      document.getElementById("c-hours").innerHTML = String(s.opening_hours || "").split("\n").filter(Boolean).map(line).join("<br>");
      document.getElementById("c-social").innerHTML = DCS.socialHtml();
      var map = document.getElementById("c-map"), real = s.address && !DCS.isPlaceholder(s.address);
      map.classList.toggle("hidden", !real); if (real) map.href = DCS.mapsLink(s.address);
    }
    paint(); document.addEventListener("dcs:settings", paint);
  }
  document.addEventListener("DOMContentLoaded", function () {
    var page = document.body.getAttribute("data-page");
    if (page === "about") about(); else if (page === "contact") contact();
  });
})();
