(function () {
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  if (window.KygerPhotos) {
    var hero = document.getElementById("hero");
    if (hero && !hero.classList.contains("hero--banner") && !hero.querySelector(".hero-media")) {
      window.KygerPhotos.loadHero().then(function (photo) {
        if (!photo) return;
        var line = window.KygerPhotos.label(photo);
        var img = document.createElement("img");
        img.className = "hero-media";
        img.src = photo.src;
        img.alt = line || "Photograph by Alma Kyger Adams";
        hero.insertBefore(img, hero.firstChild);
        hero.classList.remove("hero--waiting");
        var cap = document.getElementById("hero-caption");
        if (cap && line && !cap.textContent.trim()) {
          cap.hidden = false;
          cap.textContent = line;
        }
      });
    }

    var cards = document.querySelectorAll(".feature-card[data-folders], .feature-card[data-file]");
    if (cards.length && window.KygerPhotos.findPhoto) {
      Array.prototype.forEach.call(cards, function (card) {
          var folders = (card.getAttribute("data-folders") || "").split(",");
          var wanted = (card.getAttribute("data-file") || "").trim();
          var photo = null;
          folders.some(function (id) {
            var folder = id.trim();
            if (!folder) return false;
            if (wanted) {
              photo = window.KygerPhotos.findPhoto(folder, wanted);
              return Boolean(photo);
            }
            var list = window.KygerPhotos.allPhotos().filter(function (item) {
              return item.gallery === folder;
            });
            if (!list.length) return false;
            photo = list[0];
            return true;
          });
          if (!photo) return;
          var line = window.KygerPhotos.label(photo);
          var img = document.createElement("img");
          img.src = photo.thumb || photo.src;
          img.alt = line || "Photograph by Alma Kyger Adams";
          img.addEventListener("error", function () {
            if (photo.src && img.getAttribute("src") !== photo.src) img.src = photo.src;
          });
          card.insertBefore(img, card.firstChild);
          var override = (card.getAttribute("data-caption") || "").trim();
          var captionText = override || line;
          if (!captionText) return;
          var copy = card.querySelector("div");
          var caption = document.createElement("p");
          caption.className = "feature-caption";
          caption.textContent = captionText;
          copy.appendChild(caption);
        });
    }

    var about = document.getElementById("about-photo");
    if (about && !about.querySelector("img")) {
      window.KygerPhotos.loadAbout().then(function (photo) {
        if (!photo) return;
        var line = window.KygerPhotos.label(photo);
        var img = document.createElement("img");
        img.src = photo.src;
        img.alt = line || "Photograph by Alma Kyger Adams";
        about.appendChild(img);
        if (line) {
          var caption = document.createElement("figcaption");
          caption.textContent = line;
          if (photo.notes) {
            var notes = document.createElement("span");
            notes.className = "photo-notes";
            notes.textContent = photo.notes;
            caption.appendChild(notes);
          }
          about.appendChild(caption);
        }
        about.hidden = false;
      });
    }

    var arttour = document.getElementById("arttour-works");
    if (arttour) {
      window.KygerPhotos.loadGalleries().then(function (categories) {
        var works = [];
        categories.forEach(function (category) {
          category.photos.forEach(function (photo) {
            if (photo.featured) works.push(photo);
          });
        });
        if (!works.length) return;
        function esc(value) {
          return String(value).replace(/[&<>"']/g, function (char) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
          });
        }
        arttour.innerHTML = "<h3>As featured in ArtTour International</h3><ul>" + works.map(function (photo) {
          var line = window.KygerPhotos.label(photo);
          return '<li><a href="' + esc(photo.href || "gallery.html") + '">' +
            '<img src="' + esc(photo.thumb || photo.src) + '" alt="' + esc(line || "Photograph by Alma Kyger Adams") + '">' +
            (line ? "<p>" + esc(line) + "</p>" : "") +
            "</a></li>";
        }).join("") + "</ul>";
        arttour.hidden = false;
      });
    }
  }

  if (window.KYGER) {
    var publicEmail = (window.KYGER.contactEmail || "").trim();
    var publicPhone = (window.KYGER.contactPhone || "").trim();
    var phoneLink = null;
    if (publicPhone && publicPhone.toUpperCase() !== "YOUR_PHONE") {
      var digits = publicPhone.replace(/\D/g, "");
      if (digits.length === 11 && digits.charAt(0) === "1") digits = digits.slice(1);
      if (digits.length === 10) {
        phoneLink = {
          text: "(" + digits.slice(0, 3) + ") " + digits.slice(3, 6) + "-" + digits.slice(6),
          href: "tel:+1" + digits,
        };
      } else if (digits) {
        phoneLink = { text: publicPhone, href: "tel:+" + digits };
      }
    }
    if (publicEmail && publicEmail.indexOf("YOUR_EMAIL") === -1) {
      Array.prototype.forEach.call(document.querySelectorAll("[data-print-mail], #contact-mail"), function (link) {
        link.textContent = publicEmail;
        link.href = "mailto:" + publicEmail;
      });
    }
    Array.prototype.forEach.call(document.querySelectorAll("[data-print-phone]"), function (line) {
      var link = line.querySelector("a");
      if (!phoneLink || !link) {
        line.hidden = true;
        return;
      }
      link.textContent = phoneLink.text;
      link.href = phoneLink.href;
      line.hidden = false;
    });
    var meUrl = window.KYGER.paypal && window.KYGER.paypal.meUrl ? String(window.KYGER.paypal.meUrl).trim() : "";
    if (meUrl.indexOf("https://") !== 0 && meUrl.indexOf("http://") !== 0) meUrl = "";
    if (meUrl) {
      var meLabel = meUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
      Array.prototype.forEach.call(document.querySelectorAll(".footer-contact"), function (block) {
        if (block.querySelector(".footer-paypal")) return;
        var paypalLink = document.createElement("a");
        paypalLink.className = "footer-paypal";
        paypalLink.href = meUrl;
        paypalLink.target = "_blank";
        paypalLink.rel = "noopener noreferrer";
        paypalLink.textContent = meLabel;
        block.appendChild(paypalLink);
      });
    }
  }

  var form = document.getElementById("contact-form");
  if (!form || !window.KYGER) return;

  var config = window.KYGER;
  var email = (config.contactEmail || "").trim();
  var success = document.getElementById("form-success");
  var error = document.getElementById("form-error");

  var params = new URLSearchParams(window.location.search);
  var interest = params.get("interest");
  var interestField = form.querySelector("[name='interest']");
  if (interest && interestField) {
    Array.prototype.forEach.call(interestField.options, function (option) {
      if (option.value === interest) interestField.value = interest;
    });
  }

  function mailtoUrl() {
    var data = new FormData(form);
    var lines = [
      "Name: " + (data.get("name") || ""),
      "Email: " + (data.get("email") || ""),
      "Phone: " + (data.get("phone") || ""),
      "Interest: " + (data.get("interest") || ""),
      "",
      String(data.get("message") || ""),
    ];
    return "mailto:" + email +
      "?subject=" + encodeURIComponent("KygerGallery inquiry") +
      "&body=" + encodeURIComponent(lines.join("\n"));
  }

  var CONTACT_SUBJECT = "New message from KygerGallery website";
  var DEFAULT_CONTACT_ENDPOINT = "https://formsubmit.co/ajax/alma@kygergallery.com";
  /* Long enough for an offline browser to reject the send, and far shorter
     than FormSubmit's reply (often 50 seconds or more). A request still
     pending after this has gone out. Same approach as the Guest Book. */
  var HANDOFF_MS = 1500;
  var sending = false;

  function contactEndpoint() {
    var configured = config.contactEndpoint;
    if (configured && String(configured).indexOf("http") === 0) return String(configured).trim();
    return DEFAULT_CONTACT_ENDPOINT;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (sending) return;
    if (!form.reportValidity()) {
      return;
    }
    if (error) error.hidden = true;
    var submit = form.querySelector("[type='submit']");

    function showSent() {
      form.hidden = true;
      if (success) success.hidden = false;
    }

    /* A filled honeypot is a bot. Do not email it. */
    var honey = form.querySelector("[name='_honey']");
    if (honey && honey.value) {
      showSent();
      return;
    }

    /* The browser knows it is offline. Nothing has been sent, so they can retry. */
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      if (error) {
        error.hidden = false;
        error.textContent = "The form could not be sent. You can email " + email + " instead.";
      }
      window.location.href = mailtoUrl();
      return;
    }

    sending = true;
    if (submit) submit.disabled = true;

    var payload = {};
    new FormData(form).forEach(function (value, field) {
      payload[field] = value;
    });
    payload._subject = CONTACT_SUBJECT;
    payload._replyto = String(payload.email || "");
    payload._template = "table";
    payload._captcha = "false";
    if (!("_honey" in payload)) payload._honey = "";

    var acknowledged = false;
    var ackTimer = null;
    function acknowledge() {
      if (acknowledged) return;
      acknowledged = true;
      showSent();
    }
    function fail() {
      if (acknowledged) return;
      acknowledged = true;
      if (ackTimer) window.clearTimeout(ackTimer);
      sending = false;
      if (submit) submit.disabled = false;
      if (error) {
        error.hidden = false;
        error.textContent = "The form could not be sent. You can email " + email + " instead.";
      }
      window.location.href = mailtoUrl();
    }

    /* FormSubmit often answers long after it has already accepted the message.
       Thank the visitor once the request has gone out. Show the error only
       when the send is rejected before that, and never abort the request. */
    ackTimer = window.setTimeout(acknowledge, HANDOFF_MS);

    var request;
    try {
      request = fetch(contactEndpoint(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      fail();
      return;
    }

    request
      .then(function (response) {
        if (acknowledged) return null;
        if (!response.ok) throw new Error("Form request failed");
        return response.json().catch(function () {
          return {};
        });
      })
      .then(function (data) {
        if (acknowledged || data === null) return;
        if (data && (data.success === false || data.success === "false")) {
          throw new Error("Form was rejected");
        }
        window.clearTimeout(ackTimer);
        acknowledge();
      })
      .catch(fail);
  });
})();
