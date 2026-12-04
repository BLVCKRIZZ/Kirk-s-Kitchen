(function () {
  "use strict";

  var WA = "https://wa.me/27817310083";
  var STORAGE_KEY = "kirks-kitchen-cart";
  var MENU = [
    { cat: "Burgers", addOn: { id: "chips", name: "Chips", price: 35 }, items: [
      { id: "classic", name: "Single Cheese Burger", desc: "Single patty with cheese.", price: 80 },
      { id: "double", name: "Double Cheese Burger", desc: "Two patties with cheese.", price: 120 },
      { id: "bacon", name: "Single Artisan Burger", desc: "150g patty with guac, bacon and jalapeño.", price: 120 },
      { id: "double-artisan", name: "Double Artisan Burger", desc: "300g patty with guac, bacon and jalapeño.", price: 150 }
    ] },
    { cat: "Fries", items: [
      { id: "small-fries", name: "Small Fries", desc: "Small serving of fries.", price: 35 },
      { id: "fries", name: "Normal Loaded Fries", desc: "Loaded fries.", price: 60 }
    ] }
  ];
  var all = {};
  MENU.forEach(function (category) {
    category.items.forEach(function (item) { all[item.id] = item; });
    if (category.addOn) {
      category.items.forEach(function (item) {
        var variantId = item.id + "-" + category.addOn.id;
        all[variantId] = {
          id: variantId,
          name: item.name + " with " + category.addOn.name.toLowerCase(),
          price: item.price + category.addOn.price
        };
      });
    }
  });

  function reportStorageError(message, error) {
    console.error(message, error);
    var notice = document.getElementById("site-error");
    if (notice) {
      notice.hidden = false;
      notice.textContent = "Your cart could not be saved in this browser. It may not be available after you leave this page.";
    }
  }

  function loadCart() {
    var raw;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      reportStorageError("Unable to read the saved cart.", error);
      return {};
    }
    if (!raw) return {};

    try {
      var saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) throw new Error("Saved cart has an invalid format.");
      var valid = {};
      Object.keys(saved).forEach(function (id) {
        if (all[id] && Number.isInteger(saved[id]) && saved[id] > 0) valid[id] = saved[id];
      });
      return valid;
    } catch (error) {
      reportStorageError("Unable to parse the saved cart.", error);
      return {};
    }
  }

  var cart = loadCart();
  var selectedAddOns = {};
  var productEntryPending = true;
  var feedbackItemId = null;
  var previousCartCount = null;
  var itemImages = {
    classic: "Assets/business assets/7.webp",
    double: "Assets/business assets/7.webp",
    bacon: "Assets/business assets/4.webp",
    "double-artisan": "Assets/business assets/4.webp",
    "small-fries": "Assets/business assets/3.webp",
    fries: "Assets/business assets/3.webp"
  };

  function price(amount) {
    return "R" + amount.toFixed(2).replace(/\.00$/, "");
  }

  function saveCart() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch (error) {
      reportStorageError("Unable to save the cart.", error);
    }
  }

  function controls(id) {
    var quantity = cart[id] || 0;
    var item = all[id];
    if (!quantity) return '<button class="btn add' + (id === feedbackItemId ? " add-feedback" : "") + '" type="button" aria-label="Add ' + item.name + '" data-id="' + id + '" data-d="1">Add</button>';
    return '<div class="qty"><button type="button" aria-label="Remove one ' + item.name + '" data-id="' + id + '" data-d="-1">−</button><output' +
      (id === feedbackItemId ? ' class="quantity-pop"' : "") + '>' +
      quantity + '</output><button type="button" aria-label="Add one ' + item.name + '" data-id="' + id + '" data-d="1">+</button></div>';
  }

  function renderProducts() {
    var list = document.getElementById("menulist");
    if (!list) return;
    var html = "";
    MENU.forEach(function (category) {
      html += '<div class="cat">' + category.cat + "</div>";
      category.items.forEach(function (item) {
        var actions;
        var itemClass = "item";
        if (category.addOn) {
          var variantId = item.id + "-" + category.addOn.id;
          var selectedVariantId = selectedAddOns[item.id] ? variantId : item.id;
          var checked = selectedAddOns[item.id] ? " checked" : "";
          var selectedClass = selectedAddOns[item.id] ? " selected" : "";
          itemClass += " item-with-options";
          actions = '<div class="act burger-actions"><span class="price">' + price(item.price) +
            '</span><label class="addon-option' + selectedClass + '"><input type="checkbox" data-addon-for="' + item.id + '" data-addon-id="' +
            category.addOn.id + '"' + checked +
            '><span>Add chips (+' + price(category.addOn.price) + ')</span></label><div data-variant-controls data-controls="' +
            selectedVariantId + '">' + controls(selectedVariantId) + "</div></div>";
        } else {
          actions = '<div class="act"><span class="price">' + price(item.price) +
            '</span><div data-controls="' + item.id + '">' + controls(item.id) + "</div></div>";
        }
        html += '<article class="' + itemClass + (productEntryPending ? " menu-enter" : "") + '">' +
          '<img class="menu-photo" src="' + itemImages[item.id] + '" alt="' + item.name + '" loading="lazy">' +
          '<div class="menu-copy"><h3>' + item.name + "</h3><p>" + item.desc + "</p></div>" +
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
      total += quantity * item.price;
      html += '<li' + (id === updatedId ? ' class="cart-line-enter"' : "") + '><span>' + quantity + " × " + item.name + '</span><span class="cart-line-price">' + price(quantity * item.price) +
        '</span><button class="remove-item" type="button" data-remove="' + id + '" aria-label="Remove ' + item.name + ' from cart">Remove</button></li>';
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
      total += cart[id] * all[id].price;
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
    if (!all[id]) return;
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

    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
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

  function setupScrollAnimations() {
    var photos = document.querySelectorAll(".home-feature .collage-card, .home-community .community-card");
    if (!photos.length || !("IntersectionObserver" in window) ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    document.documentElement.classList.add("scroll-motion");
    var observer = new IntersectionObserver(function (entries, currentObserver) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        currentObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

    photos.forEach(function (photo) { observer.observe(photo); });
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
    selectedAddOns[itemId] = checkbox.checked;
    checkbox.closest(".addon-option").classList.toggle("selected", checkbox.checked);
    var variantId = checkbox.checked ? itemId + "-" + checkbox.dataset.addonId : itemId;
    var previousVariantId = checkbox.checked ? itemId : itemId + "-" + checkbox.dataset.addonId;
    if (cart[previousVariantId]) {
      cart[variantId] = (cart[variantId] || 0) + cart[previousVariantId];
      delete cart[previousVariantId];
      saveCart();
      render();
    }
    var control = checkbox.closest(".item").querySelector("[data-variant-controls]");
    control.dataset.controls = variantId;
    control.innerHTML = controls(variantId);
  });

  var placeButton = document.getElementById("place");
  if (placeButton) {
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
        total += quantity * item.price;
        message += quantity + " × " + item.name + " – " + price(quantity * item.price) + "\n";
      });
      message += "\nTotal: " + price(total) + "\nName: " + name + "\nPhone: " + phone + "\nPickup time: " + time;
      if (notes) message += "\nNotes: " + notes;
      document.getElementById("msg").value = message;
      document.getElementById("wa").href = WA + "?text=" + encodeURIComponent(message);
      document.getElementById("done").style.display = "block";
      this.hidden = true;
      document.getElementById("done").scrollIntoView({ block: "center" });
    });
  }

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
        }).catch(function (error) {
          console.error("Unable to copy the order.", error);
        });
      } else {
        document.execCommand("copy");
        this.textContent = "Copied";
        setTimeout(function () { button.textContent = "Copy order"; }, 1800);
      }
    });
  }

  setupNavigation();
  setupScrollAnimations();
  render();
})();
