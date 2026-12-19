// One address box with suggestions, a ZIP and a unit. Used by the request form (index.html) and the quote page (quote.html).
// acAddress(where to put it, unique number, label, address we already have) gives back the address input, with
//   .box (the whole group), .whole() (the full address as text) and .bad() (null, or [box to fix, what to say]).
(function () {
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  window.acAddress = function (host, i, label, have) {
    have = have || "";
    var d = el("div"), l = el("label", "", label), x = el("input"), hold = el("div", "finder");
    x.id = l.htmlFor = "addr" + i; x.maxLength = 200; x.placeholder = "Number, street and city";
    var u = el("input"), ul = el("label", "", "Unit (optional)"), z = el("input"), zl = el("label", "", "ZIP code"), pair = el("div"), zd = el("div"), ud = el("div"); u.id = ul.htmlFor = "unit" + i; u.maxLength = 30; u.autocomplete = "off";
    z.id = zl.htmlFor = "zip" + i; z.maxLength = 10; z.inputMode = "numeric"; z.autocomplete = "postal-code"; z.placeholder = "5 digits"; pair.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:16px";
    zd.append(zl, z); ud.append(ul, u); pair.append(zd, ud);
    hold.appendChild(x); d.appendChild(l); d.appendChild(hold); d.appendChild(pair); host.appendChild(d); x.box = d; x.unit = u; x.zip = z;
    if (fullAddress(have)) { x.value = have; splitZip(x); }
    finder(x, hold, have); x.addEventListener("change", function () { splitZip(x); });
    x.whole = function () { splitZip(x); return whole(x); };
    x.setLabel = function (t) { l.textContent = t; };
    x.bad = function () {
      splitZip(x);
      if (!/\d.*[a-z]{2}|[a-z]{2}.*\d/i.test(x.value)) return [x, "Please add the full job address: number, street and city."];
      if (!/^9\d{4}(-\d{4})?$/.test(z.value.trim())) return [z, "Please add the 5-digit ZIP code for the job."];
      return null;
    };
    return x;
  };

  // A street with a number, then a California ZIP.
  function fullAddress(v) { var z = /^(.*[a-z].*\D)(9\d{4})(-\d{4})?\b/i.exec(v.trim()); return !!z && /\d/.test(z[1]); }
  // A ZIP typed or pasted at the end of the address moves to its own box.
  function splitZip(x) { var m = /^(.*[a-z].*?)[\s,]+(9\d{4}(?:-\d{4})?)(?:,?\s*(?:USA|United States))?$/i.exec(x.value.trim()); if (m && fullAddress(x.value)) { x.value = m[1]; x.zip.value = m[2]; } }
  function whole(x) { var a = withUnit(x); return a + (/\bCA$/i.test(a) ? " " : ", CA ") + x.zip.value.trim(); }
  function withUnit(x) {
    var a = x.value.trim().replace(/\s+/g, " ").replace(/,$/, ""), u = x.unit.value.trim(); if (!u) return a;
    if (/^#?\w{1,6}$/.test(u) && /\d|^.$/.test(u)) u = "Unit " + u.replace("#", "");
    var c = a.indexOf(","); return c < 0 ? a + ", " + u : a.slice(0, c) + " " + u + a.slice(c);
  }
  // Suggests real addresses while they type (free OpenStreetMap lookup). Only the address text is sent. They can always type their own.
  function finder(x, hold, near) {
    var list = el("div", "found"), say = el("p", "muted small"), items = [], at = -1, timer, stop, seen = {}, id = x.id + "-list";
    var WORDS = { st: "street", ave: "avenue", av: "avenue", bl: "boulevard", blv: "boulevard", blvd: "boulevard", dr: "drive", rd: "road", ln: "lane", ct: "court", cir: "circle", pl: "place", pk: "parkway", pkw: "parkway", pkwy: "parkway", hw: "highway", hwy: "highway", ter: "terrace", trl: "trail", n: "north", s: "south", e: "east", w: "west" };
    list.id = id; list.hidden = true; list.setAttribute("role", "listbox"); list.setAttribute("aria-label", "Address suggestions"); say.setAttribute("role", "status"); say.hidden = true;
    x.setAttribute("role", "combobox"); x.setAttribute("aria-autocomplete", "list"); x.setAttribute("aria-expanded", "false"); x.setAttribute("aria-controls", id); x.setAttribute("autocomplete", matchMedia("(pointer: coarse)").matches ? "street-address" : "off");
    hold.appendChild(list); hold.parentNode.insertBefore(say, hold.nextSibling);
    function words(t) { return t.toLowerCase().replace(/['.]/g, "").split(/[^a-z0-9]+/).filter(Boolean).map(function (w) { return WORDS[w] || w; }); }
    function tell(t) { say.textContent = t; say.hidden = !t; }
    function close() { list.hidden = true; at = -1; x.setAttribute("aria-expanded", "false"); x.removeAttribute("aria-activedescendant"); }
    function mark(i) { at = i; [].forEach.call(list.querySelectorAll("[role=option]"), function (o, j) { o.setAttribute("aria-selected", j === i); }); x.setAttribute("aria-activedescendant", id + i); }
    function pick(i) {
      var a = items[i]; close(); clearTimeout(timer); if (stop) stop.abort();
      x.value = a.line + ", " + a.city + ", CA"; x.zip.value = a.zip;
      if (a.zip) { tell(""); x.unit.focus(); } else { tell("Now add the ZIP code."); x.zip.focus(); }
    }
    function draw() {
      list.textContent = ""; at = -1;
      items.forEach(function (a, i) {
        var o = el("div"); o.id = id + i; o.setAttribute("role", "option"); o.setAttribute("aria-selected", "false"); o.appendChild(el("b", "", a.line)); o.appendChild(el("span", "muted small", a.city + ", CA" + (a.zip ? " " + a.zip : ". Add your ZIP code next.")));
        o.addEventListener("mousedown", function (e) { e.preventDefault(); }); o.addEventListener("click", function () { pick(i); }); list.appendChild(o);
      });
      list.appendChild(el("p", "muted small", "Not listed? Keep typing your address. Suggestions \u00a9 OpenStreetMap."));
      list.hidden = !items.length; x.setAttribute("aria-expanded", String(!!items.length));
    }
    function ask(t, layers) {
      var u = "https://photon.komoot.io/api/?limit=15&lang=en&lat=33.68&lon=-117.83&bbox=-119.6,32.5,-115.9,34.9&q=" + encodeURIComponent(t) + layers.map(function (l) { return "&layer=" + l; }).join("");
      if (seen[u]) return Promise.resolve(seen[u]);
      return fetch(u, { signal: stop.signal }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { return seen[u] = d.features.map(function (f) { return f.properties; }); });
    }
    // Keeps only results that fit every word they typed. A house needs the same number; a street gets their number, without a guessed ZIP.
    function fit(found, num, want) {
      var out = [], had = {};
      found.forEach(function (p) {
        var house = !!p.housenumber, road = house ? p.street : p.name, city = p.city || p.town || p.village; if (!road || !city || p.countrycode !== "US" || p.state && p.state !== "California") return;
        if (house && p.housenumber.toLowerCase() !== num) return;
        var have = words(road + " " + city + " ca california " + (p.postcode || "")); if (!want.every(function (w) { return have.some(function (h) { return h.indexOf(w) === 0; }); })) return;
        if (!want.some(function (w) { return !/^(north|south|east|west)$/.test(w) && words(road).some(function (h) { return h.indexOf(w) === 0; }); })) return;
        var line = num.toUpperCase() + " " + road, k = (line + city).toLowerCase(); if (had[k]) { return; } had[k] = 1;
        out.push({ line: line, city: city, zip: house && /^\d{5}/.test(p.postcode || "") ? p.postcode.slice(0, 5) : "" });
      });
      return out.sort(function (a, b) { function r(i) { return (near && near.toLowerCase().indexOf(i.city.toLowerCase()) >= 0 ? 0 : 2) + (i.zip ? 0 : 1); } return r(a) - r(b); }).slice(0, 5);
    }
    function look() {
      var t = x.value.trim(), m = /^(\d+[a-z]?)\s+(.{3,})$/i.exec(t); if (stop) stop.abort();
      if (!m || fullAddress(t)) { items = []; close(); return; }
      stop = new AbortController(); var mine = stop, num = m[1].toLowerCase(), want = words(m[2]);
      ask(t, ["house", "street"]).then(function (a) {
        var got = fit(a, num, want); if (got.length) return got;
        return ask(m[2], ["street"]).then(function (b) { return fit(b, num, want); });
      }).then(function (got) { if (mine !== stop || document.activeElement !== x) return; items = got; draw(); }, function () { if (mine === stop) { items = []; close(); } });
    }
    x.addEventListener("input", function () { tell(""); clearTimeout(timer); timer = setTimeout(look, 350); });
    x.addEventListener("blur", function () { close(); });
    document.addEventListener("pointerdown", function (e) { if (!hold.contains(e.target)) close(); });
    x.addEventListener("keydown", function (e) {
      if (list.hidden) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); mark((at + (e.key === "ArrowDown" ? 1 : at < 0 ? 0 : -1) + items.length) % items.length); }
      else if (e.key === "Enter" && at >= 0) { e.preventDefault(); pick(at); }
      else if (e.key === "Escape") { e.preventDefault(); close(); }
    });
  }
})();
