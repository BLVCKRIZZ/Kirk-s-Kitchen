(function () {
  "use strict";

  var BUCKET = "site-images";
  var client = null;
  var menuItems = [];
  var hours = [];
  var settings = {};
  var business = {};
  var temporaryClosure = {};
  var heroImage = {};

  function byId(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
    });
  }

  function setStatus(message, isError, login) {
    var status = byId(login ? "login-status" : "admin-status");
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("error", Boolean(isError));
  }

  function errorMessage(error) {
    return error && error.message ? error.message : "Something went wrong. Please try again.";
  }

  function makeSlug(value) {
    return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function validHttpUrl(value, fieldName) {
    if (!value) return "";
    var parsed;
    try { parsed = new URL(value); } catch (error) { throw new Error(fieldName + " must be a complete web link."); }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error(fieldName + " must use an http:// or https:// web link.");
    return parsed.href;
  }

  function runQuery(result) {
    if (result.error) throw result.error;
    return result.data;
  }

  function imagePreview(fileInput, imageElement, existingUrl) {
    var file = fileInput.files && fileInput.files[0];
    if (file) {
      imageElement.src = URL.createObjectURL(file);
      imageElement.hidden = false;
    } else if (existingUrl) {
      imageElement.src = existingUrl;
      imageElement.hidden = false;
    } else {
      imageElement.removeAttribute("src");
      imageElement.hidden = true;
    }
  }

  function renderItems() {
    var host = byId("menu-items");
    if (!menuItems.length) {
      host.innerHTML = "<p>No menu items yet. Use “Add a menu item” below to create one.</p>";
      return;
    }
    host.innerHTML = menuItems.map(function (item) {
      var photo = item.photo_url || "";
      return '<article class="admin-menu-card">' +
        (photo ? '<img src="' + escapeHtml(photo) + '" alt="">' : '<div class="admin-menu-card-placeholder" aria-hidden="true"></div>') +
        '<div class="admin-menu-copy"><strong>' + escapeHtml(item.name) + " · R" + Number(item.price).toFixed(2).replace(/\.00$/, "") +
        '</strong><span>' + escapeHtml(item.category) + " · order " + Number(item.display_order) +
        (item.available ? "" : ' · <span class="sold-out-label">Sold out</span>') +
        '</span></div><div class="admin-menu-actions"><button type="button" data-edit-item="' + escapeHtml(item.id) + '">Edit</button>' +
        '<button type="button" data-delete-item="' + escapeHtml(item.id) + '">Delete</button></div></article>';
    }).join("");
  }

  function renderHours() {
    var host = byId("hours-editor");
    var order = hours.slice().sort(function (a, b) { return a.day_of_week - b.day_of_week; });
    host.innerHTML = window.KitchenData.dayNames.map(function (name, day) {
      var record = order.find(function (entry) { return Number(entry.day_of_week) === day; }) ||
        { is_open: false, open_time: "09:00", close_time: "17:00" };
      return '<div class="hour-row"><label class="hour-day"><input type="checkbox" data-open-day="' + day + '"' +
        (record.is_open ? " checked" : "") + '> ' + name + '</label><label><span data-time-label>Opens</span>' +
        '<input type="time" data-open-time="' + day + '" value="' + escapeHtml((record.open_time || "09:00").slice(0, 5)) + '"' +
        (record.is_open ? "" : " disabled") + '></label><label><span data-time-label>Closes</span>' +
        '<input type="time" data-close-time="' + day + '" value="' + escapeHtml((record.close_time || "17:00").slice(0, 5)) + '"' +
        (record.is_open ? "" : " disabled") + "></label></div>";
    }).join("");
  }

  function showDashboard(user) {
    byId("login-panel").hidden = true;
    byId("dashboard").hidden = false;
    byId("signed-in-as").textContent = user.email || "Owner";
  }

  function showLogin() {
    byId("login-panel").hidden = false;
    byId("dashboard").hidden = true;
  }

  async function getOwnerUserId() {
    var row = runQuery(await client.from("site_settings").select("value").eq("key", "owner_user_id").maybeSingle());
    return row && row.value && row.value.user_id ? row.value.user_id : null;
  }

  async function verifyOwner(user) {
    var ownerId = await getOwnerUserId();
    if (!ownerId || ownerId !== user.id) {
      await client.auth.signOut();
      showLogin();
      setStatus("This account is not linked as the site owner yet. Follow the setup guide to add the owner user ID in Supabase, then sign in again.", true, true);
      return false;
    }
    return true;
  }

  async function loadDashboard(user) {
    if (!(await verifyOwner(user))) return;
    showDashboard(user);
    setStatus("Loading your site information…");
    try {
      var results = await Promise.all([
        client.from("menu_items").select("*").order("display_order").order("name"),
        client.from("opening_hours").select("*").order("display_order"),
        client.from("site_settings").select("key,value").neq("key", "owner_user_id")
      ]);
      menuItems = runQuery(results[0]) || [];
      hours = runQuery(results[1]) || [];
      var rows = runQuery(results[2]) || [];
      settings = {};
      rows.forEach(function (row) { settings[row.key] = row.value; });
      business = Object.assign({}, window.KitchenData.defaults.settings.business_info, settings.business_info || {});
      temporaryClosure = Object.assign({}, window.KitchenData.defaults.settings.temporary_closure, settings.temporary_closure || {});
      heroImage = Object.assign({}, window.KitchenData.defaults.settings.hero_image, settings.hero_image || {});
      renderItems();
      renderHours();
      fillBusinessForm();
      setStatus("Your latest site information is loaded.");
    } catch (error) {
      setStatus("Could not load your site information: " + errorMessage(error), true);
    }
  }

  function fillBusinessForm() {
    byId("business-address").value = business.address || "";
    byId("business-whatsapp").value = business.whatsapp || "";
    byId("delivery-fee").value = Number(business.delivery_fee || 0);
    byId("preorder-notice").value = business.pre_order_notice || "";
    byId("instagram-url").value = business.instagram_url || "";
    byId("about-text").value = settings.about_text || window.KitchenData.defaults.settings.about_text;
    byId("temporarily-closed").checked = Boolean(temporaryClosure.closed);
    byId("closure-message").value = temporaryClosure.message || "";
    imagePreview(byId("hero-photo"), byId("hero-photo-preview"), heroImage.url);
  }

  function resetItemForm() {
    byId("item-form").reset();
    byId("item-id").value = "";
    byId("item-order").value = menuItems.length + 1;
    byId("item-addon-price").value = "0";
    byId("item-photo").dataset.clear = "false";
    byId("item-photo").dataset.oldPath = "";
    byId("item-photo").dataset.oldUrl = "";
    byId("item-photo-preview").hidden = true;
    byId("clear-item-photo").hidden = true;
    byId("item-editor-title").textContent = "Add a menu item";
  }

  function editItem(itemId) {
    var item = menuItems.find(function (entry) { return entry.id === itemId; });
    if (!item) return;
    byId("item-id").value = item.id;
    byId("item-name").value = item.name;
    byId("item-description").value = item.description || "";
    byId("item-price").value = item.price;
    byId("item-category").value = item.category;
    byId("item-order").value = item.display_order;
    byId("item-available").checked = Boolean(item.available);
    byId("item-addon-name").value = item.add_on_name || "";
    byId("item-addon-price").value = Number(item.add_on_price || 0);
    byId("item-photo").dataset.clear = "false";
    byId("item-photo").dataset.oldPath = item.photo_path || "";
    imagePreview(byId("item-photo"), byId("item-photo-preview"), item.photo_url);
    byId("clear-item-photo").hidden = !item.photo_url;
    byId("item-editor-title").textContent = "Edit " + item.name;
    byId("item-editor").open = true;
    byId("item-form").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function makeImageBlob(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !file.type || file.type.indexOf("image/") !== 0) {
        reject(new Error("Choose an image file."));
        return;
      }
      var objectUrl = URL.createObjectURL(file);
      var image = new Image();
      image.onload = function () {
        URL.revokeObjectURL(objectUrl);
        if (!image.naturalWidth || !image.naturalHeight) {
          reject(new Error("This image could not be opened. Try saving it as a JPEG or PNG first."));
          return;
        }
        var scale = Math.min(1, 1200 / image.naturalWidth, 1200 / image.naturalHeight);
        var canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        var context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("This browser cannot resize the selected photo."));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function (blob) {
          if (blob && blob.type === "image/webp") {
            resolve({ blob: blob, extension: "webp", contentType: "image/webp" });
          } else {
            canvas.toBlob(function (jpeg) {
              if (!jpeg) {
                reject(new Error("This photo could not be compressed."));
                return;
              }
              resolve({ blob: jpeg, extension: "jpg", contentType: "image/jpeg" });
            }, "image/jpeg", 0.82);
          }
        }, "image/webp", 0.82);
      };
      image.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("This image format is not supported by this browser. Try a JPEG or PNG photo."));
      };
      image.src = objectUrl;
    });
  }

  async function uploadPhoto(file, prefix) {
    var compressed = await makeImageBlob(file);
    var random = window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : String(Date.now()) + "-" + Math.random().toString(36).slice(2);
    var path = prefix + "-" + random + "." + compressed.extension;
    runQuery(await client.storage.from(BUCKET).upload(path, compressed.blob, {
      contentType: compressed.contentType,
      cacheControl: "3600",
      upsert: false
    }));
    return { path: path, url: client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
  }

  async function removePhoto(path) {
    if (!path) return;
    runQuery(await client.storage.from(BUCKET).remove([path]));
  }

  async function cleanupPhoto(path) {
    if (!path) return;
    try { await removePhoto(path); } catch (error) { console.error("Could not clean up an unused uploaded photo.", error); }
  }

  byId("login-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    setStatus("", false, true);
    if (!window.KitchenData.configured) {
      setStatus("Add your Supabase project URL and anon key in supabase-config.js first.", true, true);
      return;
    }
    try {
      client = window.KitchenData.getClient();
      var response = await client.auth.signInWithPassword({
        email: byId("login-email").value.trim(),
        password: byId("login-password").value
      });
      if (response.error) throw response.error;
      await loadDashboard(response.data.user);
    } catch (error) {
      setStatus("Sign-in failed: " + errorMessage(error), true, true);
    }
  });

  byId("logout").addEventListener("click", async function () {
    try {
      var response = await client.auth.signOut();
      if (response.error) throw response.error;
      showLogin();
      setStatus("You are signed out.", false, true);
    } catch (error) {
      setStatus("Could not sign out: " + errorMessage(error), true);
    }
  });

  byId("menu-items").addEventListener("click", async function (event) {
    var editButton = event.target.closest("[data-edit-item]");
    if (editButton) {
      editItem(editButton.dataset.editItem);
      return;
    }
    var deleteButton = event.target.closest("[data-delete-item]");
    if (!deleteButton) return;
    var item = menuItems.find(function (entry) { return entry.id === deleteButton.dataset.deleteItem; });
    if (!item || !window.confirm('Delete "' + item.name + '" from the menu? This cannot be undone.')) return;
    try {
      deleteButton.disabled = true;
      runQuery(await client.from("menu_items").delete().eq("id", item.id));
      menuItems = menuItems.filter(function (entry) { return entry.id !== item.id; });
      renderItems();
      if (byId("item-id").value === item.id) resetItemForm();
      if (item.photo_path) {
        try {
          await removePhoto(item.photo_path);
          setStatus('"' + item.name + '" was deleted.');
        } catch (error) {
          setStatus('"' + item.name + '" was deleted, but its stored photo could not be removed: ' + errorMessage(error), true);
        }
      } else {
        setStatus('"' + item.name + '" was deleted.');
      }
    } catch (error) {
      deleteButton.disabled = false;
      setStatus("Could not delete the menu item: " + errorMessage(error), true);
    }
  });

  byId("item-photo").addEventListener("change", function () {
    this.dataset.clear = "false";
    imagePreview(this, byId("item-photo-preview"));
    byId("clear-item-photo").hidden = !this.files.length && !this.dataset.oldPath && !this.dataset.oldUrl;
  });

  byId("clear-item-photo").addEventListener("click", function () {
    var input = byId("item-photo");
    input.value = "";
    input.dataset.clear = "true";
    byId("item-photo-preview").hidden = true;
    this.hidden = true;
  });

  byId("item-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    var name = byId("item-name").value.trim();
    var category = byId("item-category").value.trim();
    var price = Number(byId("item-price").value);
    var order = Number(byId("item-order").value);
    var addOnName = byId("item-addon-name").value.trim();
    var addOnPrice = Number(byId("item-addon-price").value || 0);
    var oldId = byId("item-id").value;
    var id = oldId || makeSlug(name);
    if (!name || !category || !id) {
      setStatus("Enter a dish name and category.", true);
      return;
    }
    if (!(price > 0) || !Number.isFinite(price)) {
      setStatus("Price must be a positive number of Rands.", true);
      return;
    }
    if (!Number.isInteger(order) || order < 0) {
      setStatus("Display order must be a whole number, such as 1 or 2.", true);
      return;
    }
    if (addOnName && (!Number.isFinite(addOnPrice) || addOnPrice <= 0)) {
      setStatus("Enter a positive price for the add-on, or leave both add-on fields blank.", true);
      return;
    }
    if (!addOnName && addOnPrice > 0) {
      setStatus("Add an add-on name or set its price to zero.", true);
      return;
    }
    if (!oldId && menuItems.some(function (item) { return item.id === id; })) {
      setStatus("A menu item with that name already exists. Edit the existing item instead.", true);
      return;
    }
    var previous = menuItems.find(function (item) { return item.id === oldId; });
    var newUploadPath = "";
    var committed = false;
    var saveButton = this.querySelector('button[type="submit"]');
    saveButton.disabled = true;
    try {
      var photoUrl = previous ? previous.photo_url : null;
      var photoPath = previous ? previous.photo_path : null;
      var photoFile = byId("item-photo").files[0];
      if (photoFile) {
        var uploaded = await uploadPhoto(photoFile, "menu");
        newUploadPath = uploaded.path;
        photoPath = uploaded.path;
        photoUrl = uploaded.url;
      } else if (byId("item-photo").dataset.clear === "true") {
        photoUrl = null;
        photoPath = null;
      }
      var record = {
        id: id,
        name: name,
        description: byId("item-description").value.trim(),
        price: price,
        category: category,
        photo_url: photoUrl,
        photo_path: photoPath,
        available: byId("item-available").checked,
        display_order: order,
        add_on_name: addOnName || null,
        add_on_price: addOnName ? addOnPrice : 0
      };
      runQuery(await client.from("menu_items").upsert(record, { onConflict: "id" }));
      committed = true;
      menuItems = menuItems.filter(function (item) { return item.id !== id; });
      menuItems.push(record);
      menuItems.sort(function (a, b) { return a.display_order - b.display_order; });
      renderItems();
      resetItemForm();
      byId("item-editor").open = false;
      if (previous && previous.photo_path && previous.photo_path !== photoPath) {
        try {
          await removePhoto(previous.photo_path);
          setStatus('"' + name + '" was saved and will appear on the live site as soon as the page refreshes.');
        } catch (error) {
          setStatus('"' + name + '" was saved, but its previous photo could not be removed from storage: ' + errorMessage(error), true);
        }
      } else {
        setStatus('"' + name + '" was saved and will appear on the live site as soon as the page refreshes.');
      }
    } catch (error) {
      if (!committed) await cleanupPhoto(newUploadPath);
      setStatus("Could not save this menu item: " + errorMessage(error), true);
    } finally {
      saveButton.disabled = false;
    }
  });

  byId("cancel-item").addEventListener("click", function () {
    resetItemForm();
    byId("item-editor").open = false;
  });

  byId("hours-editor").addEventListener("change", function (event) {
    var checkbox = event.target.closest("[data-open-day]");
    if (!checkbox) return;
    var day = checkbox.dataset.openDay;
    byId("hours-editor").querySelector('[data-open-time="' + day + '"]').disabled = !checkbox.checked;
    byId("hours-editor").querySelector('[data-close-time="' + day + '"]').disabled = !checkbox.checked;
  });

  byId("hours-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    var records = [];
    for (var day = 0; day < 7; day += 1) {
      var isOpen = byId("hours-editor").querySelector('[data-open-day="' + day + '"]').checked;
      var opening = byId("hours-editor").querySelector('[data-open-time="' + day + '"]').value;
      var closing = byId("hours-editor").querySelector('[data-close-time="' + day + '"]').value;
      if (isOpen && (!opening || !closing || opening >= closing)) {
        setStatus(window.KitchenData.dayNames[day] + ": choose valid opening and closing times. Closing time must be later than opening time.", true);
        return;
      }
      records.push({
        day_of_week: day,
        is_open: isOpen,
        open_time: isOpen ? opening : null,
        close_time: isOpen ? closing : null,
        display_order: day
      });
    }
    var button = this.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      runQuery(await client.from("opening_hours").upsert(records, { onConflict: "day_of_week" }));
      hours = records;
      setStatus("Opening hours saved and updated on the live site.");
    } catch (error) {
      setStatus("Could not save opening hours: " + errorMessage(error), true);
    } finally {
      button.disabled = false;
    }
  });

  byId("hero-photo").addEventListener("change", function () {
    this.dataset.clear = "false";
    imagePreview(this, byId("hero-photo-preview"), heroImage.url);
  });

  byId("clear-hero-photo").addEventListener("click", function () {
    byId("hero-photo").value = "";
    byId("hero-photo").dataset.clear = "true";
    imagePreview(byId("hero-photo"), byId("hero-photo-preview"), window.KitchenData.defaults.settings.hero_image.url);
  });

  byId("business-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    var address = byId("business-address").value.trim();
    var whatsapp = byId("business-whatsapp").value.trim();
    var digits = whatsapp.replace(/\D/g, "");
    var deliveryFee = Number(byId("delivery-fee").value);
    var instagram;
    try {
      instagram = validHttpUrl(byId("instagram-url").value.trim(), "Instagram link");
    } catch (error) {
      setStatus(error.message, true);
      return;
    }
    if (!address || digits.length < 8 || digits.length > 15) {
      setStatus("Enter an address and a valid phone number (8 to 15 digits).", true);
      return;
    }
    if (!Number.isFinite(deliveryFee) || deliveryFee < 0) {
      setStatus("Delivery fee must be zero or a positive number of Rands.", true);
      return;
    }
    var button = this.querySelector('button[type="submit"]');
    button.disabled = true;
    var newUploadPath = "";
    var committed = false;
    try {
      var previousHero = heroImage;
      var nextHero = heroImage;
      var file = byId("hero-photo").files[0];
      if (file) {
        nextHero = await uploadPhoto(file, "hero");
        newUploadPath = nextHero.path;
      } else if (byId("hero-photo").dataset.clear === "true") {
        nextHero = window.KitchenData.defaults.settings.hero_image;
      }
      var nextBusiness = {
        address: address,
        whatsapp: whatsapp,
        delivery_fee: deliveryFee,
        pre_order_notice: byId("preorder-notice").value.trim(),
        instagram_url: instagram
      };
      var nextClosure = {
        closed: byId("temporarily-closed").checked,
        message: byId("closure-message").value.trim()
      };
      var nextAbout = byId("about-text").value.trim();
      runQuery(await client.from("site_settings").upsert([
        { key: "business_info", value: nextBusiness },
        { key: "temporary_closure", value: nextClosure },
        { key: "about_text", value: nextAbout },
        { key: "hero_image", value: nextHero }
      ], { onConflict: "key" }));
      committed = true;
      business = nextBusiness;
      temporaryClosure = nextClosure;
      heroImage = nextHero;
      settings.about_text = nextAbout;
      byId("hero-photo").dataset.clear = "false";
      byId("hero-photo").value = "";
      imagePreview(byId("hero-photo"), byId("hero-photo-preview"), heroImage.url);
      if (previousHero.path && previousHero.path !== nextHero.path) {
        try {
          await removePhoto(previousHero.path);
          setStatus("Business details saved and updated on the live site.");
        } catch (error) {
          setStatus("Business details were saved, but the previous hero photo could not be removed from storage: " + errorMessage(error), true);
        }
      } else {
        setStatus("Business details saved and updated on the live site.");
      }
    } catch (error) {
      if (!committed) await cleanupPhoto(newUploadPath);
      setStatus("Could not save business details: " + errorMessage(error), true);
    } finally {
      button.disabled = false;
    }
  });

  async function resumeSession() {
    if (!window.KitchenData.configured) {
      setStatus("Before using the dashboard, paste your Supabase project URL and anon key into supabase-config.js.", true, true);
      return;
    }
    try {
      client = window.KitchenData.getClient();
      var response = await client.auth.getSession();
      if (response.error) throw response.error;
      if (response.data.session) await loadDashboard(response.data.session.user);
    } catch (error) {
      setStatus("Could not check the sign-in: " + errorMessage(error), true, true);
    }
  }

  resetItemForm();
  resumeSession();
})();
