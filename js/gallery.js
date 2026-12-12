(function () {
  var root = document.getElementById("gallery-root");
  var nav = document.getElementById("category-nav");
  var coming = document.getElementById("coming-soon");
  if (!root || !window.KygerPhotos) return;

  var PAGE_SIZE = 24;
  var pageId = document.body.getAttribute("data-page") || "";

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function hiddenInput(name, value) {
    return '<input type="hidden" name="' + escapeHtml(name) + '" value="' + escapeHtml(value) + '">';
  }

  /* Friends & family discount. Only a SHA-256 hash of the normalized code is stored here. */
  var DISCOUNT_HASH = "fef68250693b582c963cb055c8f656c40fdb4a67b9a649dc7d0145ecf866db7c";
  function sha256Hex(text) {
    if (!window.crypto || !window.crypto.subtle || !window.TextEncoder) return Promise.resolve("");
    return window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    }, function () { return ""; });
  }
  var DISCOUNT_RATE = 0.25;
  var discountApplied = false;
  var discountValue = "";
  var discountMessage = "";
  var discountMessageKind = "";

  function normalizeCode(value) {
    return String(value || "").replace(/\s+/g, "").toUpperCase();
  }

  function formatMoney(amount) {
    return String(amount).replace(/\.00$/, "");
  }

  function discountedAmount(amount) {
    var cents = Math.round(Number(amount) * 100);
    var off = Math.round(cents * DISCOUNT_RATE);
    return ((cents - off) / 100).toFixed(2);
  }

  function discountHtml() {
    var html = '<div class="discount">';
    html += '<div class="discount-row">';
    html += '<label class="discount-label" for="discount-code">Discount code</label>';
    html += '<input class="discount-input" id="discount-code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + escapeHtml(discountValue) + '">';
    html += '<button type="button" class="discount-apply" data-discount-apply>Apply</button>';
    html += "</div>";
    html += '<p class="discount-status' + (discountMessageKind ? " is-" + discountMessageKind : "") + '" data-discount-status role="status" aria-live="polite"' + (discountMessage ? "" : " hidden") + ">" + escapeHtml(discountMessage) + "</p>";
    html += "</div>";
    return html;
  }

  function paypalForm(photo) {
    var cfg = (window.KYGER && window.KYGER.paypal) || {};
    var offered = [];
    var catalog = cfg.sizes || [];
    var allowed = photo.sizes || [];
    catalog.forEach(function (size) {
      if (allowed.indexOf(size.requires || size.id) !== -1) offered.push(size);
    });
    if (!offered.length || !cfg.business) return "";
    var siteUrl = ((window.KYGER && window.KYGER.siteUrl) || "").replace(/\/$/, "");
    var returnUrl = siteUrl + "/thank-you.html";
    var cancelUrl = siteUrl + "/" + (photo.href || "gallery.html");
    var html = '<form class="buy-form" action="https://www.paypal.com/cgi-bin/webscr" method="post" target="_top">';
    html += hiddenInput("cmd", "_xclick");
    html += hiddenInput("business", cfg.business);
    html += hiddenInput("currency_code", cfg.currency || "USD");
    html += hiddenInput("item_name", window.KygerPhotos.itemName(photo));
    html += hiddenInput("item_number", window.KygerPhotos.itemNumber(photo));
    html += hiddenInput("on0", "Size");
    var deliveryNote = String((cfg.deliveryNote || "Please allow 10 to 14 business days to receive your print. A tracking number will be emailed to you once it ships, so you can follow your print on its way to you.")).trim();
    var payeeNote = cfg.payeeNote == null ? "Payments go to Alma Adams through PayPal." : String(cfg.payeeNote).trim();
    var meUrl = String(cfg.meUrl || "").trim();
    if (meUrl.indexOf("https://") !== 0 && meUrl.indexOf("http://") !== 0) meUrl = "";
    var meLabel = meUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
    /* Text option, not a hidden field: PayPal allows 200 characters in a text option and would split a hidden value on the comma. */
    html += hiddenInput("on1", "Note");
    html += '<input class="buy-delivery-field" type="text" name="os1" maxlength="200" readonly tabindex="-1" aria-hidden="true" autocomplete="off" value="' + escapeHtml(deliveryNote) + '">';
    html += '<div class="buy-delivery"><p>' + escapeHtml(deliveryNote) + "</p>";
    if (payeeNote) html += '<p class="buy-payee">' + escapeHtml(payeeNote) + "</p>";
    if (meUrl) {
      html += '<p class="buy-paypal-me">Prefer to pay directly? Use <a href="' + escapeHtml(meUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(meLabel) + "</a></p>";
    }
    html += "</div>";
    html += '<label class="buy-size">Size <select name="os0">';
    offered.forEach(function (size) {
      var amount = discountApplied ? discountedAmount(size.amount) : String(size.amount);
      html += '<option value="' + escapeHtml(size.id) + '">' + escapeHtml(size.label) + " — $" + escapeHtml(formatMoney(amount)) + "</option>";
    });
    html += "</select></label>";
    offered.forEach(function (size, index) {
      html += hiddenInput("option_select" + index, size.id);
      html += '<input type="hidden" name="option_amount' + index + '" value="' + escapeHtml(discountApplied ? discountedAmount(size.amount) : size.amount) + '" data-base-amount="' + escapeHtml(size.amount) + '">';
    });
    html += hiddenInput("shipping", cfg.shipping || "8.45");
    html += hiddenInput("no_shipping", "2");
    html += hiddenInput("return", returnUrl);
    html += hiddenInput("cancel_return", cancelUrl);
    html += '<button type="submit" class="buy-button">Buy a print</button>';
    html += "</form>";
    html += discountHtml();
    return html;
  }

  function captionHtml(photo) {
    var line = window.KygerPhotos.label(photo);
    var num = window.KygerPhotos.numberLabel(photo);
    var html = "";
    if (line) {
      html += '<p class="photo-caption">' + escapeHtml(line);
      if (photo.notes) html += '<span class="photo-notes">' + escapeHtml(photo.notes) + "</span>";
      html += "</p>";
    }
    if (num) html += '<p class="photo-number">' + escapeHtml(num) + "</p>";
    return html;
  }

  function cardHtml(photo, index) {
    var line = window.KygerPhotos.label(photo);
    var html = "<li>";
    html += '<button type="button" class="photo-open" data-index="' + index + '">';
    html += '<img src="' + escapeHtml(photo.thumb || photo.src) + '" data-full="' + escapeHtml(photo.src) + '" alt="' + escapeHtml(line || "Photograph by Alma Kyger Adams") + '" loading="lazy" width="600" height="400">';
    html += "</button>";
    html += captionHtml(photo);
    html += "</li>";
    return html;
  }

  window.KygerPhotos.loadGalleries(pageId || undefined).then(function (categories) {
    var photos = [];
    categories.forEach(function (category) {
      category.photos.forEach(function (photo) { photos.push(photo); });
    });

    if (!photos.length) {
      if (nav) nav.hidden = true;
      if (coming) coming.hidden = false;
      return;
    }

    if (coming) coming.hidden = true;
    if (nav) nav.hidden = true;

    var shown = 0;
    var grid = document.createElement("ul");
    grid.className = "photo-grid";
    var loadWrap = document.createElement("p");
    loadWrap.className = "load-more-wrap";
    var loadBtn = document.createElement("button");
    loadBtn.type = "button";
    loadBtn.className = "load-more";
    loadBtn.textContent = "Load more";
    loadWrap.appendChild(loadBtn);

    function renderMore() {
      var next = Math.min(photos.length, shown + PAGE_SIZE);
      var html = "";
      for (var i = shown; i < next; i += 1) html += cardHtml(photos[i], i);
      grid.insertAdjacentHTML("beforeend", html);
      shown = next;
      Array.prototype.forEach.call(grid.querySelectorAll("img[data-full]"), function (img) {
        if (img.getAttribute("data-fallback")) return;
        img.setAttribute("data-fallback", "1");
        img.addEventListener("error", function () {
          var full = img.getAttribute("data-full");
          if (full && img.getAttribute("src") !== full) img.src = full;
        });
      });
      loadWrap.hidden = shown >= photos.length;
    }

    root.innerHTML = "";
    root.appendChild(grid);
    root.appendChild(loadWrap);
    renderMore();
    loadBtn.addEventListener("click", renderMore);

    var dialog = document.getElementById("lightbox");
    var lightboxImage = document.getElementById("lightbox-image");
    var caption = document.getElementById("lightbox-caption");
    var notes = document.getElementById("lightbox-notes");
    var numberEl = document.getElementById("lightbox-number");
    var buyEl = document.getElementById("lightbox-buy");
    var count = document.getElementById("lightbox-count");
    var closeButton = dialog.querySelector(".lightbox-close");
    var lastFocus = null;
    var current = 0;

    function show(next) {
      current = (next + photos.length) % photos.length;
      var photo = photos[current];
      var line = window.KygerPhotos.label(photo);
      var num = window.KygerPhotos.numberLabel(photo);
      lightboxImage.hidden = false;
      lightboxImage.src = photo.src;
      lightboxImage.alt = line || "Photograph by Alma Kyger Adams";
      caption.hidden = !line;
      caption.textContent = line;
      notes.hidden = !line || !photo.notes;
      notes.textContent = line && photo.notes ? photo.notes : "";
      if (numberEl) {
        numberEl.hidden = !num;
        numberEl.textContent = num;
      }
      if (buyEl) buyEl.innerHTML = paypalForm(photo);
      count.textContent = (current + 1) + " / " + photos.length;
    }

    function open(start) {
      lastFocus = document.activeElement;
      show(start);
      dialog.hidden = false;
      document.body.classList.add("lightbox-open");
      closeButton.focus();
    }

    function close() {
      dialog.hidden = true;
      document.body.classList.remove("lightbox-open");
      lightboxImage.removeAttribute("src");
      if (buyEl) buyEl.innerHTML = "";
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    if (buyEl) {
      var applyDiscount = function () {
        return checkDiscount();
      };
      var checkDiscount = async function () {
        var input = buyEl.querySelector(".discount-input");
        if (!input) return;
        discountValue = input.value;
        var code = normalizeCode(input.value);
        if (!code) {
          discountApplied = false;
          discountMessage = "Please enter a discount code.";
          discountMessageKind = "invalid";
        } else if ((await sha256Hex(code)) === DISCOUNT_HASH) {
          discountApplied = true;
          discountMessage = "Friends & Family 25% off applied";
          discountMessageKind = "applied";
        } else {
          discountApplied = false;
          discountMessage = "Sorry, that code isn’t valid.";
          discountMessageKind = "invalid";
        }
        Array.prototype.forEach.call(buyEl.querySelectorAll('input[name^="option_amount"]'), function (hidden, index) {
          var base = hidden.getAttribute("data-base-amount");
          var price = discountApplied ? discountedAmount(base) : Number(base).toFixed(2);
          hidden.value = price;
          var option = buyEl.querySelectorAll('select[name="os0"] option')[index];
          if (option) {
            var label = option.textContent.split(" — $")[0];
            option.textContent = label + " — $" + formatMoney(price);
          }
        });
        var status = buyEl.querySelector("[data-discount-status]");
        if (status) {
          status.hidden = !discountMessage;
          status.textContent = discountMessage;
          status.className = "discount-status" + (discountMessageKind ? " is-" + discountMessageKind : "");
        }
      };
      buyEl.addEventListener("click", function (event) {
        if (event.target.closest("[data-discount-apply]")) applyDiscount();
      });
      buyEl.addEventListener("keydown", function (event) {
        if (event.key === "Enter" && event.target.classList.contains("discount-input")) {
          event.preventDefault();
          applyDiscount();
        }
      });
    }

    root.addEventListener("click", function (event) {
      var button = event.target.closest(".photo-open");
      if (!button) return;
      open(Number(button.getAttribute("data-index")));
    });

    dialog.querySelector(".lightbox-next").addEventListener("click", function () { show(current + 1); });
    dialog.querySelector(".lightbox-prev").addEventListener("click", function () { show(current - 1); });
    closeButton.addEventListener("click", close);
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) close();
    });

    document.addEventListener("keydown", function (event) {
      if (dialog.hidden) return;
      if (event.key === "Escape") close();
      var typing = event.target && /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName);
      if (event.key === "ArrowRight" && !typing) show(current + 1);
      if (event.key === "ArrowLeft" && !typing) show(current - 1);
      if (event.key === "Tab") {
        var focusable = dialog.querySelectorAll("button, a[href], select, input");
        if (!focusable.length) return;
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  });
})();
