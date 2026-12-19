// Sends an alert through our Google script and finishes as soon as it is saved. Used by index.html and quote.html.
// The phone alert (ntfy) goes separately afterwards, because ntfy can hang for a minute and the customer must not wait for it.
// box is the locked text the script keeps. If the script is slow to answer, we look for it in the kept list, so a saved answer never shows as failed.
(function () {
  function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  window.acSend = function (url, msg, box) {
    function post(a, more) { return fetch(url, Object.assign({ method: "POST", body: JSON.stringify(Object.assign({ a: a, s: 1 }, msg)) }, more)); }
    function kept() { return fetch(url + "?inbox=1").then(function (r) { return r.text(); }).then(function (t) { return t.indexOf(box) >= 0; }).catch(function () { return false; }); }
    return new Promise(function (ok, no) {
      var over = false, failed = false;
      function end(good) { if (over) return; over = true; if (good) ok(); else no(new Error("not sent")); }
      post("alert").then(function (r) { return r.json(); }).then(function (a) { if (a.ok) end(true); else failed = true; }).catch(function () { failed = true; }).then(function () { if (failed && !box) end(false); });
      if (box) (async function () {
        for (var i = 0; i < 12 && !over; i++) {
          for (var w = 0; w < 10 && !over && !failed; w++) await pause(500);
          if (over) return; if (await kept()) return end(true);
          if (failed) { if (i > 1) break; await pause(1500); }
        }
        end(false);
      })();
    }).then(function () { var big = !!msg.f; post("buzz", big ? {} : { keepalive: true }).catch(function () {}); });
  };
})();
