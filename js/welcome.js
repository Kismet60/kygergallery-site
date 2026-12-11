/**
 * Gallery guest book. Shown once, on the first page a visitor opens.
 * The pages themselves stay in the HTML. This script only adds the overlay.
 * A signature is emailed to Alma through FormSubmit. See js/site-config.js.
 * Once that request has gone out, the book thanks the visitor and closes.
 * It does not wait for FormSubmit's reply. Tab keeps focus inside it.
 */
(function () {
  var STORAGE_KEY = "kygergallery-guest-book";
  var SENT_KEY = "kygergallery-guest-book-sent";
  /* Long enough for an offline browser to reject the send, and far shorter
     than FormSubmit's reply. A request still pending after this has gone out. */
  var HANDOFF_MS = 1500;
  var DEFAULT_ENDPOINT = "https://formsubmit.co/ajax/alma@kygergallery.com";
  var posted = {};

  function alreadySigned() {
    try {
      return localStorage.getItem(STORAGE_KEY) === "signed";
    } catch (error) {
      return false;
    }
  }

  function rememberSignature() {
    try {
      localStorage.setItem(STORAGE_KEY, "signed");
    } catch (error) {
      /* If storage is blocked, the guest can still enter this time. */
    }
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

  if (alreadySigned()) return;

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var background = [];
  var sending = false;

  var dialog = document.createElement("div");
  dialog.className = "guest-book";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-labelledby", "guest-book-title");
  dialog.setAttribute("aria-describedby", "guest-book-message");
  dialog.tabIndex = -1;
  dialog.innerHTML =
    '<div class="guest-book-sheet">' +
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
            '<button class="btn btn-ink" type="submit">Sign &amp; Enter</button>' +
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

  nameInput.addEventListener("input", function () {
    nameInput.setCustomValidity("");
  });
  placeInput.addEventListener("input", function () {
    placeInput.setCustomValidity("");
  });

  function showError(message) {
    sending = false;
    submitButton.disabled = false;
    submitButton.textContent = "Sign & Enter";
    error.hidden = false;
    error.textContent = message;
  }

  function closeBook() {
    dialog.classList.add("is-leaving");
    window.setTimeout(function () {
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

  function showThanks(signedName) {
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
    window.setTimeout(closeBook, reduceMotion ? 1400 : 1700);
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
    dialog.focus();
  });
})();
