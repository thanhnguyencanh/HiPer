// HiPer project page: headline numbers, results explorer, ablation chart, YouTube facade. No dependencies.
(function () {
  "use strict";
  var D = window.HIPER;
  if (!D) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var el = function (tag, attrs, html) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (html !== undefined) e.innerHTML = html;
    return e;
  };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var OURS = "HiPer";
  var fmt = function (v) { return v ? v.m.toFixed(3) + " ± " + v.s.toFixed(3) : "–"; };

  // ---- tooltip ----
  var tip = el("div", { class: "tip", role: "tooltip", hidden: "" });
  document.body.appendChild(tip);
  var hideTip = function () { tip.hidden = true; };
  window.addEventListener("scroll", hideTip, { passive: true });
  function hover(node, html) {
    var show = function () {
      tip.innerHTML = html; tip.hidden = false;
      var r = node.getBoundingClientRect();
      tip.style.left = Math.min(window.innerWidth - tip.offsetWidth - 12, Math.max(12, r.left)) + "px";
      tip.style.top = (r.bottom + 8 + tip.offsetHeight > window.innerHeight ? r.top - tip.offsetHeight - 8 : r.bottom + 8) + "px";
    };
    node.addEventListener("mouseenter", show); node.addEventListener("focus", show);
    node.addEventListener("mouseleave", hideTip); node.addEventListener("blur", hideTip);
  }

  // ---- bars: mean value, our method emphasized, std in the tooltip ----
  function bars(box, items, key, nameKey, better) {
    box.innerHTML = "";
    items = items.filter(function (x) { return x[key]; }).sort(function (a, b) { return better === "low" ? a[key].m - b[key].m : b[key].m - a[key].m; });
    var max = Math.max.apply(null, items.map(function (x) { return x[key].m; }));
    items.forEach(function (x, i) {
      var name = x[nameKey], ours = name === OURS || name === "HiPer (full)";
      var row = el("div", { class: "bar-row" + (ours ? " ours" : ""), tabindex: "0" },
        '<span class="bar-name">' + esc(name) + '</span><span class="bar-track"><span class="bar" style="width:' + Math.max(0.6, 100 * x[key].m / max).toFixed(1) + '%"></span></span><span class="bar-val">' + x[key].m.toFixed(3) + "</span>");
      hover(row, "<strong>" + esc(name) + "</strong>: " + fmt(x[key]) + (i === 0 ? " · best" : ""));
      box.appendChild(row);
    });
  }

  // ---- headline (computed versus the best baseline) ----
  var rel = function (ds, k, low) {
    var rows = D.datasets[ds].rows, ours = rows.filter(function (r) { return r.method === OURS; })[0];
    var base = rows.filter(function (r) { return r.method !== OURS && r[k]; }).sort(function (a, b) { return low ? a[k].m - b[k].m : b[k].m - a[k].m; })[0];
    return { ours: ours[k].m, base: base, pct: 100 * (ours[k].m - base[k].m) / base[k].m };
  };
  var a = rel("THOR-Lifelong", "nll", true), b = rel("3RScan", "nll", true), c = rel("THOR-Lifelong", "auc", false);
  [[Math.round(-a.pct) + "%", "lower NLL than the best baseline on 120 held-out THOR-Lifelong sequences"],
   [Math.round(-b.pct) + "%", "lower NLL than the best baseline on 47 real 3RScan environments"],
   [c.ours.toFixed(2), "AUC on THOR-Lifelong (best baseline " + c.base.auc.m.toFixed(2) + ")"],
   ["0", "class labels needed: priors come from retrieval"]].forEach(function (h) {
    $("#headline").appendChild(el("div", {}, "<dt>" + esc(h[0]) + "</dt><dd>" + esc(h[1]) + "</dd>"));
  });

  // ---- results explorer ----
  var METRICS = [["nll", "NLL", "low"], ["brier", "Brier", "low"], ["ece", "ECE", "low"], ["auc", "AUC", "high"], ["cal_nll", "Calibrated NLL", "low"]];
  var ds = "THOR-Lifelong", metric = "nll";
  Object.keys(D.datasets).forEach(function (k) {
    var t = el("button", { type: "button", class: "tab", role: "tab", "data-d": k }, esc(k));
    t.addEventListener("click", function () { ds = k; draw(); });
    $("#ds-tabs").appendChild(t);
  });
  METRICS.forEach(function (m) {
    var t = el("button", { type: "button", class: "chip", "aria-pressed": "false", "data-m": m[0] }, esc(m[1]));
    t.addEventListener("click", function () { metric = m[0]; draw(); });
    $("#metric-tabs").appendChild(t);
  });
  function draw() {
    var rows = D.datasets[ds].rows;
    var avail = METRICS.filter(function (m) { return rows[0][m[0]]; });
    if (!avail.some(function (m) { return m[0] === metric; })) metric = "nll";
    var m = METRICS.filter(function (x) { return x[0] === metric; })[0];
    $("#ds-tabs").querySelectorAll(".tab").forEach(function (t) { t.setAttribute("aria-selected", String(t.dataset.d === ds)); });
    $("#metric-tabs").querySelectorAll(".chip").forEach(function (t) {
      t.setAttribute("aria-pressed", String(t.dataset.m === metric));
      t.disabled = !rows[0][t.dataset.m];
    });
    $("#ds-info").textContent = ds + ": " + D.datasets[ds].info;
    $("#res-title").textContent = m[1] + " on " + ds;
    $("#res-sub").textContent = (m[2] === "low" ? "lower" : "higher") + " is better · bars show the mean";
    bars($("#res-chart .bars"), rows, metric, "method", m[2]);
    var ours = rows.filter(function (r) { return r.method === OURS; })[0];
    var best = rows.filter(function (r) { return r.method !== OURS && r[metric]; }).sort(function (x, y) { return m[2] === "low" ? x[metric].m - y[metric].m : y[metric].m - x[metric].m; })[0];
    var pct = 100 * (ours[metric].m - best[metric].m) / best[metric].m, good = m[2] === "low" ? pct < 0 : pct > 0;
    $("#res-verdict").innerHTML = (good ? "HiPer is best: " : "A baseline is better here: ") + "<strong>" + esc(best.method) + "</strong> " + best[metric].m.toFixed(3) +
      " vs HiPer " + ours[metric].m.toFixed(3) + " (" + (pct > 0 ? "+" : "") + pct.toFixed(1) + "%).";
    $("#res-verdict").className = "verdict " + (good ? "is-good" : "is-other");
    var cols = [["nll", "NLL ↓"], ["brier", "Brier ↓"], ["ece", "ECE ↓"], ["auc", "AUC ↑"], ["cal_nll", "Cal. NLL ↓"], ["cal_ece", "Cal. ECE ↓"], ["premature", "Premature ↓"], ["stale", "Stale ↓"]]
      .filter(function (cc) { return rows.some(function (r) { return r[cc[0]]; }); });
    var bestOf = {};
    cols.forEach(function (cc) {
      var hi = cc[1].indexOf("↑") !== -1, vals = rows.filter(function (r) { return r[cc[0]]; }).map(function (r) { return r[cc[0]].m; });
      bestOf[cc[0]] = hi ? Math.max.apply(null, vals) : Math.min.apply(null, vals);
    });
    $("#res-table").innerHTML = "<caption>Mean ± std. Best value per column in bold. Premature/stale: map-maintenance errors when pruning.</caption><thead><tr><th>Method</th>" +
      cols.map(function (cc) { return "<th>" + cc[1] + "</th>"; }).join("") + "</tr></thead><tbody>" + rows.map(function (r) {
        return '<tr class="' + (r.method === OURS ? "ours" : "") + '"><td>' + esc(r.method) + "</td>" + cols.map(function (cc) {
          var v = r[cc[0]]; if (!v) return '<td class="numc">–</td>';
          var s = fmt(v); return '<td class="numc">' + (v.m === bestOf[cc[0]] ? "<strong>" + s + "</strong>" : s) + "</td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody>";
  }
  draw();

  // ---- ablation ----
  var ablDs = "thor";
  [["thor", "THOR held-out"], ["rscan", "3RScan test"]].forEach(function (o) {
    var t = el("button", { type: "button", class: "chip", "aria-pressed": "false", "data-k": o[0] }, esc(o[1]));
    t.addEventListener("click", function () { ablDs = o[0]; drawAbl(); });
    $("#abl-tabs").appendChild(t);
  });
  function drawAbl() {
    $("#abl-tabs").querySelectorAll(".chip").forEach(function (t) { t.setAttribute("aria-pressed", String(t.dataset.k === ablDs)); });
    $("#abl-title").textContent = "Ablation · " + (ablDs === "thor" ? "THOR held-out" : "3RScan test");
    var full = D.ablation.filter(function (r) { return r.variant === "HiPer (full)"; })[0][ablDs + "_nll"].m;
    var rows = D.ablation.filter(function (r) { return r.variant !== "HiPer (full)"; }).map(function (r) {
      return { variant: r.variant, delta: { m: Math.max(0, r[ablDs + "_nll"].m - full), s: r[ablDs + "_nll"].s }, raw: r[ablDs + "_nll"].m };
    });
    bars($("#abl-chart .bars"), rows, "delta", "variant", "high");
    $("#abl-chart .bars").querySelectorAll(".bar-row").forEach(function (row, i) {
      var r = rows.slice().sort(function (a, b) { return b.delta.m - a.delta.m; })[i];
      row.querySelector(".bar-val").textContent = "+" + r.delta.m.toFixed(3);
      hover(row, "<strong>" + esc(r.variant) + "</strong><br>NLL " + r.raw.toFixed(3) + " vs full HiPer " + full.toFixed(3) + " (+" + r.delta.m.toFixed(3) + ")");
    });
  }
  drawAbl();

  // ---- YouTube facade ----
  var yt = $("#yt");
  yt.querySelector("button").addEventListener("click", function () {
    yt.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + yt.dataset.id + '?autoplay=1&rel=0" title="HiPer video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
  });

  // ---- section highlight + copy ----
  var links = document.querySelectorAll(".toc a");
  if ("IntersectionObserver" in window) {
    var so = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) links.forEach(function (l) { l.classList.toggle("on", l.getAttribute("href") === "#" + e.target.id); }); });
    }, { rootMargin: "-40% 0px -55% 0px" });
    document.querySelectorAll("main section[id]").forEach(function (s) { so.observe(s); });
  }
  var copy = $("#copy-bib");
  copy.addEventListener("click", function () {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText($("#bibtex").textContent).then(function () { copy.textContent = "Copied"; setTimeout(function () { copy.textContent = "Copy"; }, 1600); }, function () {});
  });
})();
