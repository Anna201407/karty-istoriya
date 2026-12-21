(function () {
  "use strict";

  var BLOCKS = [{"id":"1","from":1,"to":14,"title":"Мир 1945–1961"},{"id":"2","from":15,"to":49,"title":"Мир 1962–2024"},{"id":"3","from":50,"to":81,"title":"Россия 1992–2014"},{"id":"4","from":82,"to":115,"title":"Россия 2014–2026"}];
  var BLOCK_TITLES = {};
  BLOCKS.forEach(function (b) { BLOCK_TITLES[b.id] = b.title; });

  var CHUNKS = ["cards-01.json","cards-02.json","cards-03.json","cards-04.json","cards-05.json","cards-06.json","cards-07.json","cards-08.json","cards-09.json","cards-10.json","cards-11.json","cards-12.json"];
  var ERA_IMGS = {"1":"img/era-1945.jpg","2":"img/era-1962.jpg","3":"img/era-1992.jpg","4":"img/era-2014.jpg"};

  var cardEl = document.getElementById("card");
  var backEra = document.getElementById("backEra");
  var posEl = document.getElementById("pos");
  var totalEl = document.getElementById("total");
  var metaNum = document.getElementById("metaNum");
  var metaBlock = document.getElementById("metaBlock");
  var metaNum2 = document.getElementById("metaNum2");
  var metaBlock2 = document.getElementById("metaBlock2");
  var frontDate = document.getElementById("frontDate");
  var backEvent = document.getElementById("backEvent");
  var backDef = document.getElementById("backDef");
  var backMeaning = document.getElementById("backMeaning");
  var flipBtn = document.getElementById("flip");
  var chipsEl = document.getElementById("chips");
  var hintEl = document.getElementById("hint");

  var state = { filter: "all", order: [], pos: 0, flipped: false, cards: [], status: "loading" };

  if (typeof window.fetch !== "function") {
    window.fetch = function (url) {
      return new Promise(function (resolve, reject) {
        var xhr = new XMLHttpRequest();
        xhr.open("GET", url, true);
        xhr.onreadystatechange = function () {
          if (xhr.readyState !== 4) return;
          if (xhr.status >= 200 && xhr.status < 300) {
            var text = xhr.responseText;
            resolve({
              ok: true,
              status: xhr.status,
              json: function () { return Promise.resolve(JSON.parse(text)); },
              text: function () { return Promise.resolve(text); }
            });
          } else {
            reject(new Error("HTTP " + xhr.status));
          }
        };
        xhr.onerror = function () { reject(new Error("network error")); };
        xhr.ontimeout = function () { reject(new Error("timeout")); };
        xhr.send();
      });
    };
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      regs.forEach(function (r) { r.unregister(); });
    }).catch(function () {});
  }
  if (typeof caches !== "undefined" && caches.keys) {
    caches.keys().then(function (keys) {
      keys.forEach(function (k) { caches.delete(k); });
    }).catch(function () {});
  }

  BLOCKS.forEach(function (b) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.dataset.block = b.id;
    btn.setAttribute("aria-pressed", "false");
    btn.textContent = b.title;
    chipsEl.appendChild(btn);
  });

  function baseOrder() {
    var all = state.cards.map(function (_, i) { return i; });
    if (state.filter === "all") return all;
    return all.filter(function (i) { return state.cards[i].block === state.filter; });
  }

  function current() { return state.cards[state.order[state.pos]]; }

  function setFlipped(v) {
    state.flipped = v;
    cardEl.classList.toggle("is-flipped", v);
    cardEl.setAttribute("aria-pressed", v ? "true" : "false");
    flipBtn.textContent = v ? "Показать дату" : "Перевернуть";
  }

  function render() {
    if (state.status !== "ready") {
      metaNum.textContent = "№ 1";
      metaNum2.textContent = "№ 1";
      metaBlock.textContent = "";
      metaBlock2.textContent = "";
      backEvent.textContent = "";
      backDef.textContent = "";
      backMeaning.style.display = "none";
      if (backEra) { backEra.hidden = true; backEra.removeAttribute("src"); }
      posEl.textContent = "—";
      totalEl.textContent = "115";
      setFlipped(false);
      if (state.status === "error") {
        frontDate.textContent = "Нет связи";
        hintEl.textContent = "Не удалось загрузить карточки. Нажмите «Повторить».";
        flipBtn.textContent = "Повторить";
      } else {
        frontDate.textContent = "Загрузка…";
        hintEl.textContent = "Загружаем карточки…";
        flipBtn.textContent = "Перевернуть";
      }
      return;
    }
    var c = current();
    if (!c) return;
    metaNum.textContent = "№ " + c.n;
    metaNum2.textContent = "№ " + c.n;
    metaBlock.textContent = BLOCK_TITLES[c.block] || "";
    metaBlock2.textContent = BLOCK_TITLES[c.block] || "";
    frontDate.textContent = c.date;
    hintEl.textContent = "Нажмите, чтобы увидеть событие";
    backEvent.textContent = c.event;
    backDef.textContent = c.def;
    if (backEra) {
      var eraSrc = ERA_IMGS[c.block] || "";
      if (eraSrc) {
        if (backEra.getAttribute("src") !== eraSrc) backEra.src = eraSrc;
        backEra.hidden = false;
      } else {
        backEra.hidden = true;
      }
    }
    if (c.meaning) {
      backMeaning.innerHTML = "";
      var b = document.createElement("b");
      b.textContent = "Значение. ";
      backMeaning.appendChild(b);
      backMeaning.appendChild(document.createTextNode(c.meaning));
      backMeaning.style.display = "";
    } else {
      backMeaning.style.display = "none";
    }
    posEl.textContent = String(state.pos + 1);
    totalEl.textContent = String(state.order.length);
    Array.prototype.forEach.call(cardEl.querySelectorAll(".face"), function (f) { f.scrollTop = 0; });
    setFlipped(false);
  }

  function next() {
    if (state.status !== "ready" || !state.order.length) return;
    state.pos = (state.pos + 1) % state.order.length;
    render();
  }

  function prev() {
    if (state.status !== "ready" || !state.order.length) return;
    state.pos = (state.pos - 1 + state.order.length) % state.order.length;
    render();
  }

  function shuffle() {
    if (state.status !== "ready") return;
    var arr = state.order.slice();
    for (var i = arr.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    state.order = arr;
    state.pos = 0;
    render();
  }

  function applyFilter(id) {
    state.filter = id;
    Array.prototype.forEach.call(chipsEl.querySelectorAll(".chip"), function (c) {
      c.setAttribute("aria-pressed", c.dataset.block === id ? "true" : "false");
    });
    if (state.status === "ready") {
      state.order = baseOrder();
      state.pos = 0;
      render();
    }
  }

  var suppressClick = false;

  function toggleFlip() {
    if (state.status === "error") { loadAll(); return; }
    if (state.status !== "ready") return;
    setFlipped(!state.flipped);
  }

  cardEl.addEventListener("click", function () {
    if (suppressClick) { suppressClick = false; return; }
    toggleFlip();
  });

  cardEl.addEventListener("keydown", function (e) {
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggleFlip(); }
  });

  flipBtn.addEventListener("click", toggleFlip);
  document.getElementById("next").addEventListener("click", next);
  document.getElementById("prev").addEventListener("click", prev);
  document.getElementById("shuffle").addEventListener("click", shuffle);

  chipsEl.addEventListener("click", function (e) {
    var t = e.target;
    while (t && t !== chipsEl) {
      var blk = t.getAttribute ? t.getAttribute("data-block") : null;
      if (blk) { applyFilter(blk); return; }
      t = t.parentNode;
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
    else if (e.key === "s" || e.key === "S" || e.key === "ы" || e.key === "Ы") { shuffle(); }
  });

  var touchX = null, touchY = null;
  cardEl.addEventListener("touchstart", function (e) {
    touchX = e.changedTouches[0].clientX;
    touchY = e.changedTouches[0].clientY;
  }, { passive: true });

  cardEl.addEventListener("touchend", function (e) {
    if (touchX === null) return;
    var dx = e.changedTouches[0].clientX - touchX;
    var dy = e.changedTouches[0].clientY - touchY;
    touchX = null; touchY = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 400);
      if (dx < 0) next(); else prev();
    }
  }, { passive: true });

  function getJSON(url, tries) {
    return new Promise(function (resolve, reject) {
      var done = false;
      function finish(ok, val) {
        if (done) return;
        done = true;
        if (ok) resolve(val); else reject(val);
      }
      function attempt(left) {
        var ctrl = null;
        var timer = null;
        var opts = { cache: "no-store" };
        if (typeof AbortController !== "undefined") {
          ctrl = new AbortController();
          opts.signal = ctrl.signal;
          timer = setTimeout(function () {
            try { ctrl.abort(); } catch (e) {}
          }, 8000);
        }
        fetch(url, opts).then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        }).then(function (data) {
          if (timer) clearTimeout(timer);
          finish(true, data);
        }).catch(function (err) {
          if (timer) clearTimeout(timer);
          if (done) return;
          if (left > 1) {
            setTimeout(function () { attempt(left - 1); }, 300);
          } else {
            finish(false, err);
          }
        });
      }
      attempt(tries);
    });
  }

  function finishLoad(parts) {
    var all = [];
    parts.forEach(function (part) {
      part.forEach(function (c) { all.push(c); });
    });
    all.sort(function (a, b) { return a.n - b.n; });
    if (all.length !== 115) {
      state.status = "error";
      render();
      return;
    }
    state.cards = all;
    state.status = "ready";
    state.order = baseOrder();
    state.pos = 0;
    render();
  }

  function loadAll() {
    state.status = "loading";
    render();
    var parts = new Array(CHUNKS.length);
    var nextIdx = 0;
    var active = 0;
    var failed = false;
    function pump() {
      if (failed) return;
      while (active < 4 && nextIdx < CHUNKS.length) {
        (function (idx) {
          active += 1;
          getJSON(CHUNKS[idx], 14).then(function (data) {
            parts[idx] = data;
            active -= 1;
            if (nextIdx >= CHUNKS.length && active === 0) {
              finishLoad(parts);
            } else {
              pump();
            }
          }, function () {
            failed = true;
            state.status = "error";
            render();
          });
        })(nextIdx++);
      }
    }
    pump();
  }

  render();
  loadAll();
})();
