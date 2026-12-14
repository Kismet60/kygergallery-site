/**
 * Gallery guest book. Shown once, on the first page a visitor opens.
 * The pages themselves stay in the HTML. This script only adds the overlay.
 * A signature is emailed to Alma through FormSubmit. See js/site-config.js.
 * Once that request has gone out, the book thanks the visitor and closes.
 * It does not wait for FormSubmit's reply. Tab keeps focus inside it.
 *
 * The Guest Book is an invitation, not a gate. Signing, skipping, closing,
 * or visiting with ?owner=1 or #owner remembers the visit on this device
 * so the book does not return. A footer link can open it again.
 */
(function () {
  var STORAGE_KEY = "kygergallery-guest-book";
  var SENT_KEY = "kygergallery-guest-book-sent";
  /* Long enough for an offline browser to reject the send, and far shorter
     than FormSubmit's reply. A request still pending after this has gone out. */
  var HANDOFF_MS = 1500;
  var DEFAULT_ENDPOINT = "https://formsubmit.co/ajax/alma@kygergallery.com";
  var posted = {};
  var memoryFlag = "";
  var activeClose = null;

  function remembered(value) {
    return value === "signed" || value === "skipped";
  }

  function readCookie(name) {
    try {
      var parts = (document.cookie || "").split("; ");
      var prefix = name + "=";
      for (var i = 0; i < parts.length; i += 1) {
        if (parts[i].indexOf(prefix) === 0) return decodeURIComponent(parts[i].slice(prefix.length));
      }
    } catch (error) {
      /* Cookie storage is one of several fallbacks. */
    }
    return "";
  }

  function writeCookie(name, value) {
    try {
      document.cookie = name + "=" + encodeURIComponent(value) + "; path=/; max-age=31536000; SameSite=Lax";
    } catch (error) {
      /* localStorage, sessionStorage, or the tab name may still hold it. */
    }
  }

  function readWindowMark() {
    var match = /(?:^|;)kygergallery-guest-book=(signed|skipped)(?:;|$)/.exec(window.name || "");
    return match ? match[1] : "";
  }

  function writeWindowMark(value) {
    try {
      var name = window.name || "";
      var mark = "kygergallery-guest-book=" + value;
      if (/kygergallery-guest-book=(?:signed|skipped)/.test(name)) {
        window.name = name.replace(/kygergallery-guest-book=(?:signed|skipped)/, mark);
      } else {
        window.name = name ? name + ";" + mark : mark;
      }
    } catch (error) {
      /* The other stores still record the visit. */
    }
  }

  function readStore(read) {
    try {
      var value = read() || "";
      if (remembered(value)) return value;
    } catch (error) {
      /* This store is blocked. Try the next one. */
    }
    return "";
  }

  function readFlag() {
    return readStore(function () { return localStorage.getItem(STORAGE_KEY); })
      || readStore(function () { return sessionStorage.getItem(STORAGE_KEY); })
      || readStore(function () { return readCookie(STORAGE_KEY); })
      || readStore(readWindowMark)
      || (remembered(memoryFlag) ? memoryFlag : "");
  }

  function writeFlag(value) {
    memoryFlag = value;
    try { localStorage.setItem(STORAGE_KEY, value); } catch (error) { /* Fall through. */ }
    try { sessionStorage.setItem(STORAGE_KEY, value); } catch (error) { /* Fall through. */ }
    writeCookie(STORAGE_KEY, value);
    writeWindowMark(value);
  }

  function rememberSignature() {
    writeFlag("signed");
  }

  function rememberSkip() {
    if (readFlag() === "signed") return;
    writeFlag("skipped");
  }

  function ownerVisit() {
    var search = window.location.search || "";
    if (/(?:^|[?&])owner=1(?:&|$)/.test(search)) return true;
    var hash = (window.location.hash || "").replace(/^#/, "");
    return hash === "owner";
  }

  function signatureKey(name, place) {
    return String(name).replace(/\s+/g, " ").trim().toLowerCase() + "\n" +
      String(place).replace(/\s+/g, " ").trim().toLowerCase();
  }

  function wasPosted(key) {
    if (posted[key]) return true;
    try {
      var raw = sessionStorage.getItem(SENT_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) && list.indexOf(key) !== -1;
    } catch (error) {
      return false;
    }
  }

  function markPosted(key) {
    posted[key] = true;
    try {
      var raw = sessionStorage.getItem(SENT_KEY);
      var list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) list = [];
      if (list.indexOf(key) === -1) list.push(key);
      sessionStorage.setItem(SENT_KEY, JSON.stringify(list));
    } catch (error) {
      /* The in-memory flag still blocks a second send on this page. */
    }
  }

  function endpoint() {
    var configured = window.KYGER && window.KYGER.welcomeEndpoint;
    if (configured && String(configured).indexOf("http") === 0) return String(configured).trim();
    return DEFAULT_ENDPOINT;
  }

  function ensureReopenLink() {
    if (document.querySelector(".guest-book-reopen")) return;
    var footer = document.querySelector(".site-footer");
    var holder = document.createElement("p");
    holder.className = "footer-fine footer-guest-book";
    holder.innerHTML = '<button type="button" class="guest-book-reopen">Sign my Guest Book</button>';
    if (footer) {
      var legal = footer.querySelector(".footer-legal");
      var fine = footer.querySelector(".footer-fine");
      var anchor = legal || fine;
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(holder, anchor.nextSibling);
      else footer.appendChild(holder);
    } else {
      document.body.appendChild(holder);
    }
    holder.querySelector("button").addEventListener("click", function () {
      openBook();
    });
  }

  function openBook() {
    var existing = document.querySelector(".guest-book");
    if (existing && !existing.classList.contains("is-leaving")) return;
    activeClose = null;
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
      document.body.classList.remove("guest-book-open");
    }

    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var background = [];
    var sending = false;
    var closed = false;

    var dialog = document.createElement("div");
    dialog.className = "guest-book";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "guest-book-title");
    dialog.setAttribute("aria-describedby", "guest-book-message");
    dialog.tabIndex = -1;
    dialog.innerHTML =
      '<div class="guest-book-sheet">' +
        '<button type="button" class="guest-book-close" aria-label="Close Guest Book">&times;</button>' +
        '<div class="guest-book-spread">' +
          '<div class="guest-book-leaf guest-book-leaf--intro">' +
            '<p class="eyebrow">Welcome to KygerGallery</p>' +
            '<h2 class="guest-book-title" id="guest-book-title">Please Sign Into My Guest Book</h2>' +
            '<p class="guest-book-message" id="guest-book-message">I would love to know who comes to my website.</p>' +
          "</div>" +
          '<div class="guest-book-leaf guest-book-leaf--sign">' +
            '<form class="guest-book-form" method="post" novalidate>' +
              '<p class="guest-book-hp">' +
                '<label for="guest-book-company">Website</label>' +
                '<input id="guest-book-company" name="_honey" type="text" tabindex="-1" autocomplete="off">' +
              "</p>" +
              '<input type="hidden" name="_subject" value="KygerGallery Guest Book Signature">' +
              '<input type="hidden" name="_template" value="table">' +
              '<input type="hidden" name="_captcha" value="false">' +
              '<div class="guest-book-field guest-book-field--name">' +
                '<label for="guest-book-name">Name</label>' +
                '<input id="guest-book-name" name="Name" type="text" autocomplete="name" autocapitalize="words" spellcheck="false" enterkeyhint="next" maxlength="80" required>' +
              "</div>" +
              '<div class="guest-book-field">' +
                '<label for="guest-book-place">City &amp; State</label>' +
                '<input id="guest-book-place" name="City &amp; State" type="text" placeholder="City, State" autocapitalize="words" spellcheck="false" enterkeyhint="done" maxlength="80" required>' +
              "</div>" +
              '<p class="guest-book-error" id="guest-book-error" role="alert" hidden></p>' +
              '<button class="btn btn-ink" type="submit">Sign Guest Book</button>' +
              '<button class="guest-book-skip" type="button">Skip for now – continue</button>' +
            "</form>" +
            '<div class="guest-book-thanks" id="guest-book-thanks" hidden tabindex="-1">' +
              '<p class="guest-book-signature" id="guest-book-signature"></p>' +
              '<p class="guest-book-thanks-line" id="guest-book-thanks-line">Thank you.</p>' +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    document.body.appendChild(dialog);
    document.body.classList.add("guest-book-open");

    Array.prototype.forEach.call(document.body.children, function (child) {
      if (child === dialog) return;
      background.push(child);
      try {
        child.inert = true;
      } catch (error) {
        /* Older browsers still get the focus trap below. */
      }
    });

    var form = dialog.querySelector(".guest-book-form");
    var nameInput = dialog.querySelector("#guest-book-name");
    var placeInput = dialog.querySelector("#guest-book-place");
    var honey = dialog.querySelector("#guest-book-company");
    var error = dialog.querySelector("#guest-book-error");
    var thanks = dialog.querySelector("#guest-book-thanks");
    var signature = dialog.querySelector("#guest-book-signature");
    var submitButton = form.querySelector("[type='submit']");
    var closeButton = dialog.querySelector(".guest-book-close");
    var skipButton = dialog.querySelector(".guest-book-skip");

    function focusable() {
      return Array.prototype.filter.call(
        dialog.querySelectorAll("input, button"),
        function (el) {
          if (el.type === "hidden") return false;
          if (el.tabIndex < 0) return false;
          if (el.disabled) return false;
          if (el.closest("[hidden]")) return false;
          return true;
        }
      );
    }

    function closeBook() {
      if (closed) return;
      closed = true;
      document.removeEventListener("keydown", onEscape);
      var token = {};
      activeClose = token;
      dialog.classList.add("is-leaving");
      window.setTimeout(function () {
        if (activeClose !== token) return;
        background.forEach(function (child) {
          try {
            child.inert = false;
          } catch (error) {
            /* Ignore browsers without inert. */
          }
        });
        document.body.classList.remove("guest-book-open");
        if (dialog.parentNode) dialog.parentNode.removeChild(dialog);
        var main = document.getElementById("main");
        if (main) {
          if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
          main.focus();
        }
      }, reduceMotion ? 0 : 500);
    }

    var showingOffer = false;
    function showOffer() {
      if (closed || showingOffer) return;
      showingOffer = true;
      dialog.innerHTML = '<div class="guest-book-sheet" style="background:#10243d;color:#fff;text-align:center;padding:clamp(24px,5vw,48px);width:min(92vw,540px);margin:auto;border:1px solid #d5bb80;border-radius:8px;box-sizing:border-box;box-shadow:0 18px 60px rgba(0,0,0,.35);font-family:system-ui,sans-serif">' +
        '<p style="color:#e6cc91;font-size:12px;letter-spacing:.22em;margin:0 0 12px">WELCOME TO KYGERGALLERY</p>' +
        '<h2 id="kyger-offer-title" style="color:#fff;font-size:clamp(2.5rem,8vw,4rem);line-height:1.05;letter-spacing:-.04em;margin:0 0 12px">20% OFF</h2>' +
        '<p id="kyger-offer-description"><span style="display:block;font-size:1.1rem;color:#fff">Fine art photographic prints</span><span style="display:block;margin:22px 0 6px;color:#e6cc91;font-size:11px;letter-spacing:.18em">YOUR PROMOTIONAL CODE</span><strong style="display:inline-block;border:1px solid #d5bb80;padding:10px 24px;font-size:1.6rem;letter-spacing:.12em;color:#fff">KYGER26</strong><span style="display:block;font-size:12px;margin:12px 0 20px;color:#e5e9ef">Apply before paying with PayPal. Shipping excluded.</span></p>' +
        '<button type="button" class="btn btn-ink" style="background:#e6cc91;color:#10243d;font-weight:700;letter-spacing:.06em;padding:14px 24px;border-radius:4px">Enter KygerGallery</button></div>';
      dialog.setAttribute("aria-labelledby", "kyger-offer-title");
      dialog.setAttribute("aria-describedby", "kyger-offer-description");
      var enter = dialog.querySelector("button");
      enter.addEventListener("click", closeBook);
      enter.focus();
    }
    function skipBook() {
      if (showingOffer) { closeBook(); return; }
      rememberSkip();
      showOffer();
    }

    function onEscape(event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      skipBook();
    }
    document.addEventListener("keydown", onEscape);

    dialog.addEventListener("keydown", function (event) {
      if (event.key !== "Tab") return;
      var items = focusable();
      if (!items.length) {
        event.preventDefault();
        return;
      }
      var first = items[0];
      var last = items[items.length - 1];
      var active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    });

    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) skipBook();
    });
    closeButton.addEventListener("click", skipBook);
    skipButton.addEventListener("click", skipBook);

    nameInput.addEventListener("input", function () {
      nameInput.setCustomValidity("");
    });
    placeInput.addEventListener("input", function () {
      placeInput.setCustomValidity("");
    });

    function showError(message) {
      sending = false;
      submitButton.disabled = false;
      submitButton.textContent = "Sign Guest Book";
      error.hidden = false;
      error.textContent = message;
    }

    function showThanks(signedName) {
      if (closed) return;
      rememberSignature();
      form.hidden = true;
      signature.textContent = signedName;
      thanks.hidden = false;
      dialog.setAttribute("aria-labelledby", "guest-book-thanks-line");
      dialog.setAttribute("aria-describedby", "guest-book-signature");
      window.requestAnimationFrame(function () {
        thanks.classList.add("is-in");
        thanks.focus();
      });
      window.setTimeout(showOffer, reduceMotion ? 1400 : 1700);
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (sending) return;
      error.hidden = true;
      nameInput.value = nameInput.value.trim();
      placeInput.value = placeInput.value.trim();
      nameInput.setCustomValidity(nameInput.value ? "" : "Please enter your name.");
      placeInput.setCustomValidity(placeInput.value ? "" : "Please enter your city and state.");
      if (!form.reportValidity()) return;

      /* A filled honeypot is a bot. Do not email it. */
      if (honey.value) {
        showThanks(nameInput.value);
        return;
      }

      var signedName = nameInput.value;
      var key = signatureKey(signedName, placeInput.value);
      /* This name and place already left for Alma. Thank them again, do not email twice. */
      if (wasPosted(key)) {
        showThanks(signedName);
        return;
      }

      /* The browser knows it is offline. Nothing has been sent, so they can retry. */
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        showError("The guest book could not be sent. Please try again.");
        return;
      }

      sending = true;
      submitButton.disabled = true;
      submitButton.textContent = "Signing…";

      var payload = {};
      new FormData(form).forEach(function (value, field) {
        payload[field] = value;
      });

      var options = {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      };

      var acknowledged = false;
      function acknowledge() {
        if (acknowledged) return;
        acknowledged = true;
        markPosted(key);
        showThanks(signedName);
      }

      /* FormSubmit often answers 50 seconds or more after it has already
         accepted the signature. Aborting that wait showed a false error,
         and the next click emailed the same signature again. Thank the
         visitor once the request has gone out. Show an error only when the
         browser rejects the send before that, and never abort the request. */
      var ackTimer = window.setTimeout(acknowledge, HANDOFF_MS);

      var request;
      try {
        request = fetch(endpoint(), options);
      } catch (error) {
        window.clearTimeout(ackTimer);
        acknowledged = true;
        showError("The guest book could not be sent. Please try again.");
        return;
      }

      request
        .then(function (response) {
          if (acknowledged) return null;
          if (!response.ok) throw new Error("Guest book request failed");
          return response.json().catch(function () {
            return {};
          });
        })
        .then(function (data) {
          if (acknowledged || data === null) return;
          if (data && (data.success === false || data.success === "false")) {
            throw new Error("Guest book was rejected");
          }
          window.clearTimeout(ackTimer);
          acknowledge();
        })
        .catch(function () {
          if (acknowledged) return;
          window.clearTimeout(ackTimer);
          acknowledged = true;
          showError("The guest book could not be sent. Please try again.");
        });
    });

    window.requestAnimationFrame(function () {
      if (!closed) dialog.focus();
    });
  }

  if (ownerVisit()) rememberSkip();
  ensureReopenLink();
  if (!readFlag()) openBook();
})();
