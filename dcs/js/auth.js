/* ==========================================================================
   DREAM CAR SALES – ADMIN LOGIN & PROTECTION
   - Logs the administrator in with Supabase Authentication (email + password).
   - Every admin page calls DCSAuth.guard(): if you are not logged in, or your
     account is not the registered administrator, you are sent to the login page.
   - The REAL protection is in the database (Row Level Security). This file only
     decides what the page shows. Even if someone bypassed this file, the database
     would still refuse to give them any admin power.
   There is NO public registration anywhere on this website.
   ========================================================================== */
(function () {
  "use strict";

  var CFG = window.DCS_CONFIG || {};
  var db = CFG.db;
  var Auth = {};

  Auth.db = db;

  function friendlyLoginError(err) {
    var msg = (err && err.message) || "";
    if (/invalid login credentials/i.test(msg)) return "Wrong email or password. Please try again.";
    if (/email not confirmed/i.test(msg)) return "This account is not confirmed yet. In Supabase, open Authentication → Users and confirm the user.";
    if (/rate limit|too many/i.test(msg)) return "Too many attempts. Please wait a few minutes and try again.";
    if (/failed to fetch|network/i.test(msg)) return "Cannot reach Supabase. Check your internet and the URL in js/supabase-config.js.";
    if (/invalid api key|apikey/i.test(msg)) return "The Supabase key is wrong. Check js/supabase-config.js.";
    return msg || "Login failed. Please try again.";
  }

  Auth.getSession = async function () {
    if (!db) return null;
    var r = await db.auth.getSession();
    return (r.data && r.data.session) || null;
  };

  /* Is the logged-in user the registered administrator? */
  Auth.isAdmin = async function (session) {
    if (!db) return false;
    session = session || (await Auth.getSession());
    if (!session) return false;
    var r = await db.from("admin_profiles").select("user_id,is_active").eq("user_id", session.user.id).eq("is_active", true).maybeSingle();
    if (r.error) { console.warn("Admin check failed:", r.error); return false; }
    return !!r.data;
  };

  Auth.login = async function (email, password) {
    if (!db) return { ok: false, message: "The website is not connected to Supabase yet. Fill in js/supabase-config.js first." };
    var r = await db.auth.signInWithPassword({ email: String(email).trim(), password: password });
    if (r.error) return { ok: false, message: friendlyLoginError(r.error) };
    var ok = await Auth.isAdmin(r.data.session);
    if (!ok) {
      await db.auth.signOut();
      return { ok: false, message: "This account is not the dealership administrator. Ask the person who set up the store to run database/admin-setup.sql for this email." };
    }
    return { ok: true, session: r.data.session };
  };

  Auth.logout = async function () {
    try { if (db) await db.auth.signOut(); } catch (e) { console.warn(e); }
    Auth.redirectToLogin();
  };

  Auth.redirectToLogin = function (reason) {
    var url = "index.html" + (reason ? "?reason=" + encodeURIComponent(reason) : "");
    window.location.replace(url);
  };

  /* Call at the top of every protected admin page. Resolves with the session
     only for the real administrator, otherwise redirects to the login page. */
  Auth.guard = async function () {
    if (!db) { Auth.showNotConnected(); return null; }
    var session;
    try { session = await Auth.getSession(); } catch (e) { session = null; }
    if (!session) { Auth.redirectToLogin("login"); return null; }
    var ok = false;
    try { ok = await Auth.isAdmin(session); } catch (e) { ok = false; }
    if (!ok) {
      try { await db.auth.signOut(); } catch (e) { /* ignore */ }
      Auth.redirectToLogin("denied");
      return null;
    }
    document.body.classList.remove("auth-pending");
    // If the session ends in another tab, leave this page.
    db.auth.onAuthStateChange(function (event) {
      if (event === "SIGNED_OUT") Auth.redirectToLogin("login");
    });
    return session;
  };

  Auth.showNotConnected = function () {
    var box = document.getElementById("auth-message");
    var html = '<div class="alert alert-warn"><strong>Website not connected.</strong> Open <strong>js/supabase-config.js</strong> and paste your Supabase Project URL and anon key (Setup Guide).</div>';
    if (box) { box.innerHTML = html; }
    document.body.classList.remove("auth-pending");
    var main = document.querySelector(".admin-main");
    if (main && !box) main.innerHTML = html;
  };

  /* ---------------- Login page ---------------- */
  function initLoginPage() {
    var form = document.getElementById("login-form");
    if (!form) return;
    var msg = document.getElementById("auth-message");
    var btn = document.getElementById("login-btn");
    var reason = new URLSearchParams(location.search).get("reason");
    if (reason === "denied") msg.innerHTML = '<div class="alert alert-error">That account is not allowed to manage this website.</div>';
    else if (reason === "login") msg.innerHTML = '<div class="alert alert-info">Please log in to continue.</div>';

    if (!db) { Auth.showNotConnected(); btn.disabled = true; return; }

    // Already logged in as admin? Go straight to the dashboard.
    Auth.getSession().then(function (s) { return s ? Auth.isAdmin(s) : false; }).then(function (ok) {
      if (ok) window.location.replace("dashboard.html");
    }).catch(function () { /* stay on login */ });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var email = document.getElementById("login-email").value;
      var pass = document.getElementById("login-password").value;
      if (!email.trim() || !pass) {
        msg.innerHTML = '<div class="alert alert-error">Please enter your email and password.</div>';
        return;
      }
      btn.disabled = true;
      btn.textContent = "Logging in…";
      msg.innerHTML = "";
      try {
        var r = await Auth.login(email, pass);
        if (r.ok) { window.location.replace("dashboard.html"); return; }
        msg.innerHTML = '<div class="alert alert-error">' + escapeHtml(r.message) + "</div>";
      } catch (err) {
        msg.innerHTML = '<div class="alert alert-error">' + escapeHtml(friendlyLoginError(err)) + "</div>";
      }
      btn.disabled = false;
      btn.textContent = "Log in";
    });
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  window.DCSAuth = Auth;
  document.addEventListener("DOMContentLoaded", initLoginPage);
})();
