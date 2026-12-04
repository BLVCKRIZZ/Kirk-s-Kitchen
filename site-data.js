(function () {
  "use strict";

  var defaults = {
    menu: [
      { id: "classic", name: "Single Cheese Burger", description: "Single patty with cheese.", price: 80, category: "Burgers", photo_url: "Assets/business%20assets/7.webp", available: true, display_order: 1, add_on_name: "Chips", add_on_price: 35 },
      { id: "double", name: "Double Cheese Burger", description: "Two patties with cheese.", price: 120, category: "Burgers", photo_url: "Assets/business%20assets/7.webp", available: true, display_order: 2, add_on_name: "Chips", add_on_price: 35 },
      { id: "bacon", name: "Single Artisan Burger", description: "150g patty with guac, bacon and jalapeño.", price: 120, category: "Burgers", photo_url: "Assets/business%20assets/4.webp", available: true, display_order: 3, add_on_name: "Chips", add_on_price: 35 },
      { id: "double-artisan", name: "Double Artisan Burger", description: "300g patty with guac, bacon and jalapeño.", price: 150, category: "Burgers", photo_url: "Assets/business%20assets/4.webp", available: true, display_order: 4, add_on_name: "Chips", add_on_price: 35 },
      { id: "small-fries", name: "Small Fries", description: "Small serving of fries.", price: 35, category: "Fries", photo_url: "Assets/business%20assets/3.webp", available: true, display_order: 5, add_on_name: "", add_on_price: 0 },
      { id: "fries", name: "Normal Loaded Fries", description: "Loaded fries.", price: 60, category: "Fries", photo_url: "Assets/business%20assets/3.webp", available: true, display_order: 6, add_on_name: "", add_on_price: 0 }
    ],
    hours: [
      { day_of_week: 0, is_open: false, open_time: null, close_time: null, display_order: 0 },
      { day_of_week: 1, is_open: false, open_time: null, close_time: null, display_order: 1 },
      { day_of_week: 2, is_open: false, open_time: null, close_time: null, display_order: 2 },
      { day_of_week: 3, is_open: false, open_time: null, close_time: null, display_order: 3 },
      { day_of_week: 4, is_open: false, open_time: null, close_time: null, display_order: 4 },
      { day_of_week: 5, is_open: true, open_time: "14:00", close_time: "21:00", display_order: 5 },
      { day_of_week: 6, is_open: true, open_time: "13:00", close_time: "20:00", display_order: 6 }
    ],
    settings: {
      business_info: {
        address: "24 Tulip Ave, Wavecrest, Jeffreys Bay",
        whatsapp: "081 731 0083",
        delivery_fee: 50,
        pre_order_notice: "Pre-order a day ahead for fresh food the next day. Walk-ins are welcome; quantities are limited.",
        instagram_url: "https://www.instagram.com/kirk.skitchen"
      },
      about_text: "Kirk’s Kitchen is a food truck, established in 2025. We make burgers and loaded fries to order. Pre-order here so your food is ready when you arrive.",
      hero_image: { url: "Assets/hero%20img.webp", path: null },
      temporary_closure: { closed: false, message: "" }
    }
  };
  var dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var configured = window.KITCHEN_SUPABASE_URL &&
    window.KITCHEN_SUPABASE_ANON_KEY &&
    window.KITCHEN_SUPABASE_URL.indexOf("PASTE_") !== 0 &&
    window.KITCHEN_SUPABASE_ANON_KEY.indexOf("PASTE_") !== 0;
  var client = null;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function showOfflineNotice() {
    var notice = document.getElementById("site-error");
    if (!notice) return;
    notice.hidden = false;
    notice.textContent = "We’re showing the latest saved menu and business information because the live update service could not be reached.";
  }

  function normalizeSettings(rows) {
    var result = clone(defaults.settings);
    rows.forEach(function (row) {
      if (Object.prototype.hasOwnProperty.call(result, row.key)) result[row.key] = row.value;
    });
    result.business_info = Object.assign({}, defaults.settings.business_info, result.business_info || {});
    result.temporary_closure = Object.assign({}, defaults.settings.temporary_closure, result.temporary_closure || {});
    result.hero_image = Object.assign({}, defaults.settings.hero_image, result.hero_image || {});
    return result;
  }

  function cacheKey() {
    return "kirks-kitchen-content:" + (window.KITCHEN_SUPABASE_URL || "unconfigured");
  }

  function loadCached() {
    try {
      var value = JSON.parse(localStorage.getItem(cacheKey()));
      if (value && Array.isArray(value.menu) && Array.isArray(value.hours) && value.settings) return value;
    } catch (error) {
      console.warn("Unable to read the saved site content.", error);
    }
    return null;
  }

  function saveCached(value) {
    try {
      localStorage.setItem(cacheKey(), JSON.stringify(value));
    } catch (error) {
      console.warn("Unable to cache site content.", error);
    }
  }

  async function refresh() {
    var timeout;
    try {
      var resultsPromise = Promise.all([
        client.from("menu_items").select("*").order("display_order").order("name"),
        client.from("opening_hours").select("*").order("display_order"),
        client.from("site_settings").select("key,value").neq("key", "owner_user_id")
      ]);
      var results = await Promise.race([
        resultsPromise,
        new Promise(function (_, reject) {
          timeout = window.setTimeout(function () {
            reject(new Error("The live content request timed out."));
          }, 8000);
        })
      ]);
      results.forEach(function (result) {
        if (result.error) throw result.error;
      });
      var data = {
        menu: results[0].data || [],
        hours: results[1].data || [],
        settings: normalizeSettings(results[2].data || [])
      };
      saveCached(data);
      window.dispatchEvent(new CustomEvent("kitchen-data-updated", { detail: data }));
    } catch (error) {
      console.error("Unable to load live site content.", error);
      showOfflineNotice();
    } finally {
      if (timeout) window.clearTimeout(timeout);
    }
  }

  function load() {
    var initial = loadCached() || clone(defaults);
    if (configured && window.supabase) {
      if (!client) client = window.supabase.createClient(window.KITCHEN_SUPABASE_URL, window.KITCHEN_SUPABASE_ANON_KEY);
      refresh();
    } else if (configured) {
      showOfflineNotice();
    }
    return Promise.resolve(initial);
  }

  function formatHours(hours, settings) {
    if (settings.temporary_closure.closed) {
      return settings.temporary_closure.message || "Temporarily closed";
    }
    var openDays = hours.filter(function (day) { return day.is_open; });
    if (!openDays.length) return "Opening hours to be announced";
    return openDays.map(function (day) {
      return dayNames[day.day_of_week] + " " + day.open_time.slice(0, 5) + "–" + day.close_time.slice(0, 5);
    }).join(" · ");
  }

  window.KitchenData = {
    defaults: defaults,
    dayNames: dayNames,
    configured: Boolean(configured),
    load: load,
    formatHours: formatHours,
    getClient: function () {
      if (!configured || !window.supabase) throw new Error("Add the Supabase project URL and anon key in supabase-config.js first.");
      if (!client) client = window.supabase.createClient(window.KITCHEN_SUPABASE_URL, window.KITCHEN_SUPABASE_ANON_KEY);
      return client;
    }
  };
})();
