# Little Genius Marketplace

A 160-product Amazon affiliate storefront for kids, teens and families — 11 departments,
product cards with live Amazon links, search, department filtering and a mobile-first layout.

It is a plain static site: no build step, no dependencies, no server code.

## What's inside

```
index.html                the single page shell (hash routing: #/shop, #/department/stem, ...)
assets/css/style.css      all styling, mobile-first
assets/js/config.js       store settings: affiliate tag, domain, price-check date, contact email
assets/js/catalog.js      all 11 departments and 160 products (ASIN, title, price, rating, image)
assets/js/app.js          routing, rendering, search, filters, affiliate link building
```

## Departments (11)

Baby, Educational, STEM, Building, Gaming, Electronics, Outdoor, Crafts, Books, Clothing, Teens.
The Teens department contains 60 products across six groups: hoodies, Xbox, PlayStation,
Nintendo, handheld and tablets.

Total: 160 products, each with a unique ASIN and an Amazon link.

## Amazon Associates tag

Set in `assets/js/config.js`:

```js
amazonAffiliateTag: "crazdaveaipic-20",
```

Every "Shop Now" button becomes `https://www.amazon.com/dp/<ASIN>?tag=crazdaveaipic-20`.
Change that one line to use a different tracking ID, or leave it empty (`""`) to link without a tag.

## Editing products and prices

Everything lives in `assets/js/catalog.js`. Departments are in `LGM_DEPARTMENTS`, products in
`LGM_PRODUCTS`. Prices and ratings were checked on the date in `config.js` (`priceChecked`) —
update that date whenever you refresh them.

## Publishing on Cloudflare Pages

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Pick the `chubbunny78-design/little-genius-marketplace` repository.
3. Framework preset: **None**. Build command: leave **empty**. Output directory: **`/`**.
4. **Save and Deploy**. Every future push to `main` redeploys automatically.
