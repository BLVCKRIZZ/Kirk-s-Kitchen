(function () {
  "use strict";

  var STORAGE_KEY = "kirks-kitchen-cart";
  var cart = {};
  var all = {};
  var menu = [];
  var selectedAddOns = {};
  var productEntryPending = true;
  var feedbackItemId = null;
  var previousCartCount = null;
  var currentBusiness = window.KitchenData.defaults.settings.business_info;
  var siteInitialized = false;
  var pendingLiveData = null;

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
    });
  }

  function safeUrl(value) {
    var url = String(value || "");
    if (!url) return "";
    try {
      var parsed = new URL(url, window.location.href);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? url : "";
    } catch (error) {
      return "";
    }
  }

  function price(amount) {
    return "R" + Number(amount).toFixed(2).replace(/\.00$/, "");
  }

  function itemAddOnId(item) {
    return String(item.add_on_name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function buildProducts(items) {
    menu = items.slice().sort(function (a, b) {
      return Number(a.display_order) - Number(b.display_order) || a.name.localeCompare(b.name);
    });
    all = {};
    menu.forEach(function (item) {
      all[item.id] = item;
      var addOnId = itemAddOnId(item);
      if (addOnId && Number(item.add_on_price) > 0) {
        var variantId = item.id + "-" + addOnId;
        all[variantId] = {
          id: variantId,
          name: item.name + " with " + item.add_on_name.toLowerCase(),
          price: Number(item.price) + Number(item.add_on_price),
          available: item.available
        };
      }
    });
  }

  function loadCart() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) throw new Error("Saved cart has an invalid format.");
      Object.keys(saved).forEach(function (id) {
        if (all[id] && all[id].available && Number.isInteger(saved[id]) && saved[id] > 0) cart[id] = saved[id];
      });
    } catch (error) {
      console.error("Unable to read the saved cart.", error);
      cart = {};
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch (error) {
      console.error("Unable to save the cart.", error);
      var notice = document.getElementById("site-error");
      if (notice) {
        notice.hidden = false;
        notice.textContent = "Your cart could not be saved in this browser. It may not be available after you leave this page.";
      }
    }
  }

  function controls(id, available) {
    var quantity = cart[id] || 0;
    var item = all[id];
    if (!available) return '<span class="sold-out">Sold out</span>';
    if (!quantity) return '<button class="btn add' + (id === feedbackItemId ? " add-feedback" : "") + '" type="button" aria-label="Add ' + escapeHtml(item.name) + '" data-id="' + escapeHtml(id) + '" data-d="1">Add</button>';
    return '<div class="qty"><button type="button" aria-label="Remove one ' + escapeHtml(item.name) + '" data-id="' + escapeHtml(id) + '" data-d="-1">−</button><output' +
      (id === feedbackItemId ? ' class="quantity-pop"' : "") + '>' +
      quantity + '</output><button type="button" aria-label="Add one ' + escapeHtml(item.name) + '" data-id="' + escapeHtml(id) + '" data-d="1">+</button></div>';
  }

  function renderProducts() {
    var list = document.getElementById("menulist");
    if (!list) return;
    if (!menu.length) {
      list.innerHTML = "<p>The menu is being updated. Please check back soon.</p>";
      return;
    }
    var categories = [];
    menu.forEach(function (item) {
      if (categories.indexOf(item.category) === -1) categories.push(item.category);
    });
    var html = "";
    categories.forEach(function (categoryName) {
      html += '<div class="cat">' + escapeHtml(categoryName) + "</div>";
      menu.filter(function (item) { return item.category === categoryName; }).forEach(function (item) {
        var available = Boolean(item.available);
        var itemClass = "item";
        var actions;
        var addOnId = itemAddOnId(item);
        var hasAddOn = addOnId && Number(item.add_on_price) > 0;
        if (hasAddOn) {
          var variantId = item.id + "-" + addOnId;
          var selected = Boolean(cart[variantId]);
          var selectedVariantId = selected ? variantId : item.id;
          itemClass += " item-with-options";
          actions = '<div class="act burger-actions"><span class="price">' + price(Number(item.price)) +
            '</span><label class="addon-option' + (selected ? " selected" : "") + '"><input type="checkbox" data-addon-for="' + escapeHtml(item.id) + '" data-addon-id="' + escapeHtml(addOnId) + '"' +
            (selected ? " checked" : "") + (!available ? " disabled" : "") +
            '><span>Add ' + escapeHtml(item.add_on_name.toLowerCase()) + ' (+' + price(Number(item.add_on_price)) + ')</span></label><div data-variant-controls data-controls="' +
            escapeHtml(selectedVariantId) + '">' + controls(selectedVariantId, available) + "</div></div>";
        } else {
          actions = '<div class="act"><span class="price">' + price(Number(item.price)) +
            '</span><div data-controls="' + escapeHtml(item.id) + '">' + controls(item.id, available) + "</div></div>";
        }
        html += '<article class="' + itemClass + (productEntryPending ? " menu-enter" : "") + '">' +
          '<img class="menu-photo" src="' + escapeHtml(safeUrl(item.photo_url || "logo.webp")) + '" alt="' + escapeHtml(item.name) + '" loading="lazy">' +
          '<div class="menu-copy"><h3>' + escapeHtml(item.name) + "</h3><p>" + escapeHtml(item.description) + "</p></div>" +
          actions + "</article>";
      });
    });
    list.innerHTML = html;
    productEntryPending = false;
  }

  function renderCart(updatedId) {
    var lines = document.getElementById("lines");
    if (!lines) return;
    var count = 0;
    var total = 0;
    var html = "";
    Object.keys(cart).forEach(function (id) {
      var item = all[id];
      var quantity = cart[id];
      if (!item) return;
      count += quantity;
      total += quantity * Number(item.price);
      html += '<li' + (id === updatedId ? ' class="cart-line-enter"' : "") + '><span>' + quantity + " × " + escapeHtml(item.name) + '</span><span class="cart-line-price">' + price(quantity * Number(item.price)) +
        '</span><button class="remove-item" type="button" data-remove="' + escapeHtml(id) + '" aria-label="Remove ' + escapeHtml(item.name) + ' from cart">Remove</button></li>';
    });
    lines.innerHTML = html;
    document.getElementById("total").textContent = price(total);
    document.getElementById("empty").hidden = count > 0;
    document.getElementById("filled").hidden = count === 0;
  }

  function render() {
    var count = 0;
    var total = 0;
    Object.keys(cart).forEach(function (id) {
      if (!all[id]) return;
      count += cart[id];
      total += cart[id] * Number(all[id].price);
    });
    document.querySelectorAll("[data-cart-count]").forEach(function (element) {
      element.textContent = count;
      if (previousCartCount !== null && count !== previousCartCount) {
        element.classList.remove("cart-count-pop");
        void element.offsetWidth;
        element.classList.add("cart-count-pop");
      }
    });
    previousCartCount = count;
    var bar = document.getElementById("bar");
    if (bar) {
      var barWasVisible = bar.classList.contains("is-visible");
      bar.style.display = count ? "flex" : "none";
      bar.classList.toggle("is-visible", count > 0);
      if (count > 0 && !barWasVisible) {
        bar.classList.remove("is-visible");
        void bar.offsetWidth;
        bar.classList.add("is-visible");
      }
      document.getElementById("barcount").textContent = "View cart (" + count + ")";
      document.getElementById("bartotal").textContent = price(total);
      document.body.style.paddingBottom = count ? "64px" : "0";
    }
    renderProducts();
    renderCart(feedbackItemId);
    feedbackItemId = null;
  }

  function change(id, amount) {
    if (!all[id] || !all[id].available) return;
    cart[id] = Math.max(0, (cart[id] || 0) + amount);
    if (!cart[id]) delete cart[id];
    feedbackItemId = id;
    saveCart();
    render();
  }

  function setupNavigation() {
    var toggle = document.querySelector(".nav-toggle");
    var nav = document.getElementById("primary-navigation");
    if (!toggle || !nav) return;
    document.documentElement.classList.add("js");
    function setOpen(open) {
      nav.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    }
    toggle.addEventListener("click", function () { setOpen(toggle.getAttribute("aria-expanded") !== "true"); });
    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) setOpen(false);
    });
    document.addEventListener("click", function (event) {
      if (!nav.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 700) setOpen(false);
    });
  }

  function applySharedContent(data) {
    var business = data.settings.business_info;
    currentBusiness = business;
    var whatsappDigits = String(business.whatsapp || "").replace(/\D/g, "");
    if (whatsappDigits.length === 10 && whatsappDigits.charAt(0) === "0") whatsappDigits = "27" + whatsappDigits.slice(1);
    document.querySelectorAll("[data-whatsapp-link]").forEach(function (element) {
      element.href = "https://wa.me/" + whatsappDigits;
    });
    document.querySelectorAll("[data-whatsapp-text]").forEach(function (element) {
      element.textContent = business.whatsapp;
    });
    document.querySelectorAll("[data-phone-link]").forEach(function (element) {
      element.href = "tel:+" + whatsappDigits;
    });
    var instagramUrl = safeUrl(business.instagram_url);
    document.querySelectorAll("[data-instagram-link]").forEach(function (element) {
      element.hidden = !instagramUrl;
      if (instagramUrl) element.href = instagramUrl;
    });
    document.querySelectorAll("[data-delivery-fee]").forEach(function (element) {
      element.textContent = price(Number(business.delivery_fee));
    });
    document.querySelectorAll("[data-preorder-notice]").forEach(function (element) {
      element.textContent = business.pre_order_notice;
    });
    document.querySelectorAll("[data-address]").forEach(function (element) {
      element.textContent = business.address;
      element.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(business.address);
    });
    var hoursText = window.KitchenData.formatHours(data.hours, data.settings);
    document.querySelectorAll("[data-opening-hours]").forEach(function (element) {
      element.textContent = hoursText;
    });
    document.querySelectorAll("[data-hero-image]").forEach(function (element) {
      var image = data.settings.hero_image && data.settings.hero_image.url;
      if (image) element.src = safeUrl(image);
    });
    var aboutText = document.getElementById("about-copy");
    if (aboutText) aboutText.textContent = data.settings.about_text;
  }

  function setupOrderForm() {
    var placeButton = document.getElementById("place");
    if (!placeButton) return;
    placeButton.addEventListener("click", function () {
      var name = document.getElementById("name").value.trim();
      var phone = document.getElementById("phone").value.trim();
      var time = document.getElementById("time").value.trim();
      var notes = document.getElementById("notes").value.trim();
      var error = document.getElementById("err");
      if (!name || !phone || !time) {
        error.textContent = "Please add your name, phone number and pickup time.";
        return;
      }
      error.textContent = "";
      var total = 0;
      var message = "Hi Kirk’s Kitchen, I’d like to pre-order:\n\n";
      Object.keys(cart).forEach(function (id) {
        var item = all[id];
        var quantity = cart[id];
        if (!item || !item.available) return;
        total += quantity * Number(item.price);
        message += quantity + " × " + item.name + " – " + price(quantity * Number(item.price)) + "\n";
      });
      message += "\nTotal: " + price(total) + "\nName: " + name + "\nPhone: " + phone + "\nPickup time: " + time;
      if (notes) message += "\nNotes: " + notes;
      document.getElementById("msg").value = message;
      var digits = String(currentBusiness.whatsapp || "").replace(/\D/g, "");
      if (digits.length === 10 && digits.charAt(0) === "0") digits = "27" + digits.slice(1);
      document.getElementById("wa").href = "https://wa.me/" + digits + "?text=" + encodeURIComponent(message);
      document.getElementById("done").style.display = "block";
      this.hidden = true;
      document.getElementById("done").scrollIntoView({ block: "center" });
    });
  }

  document.addEventListener("click", function (event) {
    var button = event.target.closest("[data-id]");
    if (button) {
      change(button.dataset.id, Number(button.dataset.d));
      return;
    }
    var removeButton = event.target.closest("[data-remove]");
    if (removeButton) {
      var removeId = removeButton.dataset.remove;
      removeButton.disabled = true;
      removeButton.closest("li").classList.add("is-removing");
      window.setTimeout(function () {
        delete cart[removeId];
        saveCart();
        render();
      }, 180);
    }
  });

  document.addEventListener("change", function (event) {
    var checkbox = event.target.closest("[data-addon-for]");
    if (!checkbox) return;
    var itemId = checkbox.dataset.addonFor;
    var variantId = itemId + "-" + checkbox.dataset.addonId;
    var previousVariantId = checkbox.checked ? itemId : variantId;
    var nextVariantId = checkbox.checked ? variantId : itemId;
    if (cart[previousVariantId]) {
      cart[nextVariantId] = (cart[nextVariantId] || 0) + cart[previousVariantId];
      delete cart[previousVariantId];
      saveCart();
    }
    render();
  });

  var copyButton = document.getElementById("copy");
  if (copyButton) {
    copyButton.addEventListener("click", function () {
      var box = document.getElementById("msg");
      box.select();
      var button = this;
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(box.value).then(function () {
          button.textContent = "Copied";
          setTimeout(function () { button.textContent = "Copy order"; }, 1800);
        }).catch(function (error) { console.error("Unable to copy the order.", error); });
      } else {
        document.execCommand("copy");
        this.textContent = "Copied";
        setTimeout(function () { button.textContent = "Copy order"; }, 1800);
      }
    });
  }

  setupNavigation();
  window.KitchenData.load().then(function (data) {
    data = pendingLiveData || data;
    applySharedContent(data);
    buildProducts(data.menu || []);
    loadCart();
    setupOrderForm();
    render();
    siteInitialized = true;
  }).catch(function (error) {
    console.error("Unable to initialize the site.", error);
    var fallback = window.KitchenData.defaults;
    applySharedContent(fallback);
    buildProducts(fallback.menu);
    loadCart();
    setupOrderForm();
    render();
    siteInitialized = true;
  });

  window.addEventListener("kitchen-data-updated", function (event) {
    if (!siteInitialized) {
      pendingLiveData = event.detail;
      return;
    }
    var data = event.detail;
    applySharedContent(data);
    buildProducts(data.menu || []);
    Object.keys(cart).forEach(function (id) {
      if (!all[id] || !all[id].available) delete cart[id];
    });
    saveCart();
    render();
  });
})();
