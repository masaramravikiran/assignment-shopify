
/*
product-subscription.js
Client-side logic for dynamic product subscription section.
- Parses product JSON injected via data attribute
- Renders flavor swatches from product options
- Handles purchase mode (single/double)
- Computes pricing (subscription discount + sale discount)
- Adds appropriate variant(s) to cart via AJAX
*/

(function () {
  'use strict';

  // Utility: safe JSON parse
  function safeParse(jsonStr) {
    try {
      return JSON.parse(jsonStr);
    } catch (e) {
      console.error('product-subscription: JSON parse error', e);
      return null;
    }
  }

  // Format money according to currency (simple fallback using Intl)
  function formatMoney(amount, currency) {
    // amount is numeric (e.g., 100.50)
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency }).format(amount);
    } catch (e) {
      // fallback
      return currency + ' ' + amount.toFixed(2);
    }
  }

  // Find flavor option index (case-insensitive)
  function getFlavorOptionIndex(product) {
    var opts = product.options;
    for (var i = 0; i < opts.length; i++) {
      var name = opts[i].toLowerCase();
      if (name.indexOf('flavor') !== -1 || name.indexOf('flavour') !== -1 || name.indexOf('taste') !== -1) {
        return i; // 0-based
      }
    }
    // If no option explicitly named flavor, but product has only one option, use it.
    if (opts.length === 1) return 0;
    return -1;
  }

  // Get unique flavor values
  function getFlavors(product, flavorIndex) {
    if (flavorIndex < 0) return [];
    var values = [];
    product.variants.forEach(function (v) {
      var val = v.options[flavorIndex];
      if (val && values.indexOf(val) === -1) values.push(val);
    });
    return values;
  }

  // Find a variant by flavor value (exact match) and other option values (optional)
  function findVariantByFlavor(product, flavorIndex, flavorValue) {
    for (var i = 0; i < product.variants.length; i++) {
      var v = product.variants[i];
      if (v.options[flavorIndex] === flavorValue) {
        return v;
      }
    }
    return null;
  }

  // Find default flavor name (prefer 'Chocolate', then first)
  function preferredFlavor(flavors) {
    var pref = ['Chocolate', 'chocolate', 'Vanilla', 'vanilla', 'Orange', 'orange'];
    for (var i = 0; i < pref.length; i++) {
      if (flavors.indexOf(pref[i]) !== -1) return pref[i];
    }
    return flavors[0] || null;
  }

  // Calculate pricing
  // rules:
  // subscription price = mainPrice * 0.75 (25% off)
  // sale discount = 20% off applied after subscription/main price
  var SALE_DISCOUNT = 0.20;
  var SUBSCRIPTION_DISCOUNT = 0.25;

  function computePricesForVariants(variantPrices, currency) {
    // variantPrices: array of numbers (e.g., [10.00] or [10.00, 12.00])
    var sumMain = variantPrices.reduce(function (s, p) { return s + p; }, 0);
    var subscriptionSum = variantPrices.reduce(function (s, p) { return s + (p * (1 - SUBSCRIPTION_DISCOUNT)); }, 0);
    var finalMain = sumMain * (1 - SALE_DISCOUNT);
    var finalSubscription = subscriptionSum * (1 - SALE_DISCOUNT);
    return {
      sumMain: sumMain,
      subscriptionSum: subscriptionSum,
      finalMain: finalMain,
      finalSubscription: finalSubscription
    };
  }

  // Add items to cart (supports multiple items)
  function addItemsToCart(items) {
    // items: [{ id: variantId, quantity: n, properties: { ... } }, ...]
    return fetch('/cart/add.js', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: items })
    }).then(function (r) {
      if (!r.ok) {
        return r.json().then(function (e) { throw e; });
      }
      return r.json();
    });
  }

  // Wire up a single section instance
  function initSection(root) {
    var productJson = root.getAttribute('data-product');
    var shopCurrency = root.getAttribute('data-shop-currency') || 'USD';
    var product = safeParse(productJson);
    if (!product) {
      console.error('product-subscription: No product JSON found');
      return;
    }

    var sectionId = root.id;
    var thumbsWrap = document.getElementById('ps-thumbs-' + sectionId.split('-').pop());
    var mainImage = document.getElementById('ps-main-image-' + sectionId.split('-').pop());
    var modes = root.querySelectorAll('input[name="ps-mode-' + sectionId.split('-').pop() + '"]');
    var flavorsContainer = document.getElementById('ps-flavors-' + sectionId.split('-').pop());
    var includesContent = document.getElementById('ps-includes-content-' + sectionId.split('-').pop());
    var compareEl = document.getElementById('ps-compare-' + sectionId.split('-').pop());
    var currentEl = document.getElementById('ps-current-' + sectionId.split('-').pop());
    var subNoteEl = document.getElementById('ps-sub-note-' + sectionId.split('-').pop());
    var addBtn = document.getElementById('ps-add-to-cart-' + sectionId.split('-').pop());
    var msgEl = document.getElementById('ps-msg-' + sectionId.split('-').pop());

    // event delegation for thumbnails
    if (thumbsWrap) {
      thumbsWrap.addEventListener('click', function (e) {
        var btn = e.target.closest('.ps-thumb-btn');
        if (!btn) return;
        var idx = parseInt(btn.getAttribute('data-img-index'), 10);
        if (!isNaN(idx) && product.images[idx]) {
          mainImage.src = product.images[idx];
        }
      });
    }

    // Determine flavor option index and flavors
    var flavorIndex = getFlavorOptionIndex(product);
    var flavors = getFlavors(product, flavorIndex);

    // Build flavor selectors (single initially)
    function renderFlavorSelectors(mode) {
      flavorsContainer.innerHTML = '';
      var count = (mode === 'double') ? 2 : 1;
      for (var i = 0; i < count; i++) {
        var selWrap = document.createElement('div');
        selWrap.className = 'ps-flavor-selector';
        selWrap.setAttribute('data-selector-index', i);
        var title = document.createElement('div');
        title.className = 'ps-flavor-title';
        title.textContent = (count === 2) ? 'Flavor ' + (i + 1) : 'Flavor';
        selWrap.appendChild(title);

        var swatches = document.createElement('div');
        swatches.className = 'ps-swatches';

        flavors.forEach(function (f) {
          var btn = document.createElement('button');
          btn.className = 'ps-swatch';
          btn.type = 'button';
          btn.setAttribute('data-flavor', f);
          btn.setAttribute('aria-pressed', 'false');
          btn.innerHTML = '<span class="ps-swatch-label">' + f + '</span>';
          // Basic visual examples for common flavors
          var color = '#ccc';
          if (f.toLowerCase().indexOf('choc') !== -1) color = '#6b4226';
          if (f.toLowerCase().indexOf('vanil') !== -1) color = '#f3e5ab';
          if (f.toLowerCase().indexOf('orang') !== -1) color = '#ffb347';
          btn.style.borderLeft = '4px solid transparent';
          btn.style.padding = '8px 10px';
          swatches.appendChild(btn);
        });

        selWrap.appendChild(swatches);
        flavorsContainer.appendChild(selWrap);
      }

      // Set event listeners for swatches
      flavorsContainer.querySelectorAll('.ps-swatch').forEach(function (b) {
        b.addEventListener('click', function (ev) {
          var parent = ev.target.closest('.ps-flavor-selector');
          if (!parent) return;
          var selIndex = parseInt(parent.getAttribute('data-selector-index'), 10);
          // deselect siblings
          parent.querySelectorAll('.ps-swatch').forEach(function (s) {
            s.setAttribute('aria-pressed', 'false');
            s.style.borderLeft = '4px solid transparent';
          });
          b.setAttribute('aria-pressed', 'true');
          b.style.borderLeft = '4px solid #111';
          updateUI(); // update pricing & gallery based on new selection
        });
      });
    }

    function getSelectedFlavors() {
      var selected = [];
      flavorsContainer.querySelectorAll('.ps-flavor-selector').forEach(function (sel) {
        var pressed = sel.querySelector('.ps-swatch[aria-pressed="true"]');
        if (pressed) {
          selected.push(pressed.getAttribute('data-flavor'));
        } else {
          selected.push(null);
        }
      });
      return selected;
    }

    // Price update: map selected flavors to variants, compute totals
    function updateUI() {
      var mode = root.querySelector('input[name="ps-mode-' + sectionId.split('-').pop() + '"]:checked').value;
      // Show/hide includes box content
      if (includesContent) {
        includesContent.querySelectorAll('[data-mode]').forEach(function (el) {
          el.style.display = (el.getAttribute('data-mode') === (mode === 'double' ? 'double' : 'single')) ? '' : 'none';
        });
      }

      var selectedFlavors = getSelectedFlavors();
      var variantPrices = [];
      var comparePrices = [];
      var foundVariants = [];
      selectedFlavors.forEach(function (flav) {
        if (!flav) return;
        var v = findVariantByFlavor(product, flavorIndex, flav);
        if (v) {
          foundVariants.push(v);
          variantPrices.push(parseFloat(v.price));
          comparePrices.push(v.compare_at_price ? parseFloat(v.compare_at_price) : null);
        }
      });

      // If none selected yet, try to choose a default variant (preferred)
      if (foundVariants.length === 0 && flavors.length > 0) {
        var def = preferredFlavor(flavors) || flavors[0];
        // set first selector to default
        var firstSwatch = flavorsContainer.querySelector('.ps-swatch[data-flavor="' + def + '"]');
        if (firstSwatch) { firstSwatch.click(); return; } // click will call updateUI again
      }

      // compute totals
      if (variantPrices.length > 0) {
        var pricing = computePricesForVariants(variantPrices, shopCurrency);
        // Display current and compare
        // Compare price: if product has compare_at_price on at least one variant, show sum of compare_at else blank
        var showCompare = comparePrices.some(function (p) { return p && p > 0; });
        if (showCompare) {
          var sumCompare = 0;
          comparePrices.forEach(function (p) { sumCompare += (p? p : 0); });
          compareEl.textContent = formatMoney(sumCompare, shopCurrency);
        } else {
          compareEl.textContent = '';
        }
        currentEl.textContent = formatMoney(pricing.finalSubscription, shopCurrency) + ' (Subscription final)';
        subNoteEl.textContent = 'Subscription price shown; original single purchase would be ' + formatMoney(pricing.finalMain, shopCurrency);
      } else {
        // Fallback: show base starting price (first variant)
        var base = parseFloat(product.variants[0].price);
        var pricing = computePricesForVariants([base], shopCurrency);
        compareEl.textContent = '';
        currentEl.textContent = formatMoney(pricing.finalSubscription, shopCurrency);
        subNoteEl.textContent = '';
      }

      // Update gallery image to reflect first selected variant's featured image (if any)
      if (foundVariants.length > 0) {
        var chosen = foundVariants[0];
        if (chosen && chosen.featured_media && chosen.featured_media.preview_image) {
          // modern product JSON may include `featured_media.preview_image.src`
          var imgSrc = chosen.featured_media.preview_image.src;
          if (imgSrc) mainImage.src = imgSrc;
        } else if (chosen && chosen.image) {
          mainImage.src = chosen.image;
        } else {
          // no image at variant -> keep current
        }
      }
    }

    // Initial render
    var initialMode = 'single';
    renderFlavorSelectors(initialMode);

    // Pre-select default flavor if available (Chocolate preferred)
    var defaultFlavor = preferredFlavor(flavors);
    if (defaultFlavor) {
      // click the first selector's relevant swatch
      var firstSel = flavorsContainer.querySelector('.ps-flavor-selector');
      if (firstSel) {
        var sw = firstSel.querySelector('.ps-swatch[data-flavor="' + defaultFlavor + '"]');
        if (sw) sw.click();
      }
    }

    // Purchase mode change
    modes.forEach(function (m) {
      m.addEventListener('change', function (e) {
        var val = e.target.value;
        renderFlavorSelectors(val);
        // try to set defaults again
        if (defaultFlavor) {
          var firstSel = flavorsContainer.querySelector('.ps-flavor-selector');
          if (firstSel) {
            var sw = firstSel.querySelector('.ps-swatch[data-flavor="' + defaultFlavor + '"]');
            if (sw) sw.click();
          }
        }
        updateUI();
      });
    });

    // Add to cart handler
    addBtn.addEventListener('click', function (e) {
      e.preventDefault();
      msgEl.textContent = 'Adding to cart...';
      var mode = root.querySelector('input[name="ps-mode-' + sectionId.split('-').pop() + '"]:checked').value;
      var selectedFlavors = getSelectedFlavors();
      // Validate selections
      var requiredCount = (mode === 'double') ? 2 : 1;
      if (selectedFlavors.length < requiredCount || selectedFlavors.some(function (s) { return !s; })) {
        msgEl.textContent = 'Please select ' + requiredCount + ' flavor' + (requiredCount > 1 ? 's' : '') + '.';
        return;
      }

      // Build items to add
      var items = [];
      for (var i = 0; i < requiredCount; i++) {
        var flavor = selectedFlavors[i];
        var variant = findVariantByFlavor(product, flavorIndex, flavor);
        if (!variant) {
          msgEl.textContent = 'Selected flavor not available: ' + flavor;
          return;
        }
        // line item properties indicate subscription type and which flavor index (for double)
        var props = {
          _subscription: (mode === 'double') ? 'double' : 'single',
          flavor_selection_index: (i + 1)
        };
        items.push({ id: variant.id, quantity: 1, properties: props });
      }

      addItemsToCart(items).then(function (res) {
        msgEl.textContent = 'Added to cart!';
        // Optionally open cart or refresh cart drawer; simple redirect to cart:
        window.location.href = '/cart';
      }).catch(function (err) {
        console.error(err);
        msgEl.textContent = (err && err.description) ? err.description : 'Could not add to cart. Please try again.';
      });
    });

    // initial UI update run
    updateUI();
  }

  // Initialize all sections on page (supports multiple instances)
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.ps-wrapper').forEach(function (root) {
      try {
        initSection(root);
      } catch (e) {
        console.error('product-subscription init error', e);
      }
    });
  });

})();
