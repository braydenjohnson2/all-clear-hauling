// The quote form and small page behavior. Used by index.html, homeowners.html and contractors.html.
(function () {
  // Quote requests are pushed to this ntfy topic; subscribe to it in the ntfy app.
  var NTFY = "https://ntfy.sh/allclear-quotes-j95a5zpqk6z4s9y7";
  // ntfy.sh no longer takes alerts straight from web pages, so they go through our Google script (quote-app/email-sender.gs).
  var RELAY = "https://script.google.com/macros/s/AKfycbye_6o1vxm0RYUxOwBYcz0hZuDXzGhcnNkmQfQ6Wurjo51bMV-P4stpvd_TfEqq6d1S/exec";
  function relay(o) { return acSend(RELAY, o, o.k || ""); }
  function base64(blob) { return new Promise(function (ok, no) { var f = new FileReader(); f.onload = function () { ok(String(f.result).split(",")[1]); }; f.onerror = no; f.readAsDataURL(blob); }); }
  var form = document.getElementById("quoteForm");
  var err = document.getElementById("err");
  var btn = document.getElementById("sendBtn");
  var sent = document.getElementById("sent");
  var photoInput = document.getElementById("photos");
  var thumbs = document.getElementById("thumbs");
  var MAX_PHOTOS = 5;
  var photos = [];

  photoInput.addEventListener("change", function () {
    var added = Array.prototype.slice.call(photoInput.files || []);
    photos = photos.concat(added).slice(0, MAX_PHOTOS);
    photoInput.value = "";
    thumbs.innerHTML = "";
    photos.forEach(function (f) {
      var img = document.createElement("img");
      img.alt = "Selected photo";
      img.src = URL.createObjectURL(f);
      thumbs.appendChild(img);
    });
    err.textContent = added.length && photos.length === MAX_PHOTOS ? "Up to " + MAX_PHOTOS + " photos." : "";
  });

  // Each page has its own form, marked Homeowner or Contractor.
  function who() { return form.getAttribute("data-who"); }
  function kind() { return who() === "Contractor" ? "Jobsite haul-off or cleanup" : "Home haul-off"; }

  // Shrink a photo to a JPEG no wider/taller than 1600px so it uploads fast.
  function shrink(file) {
    return new Promise(function (resolve) {
      var img = new Image();
      var src = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1600, w = img.naturalWidth, h = img.naturalHeight;
        var scale = Math.min(1, max / Math.max(w, h));
        var c = document.createElement("canvas");
        c.width = Math.round(w * scale); c.height = Math.round(h * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(src);
        c.toBlob(function (b) { resolve(b || file); }, "image/jpeg", 0.8);
      };
      img.onerror = function () { URL.revokeObjectURL(src); resolve(file); };
      img.src = src;
    });
  }

  function sendPhoto(file, i, total) {
    return shrink(file).then(function (blob) {
      return base64(blob).then(function (f) { return relay({ t: "Photo " + (i + 1) + " of " + total + ": " + val("name"), b: val("name") + " · " + val("phone"), p: "low", f: f, n: "photo-" + (i + 1) + ".jpg" }); }).catch(function () {
      var q = "?filename=" + encodeURIComponent("photo-" + (i + 1) + ".jpg") +
        "&title=" + encodeURIComponent("Photo " + (i + 1) + " of " + total + ": " + val("name")) +
        "&message=" + encodeURIComponent(val("name") + " · " + val("phone")) +
        "&priority=low";
      return fetch(NTFY + q, { method: "PUT", body: blob }).then(function (r) {
        if (!r.ok) throw new Error("photo HTTP " + r.status);
      });
      });
    });
  }

  function val(id) { return (document.getElementById(id).value || "").trim(); }

  // Opens our quote app with this request filled in, so nobody types it twice. The details sit after the #, which is never sent to a server.
  var reqId = Array.from(crypto.getRandomValues(new Uint8Array(9)), function (c) { return ("0" + c.toString(16)).slice(-2); }).join("");
  function quoteCode() {
    var o = { i: reqId, k: who(), n: val("name"), p: val("phone"), e: "", s: kind(), x: val("details").slice(0, 500) };
    if (photos.length) o.h = photos.length;
    return b64u(new TextEncoder().encode(JSON.stringify(o)));
  }
  function quoteLink() { return "https://allclearoc.com/quote-maker.html#req=" + quoteCode(); }
  function b64u(a) { var s = ""; a.forEach(function (c) { s += String.fromCharCode(c); }); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  // A locked copy for the "New requests" list in our quote app. This is the public half of the key: it can only lock.
  var LOCK = "BNFE2nWNZ2K5-3U1RBNO4VlqHA07rxj9m2RKfQCDVelhCJzZKnS_ori9lzou4pK-7NOhMq_tEKMBauCabD56Tbc";
  async function locked(text) {
    var ec = { name: "ECDH", namedCurve: "P-256" }, pub = Uint8Array.from(atob(LOCK.replace(/-/g, "+").replace(/_/g, "/")), function (c) { return c.charCodeAt(0); });
    var me = await crypto.subtle.generateKey(ec, false, ["deriveBits"]), mine = new Uint8Array(await crypto.subtle.exportKey("raw", me.publicKey));
    var bits = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", pub, ec, false, []) }, me.privateKey, 256);
    var key = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: mine, info: new TextEncoder().encode("all-clear-answer") }, await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
    var iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(text))), out = new Uint8Array(77 + ct.length);
    out.set(mine); out.set(iv, 65); out.set(ct, 77); return b64u(out);
  }

  function buildMessage() { // the first lines are what shows on the lock screen
    return [
      val("name") + ". Text back at " + val("phone"),
      "",
      "Details: " + val("details"),
      "",
      "Photos: " + (photos.length ? photos.length + ", in the next alerts" : "none"),
      "",
      "Make their quote (already filled in):",
      quoteLink()
    ].join("\n");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (val("company")) { form.hidden = true; sent.hidden = false; return; } // bot trap
    function $(id) { return document.getElementById(id); }
    var wrong = !val("details") ? [$("details"), "Please tell us what needs to go."]
      : !val("name") ? [$("name"), "Please add your name."]
      : !/^1?\d{10}$/.test(val("phone").replace(/\D/g, "")) ? [$("phone"), "Please add your 10-digit phone number."] : null;
    if (wrong) { err.textContent = wrong[1]; wrong[0].focus(); return; }
    err.textContent = "";
    btn.disabled = true;
    btn.textContent = "Sending...";
    var title = "New request from a " + who().toLowerCase() + ": " + val("name") + (photos.length ? " (" + photos.length + (photos.length === 1 ? " photo)" : " photos)") : "");
    var url = NTFY + "?title=" + encodeURIComponent(title) + "&priority=high";
    locked("Req: " + quoteCode()).catch(function () { return ""; })
      .then(function (k) { return relay({ t: title, b: buildMessage(), k: k }); })
      .catch(function () { return fetch(url, { method: "POST", body: buildMessage() }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); }); })
      .then(function () {
        // Photos go one by one after the request; a failed photo doesn't undo the request.
        var chain = Promise.resolve();
        photos.forEach(function (f, i) {
          chain = chain.then(function () {
            btn.textContent = "Sending photo " + (i + 1) + " of " + photos.length + "...";
            return sendPhoto(f, i, photos.length).catch(function () {});
          });
        });
        return chain;
      })
      .then(function () {
        form.hidden = true;
        sent.hidden = false;
        sent.scrollIntoView({ behavior: "smooth", block: "center" });
      })
      .catch(function () {
        btn.disabled = false;
        btn.textContent = "Text me my price";
        err.innerHTML = 'Sorry, that didn’t go through. Please try again, or text us at <a href="sms:+19494331457">(949) 433-1457</a>.';
      });
  });
})();

  // The phone button bar hides while the quote form is on screen, so it never covers the form.
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { document.getElementById("bar").hidden = e[0].isIntersecting; }).observe(document.getElementById("quote"));
  (function () { var taps = []; document.getElementById("mark").addEventListener("click", function () { var now = Date.now(); taps = taps.filter(function (t) { return now - t < 3000; }).concat(now); if (taps.length >= 5) { taps = []; location.href = "quote-maker.html"; } }); })();

