# Shopify Product Subscription Section (Dev Module)

## Overview
This small Shopify theme module implements a fully dynamic product page section that mirrors the requested Figma behaviors:
- Product image gallery with thumbnails (variant-aware)
- Purchase modes (Single Drink Subscription / Double Drink Subscription)
- Flavor swatches (Chocolate / Vanilla / Orange) as image swatches
- Dynamic pricing logic: subscription = 25% off main; additionally a 20% sales discount applies to all items.
- "What's Included" box populated from product metafields
- Add-to-cart logic that adds the proper variant(s) and cart properties for subscription type
- Responsive and accessible markup, no hardcoded pricing or variants — all data comes from the Shopify `product` Liquid object.

> This module is intended to be used in a Shopify dev theme (Online Store). It is not a full theme by itself; instead, copy files into your theme (sections and assets folders) and include the section in your product template.

---

## Files in this package
- `sections/product-subscription.liquid` — main section to add to product template
- `assets/product-subscription.js` — client-side code (variant selection, gallery, pricing, add-to-cart)
- `assets/product-subscription.css` — basic styling (responsive)
- `sample_product.json` — example product JSON for local testing in browser (optional)
- `README.md` — this file

---

## Setup (VS Code + Shopify CLI)
1. Install prerequisites:
   - VS Code
   - Node.js (for Shopify CLI if necessary)
   - Shopify CLI (follow Shopify's official guide for installation)
   - A Shopify dev store (or your store with development theme access)

2. Add files to your theme
   - Copy `sections/product-subscription.liquid` to your theme's `sections/` folder.
   - Copy `assets/product-subscription.js` and `assets/product-subscription.css` to your theme's `assets/` folder.

3. Include the section in your product template
   - Open `templates/product.liquid` (or `templates/product.json` / `sections/main-product.liquid` depending on your theme).
   - Replace the product main content or include this section by adding:
     ```
     {% section 'product-subscription' %}
     ```
   - If your theme uses JSON templates (Online Store 2.0), you can add this section using the theme editor or add it to `templates/product.json` as a section.

4. Metafields (what to add in Shopify Admin)
   - Namespace: `subscription`
   - Suggested metafield keys for each product:
     - `single_includes` (type: multi-line text or JSON): newline-separated bullets or HTML.
     - `double_includes`
     - `single_delivery_frequency` (e.g., "Every month")
     - `double_delivery_frequency`
     - `single_benefits` (optional)
     - `double_benefits` (optional)
   - Example values:
     - `single_includes`: `1x 330ml bottle\nFree shipping\nPriority support`
     - `double_includes`: `2x 330ml bottles\nFree shipping\nPriority support`
   - These metafields are read by the section for the "What's Included" box. You can manage metafields in **Settings → Custom data** or per-product in the product admin.

5. Pushing to your dev theme (Shopify CLI)
   - If you're using Shopify CLI v3:
     ```
     shopify theme pull --store your-store.myshopify.com   # fetch current theme locally
     # copy the files into the pulled theme directory
     shopify theme push --store your-store.myshopify.com   # push changed files
     ```
   - Or use `shopify theme dev` to serve a local development theme (fast feedback).

6. Test
   - Open a product page in the theme editor or preview the dev theme.
   - Verify:
     - Gallery updates when you select thumbnails and variants (color/flavor).
     - Purchase mode toggles update selectors and pricing.
     - Flavor swatches reflect available variants.
     - Add-to-cart adds the selected variant(s) and sets a cart property `subscription_type`.

---

## Notes, Limitations & Next Steps
- **Subscriptions:** This module simulates subscription metadata via cart properties. For real recurring billing (subscriptions), integrate with a subscription app like Recharge, Bold Subscriptions, or Shopify's Native Subscriptions. Those apps typically provide APIs/line item properties to create subscription rules; adapt the `addToCart` logic accordingly.
- **Assets:** Replace the placeholder swatch visuals with your brand images as needed (`assets/`).
- **Formatting & Localization:** Money formatting uses the store currency. If your theme uses special money format helpers, you can replace the JS formatMoney helper with your theme's helper.
- **Accessibility:** Basic ARIA roles and labels are included; please expand to match your accessibility standards.

---

## Support
If you'd like, I can:
- Convert this into a full theme template (product.json + section registration) for Shopify Online Store 2.0.
- Integrate with a specific subscription provider (if you tell me which one).
- Add unit tests for the JS or generate Storybook previews.

Enjoy — drop your dev store link if you'd like me to help wire it up further.
