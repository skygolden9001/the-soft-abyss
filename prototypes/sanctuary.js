/* The Soft Abyss — behaviour shared by every room.
   Loaded synchronously in <head> so comfort settings apply before first paint
   and page scripts can rely on window.Sanctuary. Everything stays on this device. */
(function () {
  "use strict";

  var COMFORT_KEY = "soft-abyss-comfort-v1";
  var JOURNEY_KEY = "soft-abyss-journey-v1";
  var DEFAULT_VOLUME = 70;
  var ENDINGS_TOTAL = 5;
  var MEMORIES_TOTAL = 15;
  var FOLDS_TOTAL = 8;
  var TAGS_ENOUGH = 5;    /* E.'s tags to read before the house counts as visited */

  var ROOMS = {
    tape: { name: "Tape 07", href: "soft-abyss-tape-07.html" },
    house: { name: "The House That Remembers", href: "soft-abyss-house-that-remembers.html" },
    letter: { name: "A Letter from the Edge", href: "soft-abyss-letter-from-the-edge.html" }
  };

  var root = document.documentElement;
  var motionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };
  var volumeListeners = [];
  var dimListeners = [];

  function read(key) {
    try {
      var value = JSON.parse(localStorage.getItem(key));
      return value && typeof value === "object" ? value : {};
    } catch (e) { return {}; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage closed */ }
  }

  var saved = read(COMFORT_KEY);
  var comfort = {
    dim: saved.dim === true,
    still: saved.still === true,
    large: saved.large === true,
    volume: typeof saved.volume === "number" && isFinite(saved.volume)
      ? Math.max(0, Math.min(100, saved.volume))
      : DEFAULT_VOLUME
  };

  function isStill() { return comfort.still || motionQuery.matches; }

  function applyComfort() {
    root.classList.toggle("sa-dim", comfort.dim);
    root.classList.toggle("sa-still", isStill());
    root.classList.toggle("sa-large", comfort.large);
  }

  function journey(room) {
    var entry = read(JOURNEY_KEY)[room];
    return entry && typeof entry === "object" ? entry : {};
  }
  function count(list) { return Array.isArray(list) ? list.length : 0; }

  /* Left partway, so there is a place to return to. */
  function isPaused(room) {
    var j = journey(room);
    if (room === "tape") return count(j.path) > 1;
    if (room === "house") return !!j.room && j.room !== "foyer" && count(j.found) < MEMORIES_TOTAL;
    return j.layer > 1 && j.layer <= FOLDS_TOTAL;
  }
  function isUnvisited(room) {
    var j = journey(room);
    return !Object.keys(j).some(function (k) { return k !== "at" && (Array.isArray(j[k]) ? j[k].length : j[k]); });
  }

  window.Sanctuary = {
    still: isStill,
    /* Multiplier on each room's own level; 1 at the default volume. */
    volume: function () { return comfort.volume / DEFAULT_VOLUME; },
    dim: function () { return comfort.dim; },
    onDim: function (fn) { dimListeners.push(fn); },
    onVolume: function (fn) { volumeListeners.push(fn); },
    journey: journey,
    remember: function (room, patch) {
      var all = read(JOURNEY_KEY);
      var entry = all[room] && typeof all[room] === "object" ? all[room] : {};
      Object.keys(patch).forEach(function (k) { entry[k] = patch[k]; });
      entry.at = Date.now();
      all[room] = entry;
      write(JOURNEY_KEY, all);
    },
    /* Returning visitors get the way back first, and starting over second. */
    offerReturn: function (returnBtn, startBtn, offer) {
      returnBtn.hidden = !offer;
      startBtn.classList.toggle("btn--primary", !offer);
      startBtn.classList.toggle("btn--ghost", offer);
    },
    /* Which parts of the story someone has been through; each lights a window on the homepage
       and gives them a part of the poem in the Library. */
    seen: function () {
      return {
        tape: count(journey("tape").endings) > 0,
        house: count(journey("house").found) >= TAGS_ENOUGH,
        letter: journey("letter").complete === true,
        poem: journey("poem").read === true
      };
    },
    /* Somewhere to go after finishing a room: one not seen yet, or the poem that ends the story. */
    next: function (current) {
      var room = Object.keys(ROOMS).filter(function (r) { return r !== current && isUnvisited(r); })[0];
      return room
        ? { href: ROOMS[room].href, label: "Next: " + ROOMS[room].name }
        : { href: "soft-abyss-library.html#the-poem", label: "Read what E. left in the Library" };
    }
  };

  root.classList.add("js");
  applyComfort();

  /* ---------- Comfort panel ---------- */
  var SWITCHES = [
    { key: "dim", label: "Lower stimulation", note: "Softer color and sound, no grain or glow" },
    { key: "still", label: "Hold still", note: "No fades or movement" },
    { key: "large", label: "Larger text", note: "Everything a little bigger" }
  ];

  function buildComfort() {
    var actions = document.querySelector(".header-actions");
    if (!actions) return;

    var wrap = document.createElement("div");
    wrap.className = "comfort";
    wrap.innerHTML =
      '<button type="button" class="icon-btn" id="comfort-toggle" aria-expanded="false" aria-controls="comfort-panel" aria-label="Comfort settings" title="Comfort settings">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>' +
      "</button>" +
      '<div class="comfort__panel" id="comfort-panel" role="group" aria-label="Comfort settings" hidden>' +
        '<p class="comfort__title">Comfort</p>' +
        SWITCHES.map(function (s) {
          return '<button type="button" class="comfort__row" role="switch" data-comfort="' + s.key + '">' +
            '<span><span class="comfort__label">' + s.label + '</span><span class="comfort__note">' + s.note + "</span></span>" +
            '<span class="comfort__track" aria-hidden="true"></span></button>';
        }).join("") +
        (volumeListeners.length
          ? '<label class="comfort__volume"><span class="comfort__label">Volume</span>' +
            '<input type="range" min="0" max="100" step="1" id="comfort-volume"></label>'
          : "") +
        '<p class="comfort__foot">Remembered on this device only.</p>' +
      "</div>";
    actions.insertBefore(wrap, actions.firstChild);

    var toggle = wrap.querySelector("#comfort-toggle");
    var panel = wrap.querySelector("#comfort-panel");

    function setOpen(open) {
      panel.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
    }
    function sync() {
      wrap.querySelectorAll("[data-comfort]").forEach(function (row) {
        var key = row.getAttribute("data-comfort");
        var fromDevice = key === "still" && motionQuery.matches;
        row.setAttribute("aria-checked", String(comfort[key] || fromDevice));
        row.disabled = fromDevice;
        if (key === "still") {
          row.querySelector(".comfort__note").textContent =
            fromDevice ? "Already set by your device" : SWITCHES[1].note;
        }
      });
    }

    toggle.addEventListener("click", function () { setOpen(panel.hidden); });
    wrap.querySelectorAll("[data-comfort]").forEach(function (row) {
      row.addEventListener("click", function () {
        var key = row.getAttribute("data-comfort");
        comfort[key] = !comfort[key];
        write(COMFORT_KEY, comfort);
        applyComfort();
        dimListeners.forEach(function (fn) { fn(); });
        sync();
      });
    });
    var volume = wrap.querySelector("#comfort-volume");
    if (volume) {
      volume.value = String(comfort.volume);
      volume.addEventListener("input", function () {
        comfort.volume = Number(volume.value);
        write(COMFORT_KEY, comfort);
        volumeListeners.forEach(function (fn) { fn(); });
      });
    }
    wrap.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.hidden) {
        e.stopPropagation();
        setOpen(false);
        toggle.focus();
      }
    });
    wrap.addEventListener("focusout", function (e) {
      if (e.relatedTarget && !wrap.contains(e.relatedTarget)) setOpen(false);
    });
    document.addEventListener("click", function (e) {
      if (!wrap.contains(e.target)) setOpen(false);
    });
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener("change", function () { applyComfort(); sync(); });
    }
    sync();
  }

  /* ---------- Small-screen menu ---------- */
  function wireMenu() {
    var toggle = document.getElementById("nav-toggle");
    var menu = document.getElementById("nav-mobile");
    if (!toggle || !menu) return;
    function setOpen(open) {
      menu.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    }
    toggle.addEventListener("click", function () { setOpen(!menu.classList.contains("is-open")); });
    menu.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("click", function (e) {
      if (!menu.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("is-open")) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  /* ---------- Traces of earlier visits, shown on experience cards ---------- */
  function traceFor(room) {
    var j = window.Sanctuary.journey(room);
    var parts = [];
    if (room === "tape") {
      if (isPaused(room)) parts.push("Paused mid-tape");
      if (j.endings && j.endings.length) parts.push(j.endings.length + " of " + ENDINGS_TOTAL + " endings heard");
    } else if (room === "house") {
      if (j.found && j.found.length) parts.push(j.found.length + " of " + MEMORIES_TOTAL + " tags read");
    } else if (room === "letter") {
      if (isPaused(room)) parts.push("Paused at fold " + j.layer + " of " + FOLDS_TOTAL);
      if (j.complete) parts.push("Read to the signature");
    }
    return parts.join(" · ");
  }

  /* "#resume" asks the room to open where it was left. */
  function offerCard(card, room) {
    var link = card.querySelector(".exp-card__title a");
    var cta = card.querySelector(".exp-card__cta");
    if (!cta.dataset.start) cta.dataset.start = cta.textContent;
    link.href = ROOMS[room].href + (isPaused(room) ? "#resume" : "");
    cta.textContent = isPaused(room) ? "Continue" : cta.dataset.start;
  }

  function offerHero() {
    var link = document.getElementById("hero-return");
    if (!link) return;
    var latest = Object.keys(ROOMS).filter(isPaused).sort(function (a, b) {
      return (journey(b).at || 0) - (journey(a).at || 0);
    })[0];
    var enter = document.getElementById("hero-enter"), seen = window.Sanctuary.seen();
    var order = ["tape", "house", "letter"].filter(function (r) { return !seen[r]; });
    if (!enter.dataset.start) { enter.dataset.start = enter.textContent; enter.dataset.href = enter.getAttribute("href"); }
    /* Nothing seen yet: the button keeps the words in the page */
    if (order.length === 3) {
      enter.href = enter.dataset.href;
      enter.textContent = enter.dataset.start;
    } else {
      var next = order[0]
        ? { href: ROOMS[order[0]].href, label: "Next: " + ROOMS[order[0]].name }
        : { href: "soft-abyss-library.html#the-poem", label: seen.poem ? "Read the poem again" : "Read what E. left in the Library" };
      enter.href = next.href;
      enter.textContent = next.label;
    }
    enter.hidden = !!latest && latest === order[0];
    window.Sanctuary.offerReturn(link, enter, !!latest);
    if (latest) {
      link.href = ROOMS[latest].href + "#resume";
      link.textContent = "Continue " + ROOMS[latest].name;
    }
  }

  /* The house on the homepage keeps a window lit for every part of the story seen. */
  function lightHouse() {
    var house = document.getElementById("house-view");
    if (!house) return;
    var seen = window.Sanctuary.seen(), lit = ["tape", "house", "letter"].filter(function (r) { return seen[r]; }).length;
    Object.keys(seen).forEach(function (part) { house.classList.toggle("is-lit-" + part, seen[part]); });
    var said = seen.poem ? "Every window is lit. Something very large is asleep beside the house."
      : ["The lamp is on.", "One window lit. There are three.", "Two windows lit. There are three.", "Every window is lit."][lit];
    document.getElementById("house-caption").textContent = said;
    house.querySelector("svg").setAttribute("aria-label", "A small house on a hill at night, at the edge of a drop. " + said);
  }

  function showTraces() {
    var any = false;
    document.querySelectorAll("[data-journey]").forEach(function (node) {
      var text = traceFor(node.getAttribute("data-journey"));
      node.textContent = text;
      node.hidden = !text;
      any = any || !!text;
      offerCard(node.closest(".exp-card"), node.getAttribute("data-journey"));
    });
    offerHero();
    lightHouse();
    var forget = document.getElementById("forget-journey");
    if (forget) forget.hidden = !any;
  }

  function wireForget() {
    var forget = document.getElementById("forget-journey");
    if (!forget) return;
    forget.querySelector("button").addEventListener("click", function () {
      try { localStorage.removeItem(JOURNEY_KEY); } catch (e) { /* storage closed */ }
      showTraces();
      var main = document.getElementById("main");
      main.setAttribute("tabindex", "-1");
      main.focus({ preventScroll: true });
    });
  }

  /* The speaker's tooltip says what pressing it will do. */
  function wireSpeaker() {
    var speaker = document.getElementById("header-mute");
    if (!speaker) return;
    function sync() {
      speaker.title = speaker.getAttribute("aria-pressed") === "true" ? "Turn sound on" : "Turn sound off";
    }
    new MutationObserver(sync).observe(speaker, { attributes: true, attributeFilter: ["aria-pressed"] });
    sync();
  }

  document.addEventListener("DOMContentLoaded", function () {
    buildComfort();
    wireSpeaker();
    wireMenu();
    wireForget();
    showTraces();
  });
  /* Returning with the Back button restores the old page as it was; refresh the traces. */
  window.addEventListener("pageshow", function (e) { if (e.persisted) showTraces(); });
})();