// Homeowner page: tap items to see a starting total, then carry them into the quote form.
(function () {
  var rows = document.querySelectorAll("li[data-item]"), box = document.getElementById("tally");
  if (!rows.length || !box) return;
  var TRUCK_BED = 199, count = {}, last = "";
  function el(id) { return document.getElementById(id); }
  function draw() {
    var sum = 0, small = 0, names = [];
    Array.prototype.forEach.call(rows, function (r) {
      var n = r.getAttribute("data-item"), c = count[n] || 0, p = Number(r.getAttribute("data-price"));
      sum += c * p;
      if (n !== "Hot tub") small += c * p; else if (c) small = -1e6;
      if (c) names.push(n + (c > 1 ? " x" + c : ""));
      r.querySelector(".num").textContent = c || "";
      r.querySelector(".less").hidden = r.querySelector(".num").hidden = !c;
    });
    box.hidden = !sum; el("plainGo").hidden = !!sum;
    el("tallySum").textContent = "From $" + sum.toLocaleString("en-US");
    el("tallyWhat").textContent = "for " + names.join(", ");
    el("tallyTip").hidden = small <= TRUCK_BED;
    return names.length ? "Items: " + names.join(", ") + " (website total from $" + sum + ")" : "";
  }
  Array.prototype.forEach.call(rows, function (r) {
    var n = r.getAttribute("data-item"), s = document.createElement("span");
    s.className = "pick-n";
    s.innerHTML = '<button type="button" class="less" aria-label="Remove one: ' + n + '">\u2212</button><span class="num"></span><button type="button" class="more" aria-label="Add: ' + n + '">+</button>';
    r.appendChild(s);
    s.querySelector(".more").addEventListener("click", function () { count[n] = Math.min((count[n] || 0) + 1, 20); draw(); });
    s.querySelector(".less").addEventListener("click", function () { count[n] = Math.max((count[n] || 0) - 1, 0); draw(); if (!count[n]) s.querySelector(".more").focus(); });
  });
  // Keeps anything the customer already typed and only swaps our own line.
  el("tallyGo").addEventListener("click", function () {
    var d = el("details"), line = draw();
    d.value = last && d.value.indexOf(last) > -1 ? d.value.replace(last, line) : (line + "\n" + (d.value || "City: "));
    last = line;
  });
  draw();
})();
