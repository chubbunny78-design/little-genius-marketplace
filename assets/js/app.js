/* ============================================================
   Little Genius Marketplace — storefront app
   Plain JavaScript, hash routing, no dependencies.
   ============================================================ */
(function () {
  'use strict';

  var CFG = window.LGM_CONFIG || {};
  var DEPTS = window.LGM_DEPARTMENTS || [];
  var PRODUCTS = (window.LGM_PRODUCTS || []).slice();

  var DEPT_BY_ID = {};
  DEPTS.forEach(function (d) { DEPT_BY_ID[d.id] = d; });
  var BY_ASIN = {};
  PRODUCTS.forEach(function (p) { BY_ASIN[p.asin] = p; });

  var KEYS = {
    tag: 'lgm_affiliate_tag',
    email: 'lgm_contact_email',
    banner: 'lgm_banner_dismissed'
  };

  /* ---------------- storage + links ---------------- */

  var store = {
    get: function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
    set: function (k, v) {
      try { if (v) { localStorage.setItem(k, v); } else { localStorage.removeItem(k); } } catch (e) {}
    }
  };

  function affiliateTag() {
    var saved = store.get(KEYS.tag).trim();
    return saved || String(CFG.amazonAffiliateTag || '').trim();
  }
  function contactEmail() {
    var saved = store.get(KEYS.email).trim();
    return saved || String(CFG.contactEmail || '').trim();
  }
  function priceChecked() {
    return String(CFG.priceChecked || '').trim();
  }
  function amazonUrl(asin) {
    var domain = CFG.amazonDomain || 'www.amazon.com';
    var t = affiliateTag();
    return 'https://' + domain + '/dp/' + asin + (t ? '?tag=' + encodeURIComponent(t) : '');
  }
  function imageUrl(p) {
    if (p.image && /^https:\/\/m\.media-amazon\.com\/images\/I\//.test(p.image)) return p.image;
    return 'https://m.media-amazon.com/images/P/' + p.asin + '.01.LZZZZZZZ.jpg';
  }

  /* ---------------- formatting helpers ---------------- */

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function money(n) { return '$' + Number(n).toFixed(2); }
  function compact(n) {
    if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'K';
    return String(n);
  }
  function deptName(id) { return DEPT_BY_ID[id] ? DEPT_BY_ID[id].name : 'Toys'; }
  function deptEmoji(id) { return DEPT_BY_ID[id] ? DEPT_BY_ID[id].emoji : '✨'; }
  function stars(rating) {
    var pct = Math.max(0, Math.min(100, (Number(rating) / 5) * 100));
    return '<span class="stars" aria-hidden="true"><span class="fill" style="width:' + pct.toFixed(1) + '%"></span></span>';
  }
  function ratingLine(p) {
    return '<div class="rating">' + stars(p.rating) +
      '<span>' + Number(p.rating).toFixed(1) + '</span>' +
      '<span class="rating-count">(' + compact(p.reviews) + ')</span>' +
      '<span class="sr-only">Rated ' + Number(p.rating).toFixed(1) + ' out of 5 on Amazon from ' + p.reviews + ' ratings</span>' +
      '</div>';
  }
  function badgeFor(p) {
    if (p.tag === 'new') return '<span class="card-badge card-badge--new">New</span>';
    if (p.tag === 'featured') return '<span class="card-badge">Featured</span>';
    if (p.reviews >= 20000) return '<span class="card-badge card-badge--deal">Best seller</span>';
    return '';
  }
  function shortDept(id) {
    var n = deptName(id);
    return n.replace('Building & Construction Toys', 'Building').replace('Video Games & Gaming', 'Gaming')
      .replace('Outdoor & Sports Toys', 'Outdoor').replace('Electronics for Kids', 'Electronics')
      .replace('Kids\u2019 Clothing & Accessories', 'Clothing')
      .replace("Kids' Clothing & Accessories", 'Clothing')
      .replace('Books & Learning', 'Books').replace('STEM & Science', 'STEM');
  }

  /* ---------------- catalog helpers ---------------- */

  function deptProducts(id) {
    return PRODUCTS.filter(function (p) { return p.dept === id; });
  }
  function sortProducts(list, sort) {
    var l = list.slice();
    switch (sort) {
      case 'price-asc': l.sort(function (a, b) { return a.price - b.price; }); break;
      case 'price-desc': l.sort(function (a, b) { return b.price - a.price; }); break;
      case 'rating': l.sort(function (a, b) { return b.rating - a.rating || b.reviews - a.reviews; }); break;
      case 'reviews': l.sort(function (a, b) { return b.reviews - a.reviews; }); break;
      case 'new': l.sort(function (a, b) {
        var an = a.tag === 'new' ? 1 : 0, bn = b.tag === 'new' ? 1 : 0;
        return bn - an || b.reviews - a.reviews;
      }); break;
      default: l.sort(function (a, b) {
        var af = a.tag === 'featured' ? 1 : 0, bf = b.tag === 'featured' ? 1 : 0;
        return bf - af || b.reviews - a.reviews;
      });
    }
    return l;
  }
  function priceInBand(p, band) {
    if (!band || band === 'all') return true;
    if (band === 'under15') return p.price < 15;
    if (band === '15to30') return p.price >= 15 && p.price < 30;
    if (band === '30to60') return p.price >= 30 && p.price < 60;
    if (band === 'over60') return p.price >= 60;
    return true;
  }
  function searchProducts(q) {
    var terms = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    var scored = [];
    PRODUCTS.forEach(function (p) {
      var title = p.title.toLowerCase();
      var hay = (p.title + ' ' + p.brand + ' ' + p.blurb + ' ' + deptName(p.dept) + ' ' + (p.bullets || []).join(' ')).toLowerCase();
      var score = 0;
      terms.forEach(function (t) {
        if (title.indexOf(t) !== -1) score += 6;
        else if (hay.indexOf(t) !== -1) score += 2;
        if (p.brand.toLowerCase().indexOf(t) !== -1) score += 3;
      });
      if (score > 0) scored.push({ p: p, score: score });
    });
    scored.sort(function (a, b) { return b.score - a.score || b.p.reviews - a.p.reviews; });
    return scored.map(function (x) { return x.p; });
  }

  /* ---------------- small components ---------------- */

  function productCard(p) {
    var href = '#/product/' + p.asin;
    return '' +
      '<article class="card">' +
        '<a class="card-media" href="' + href + '" aria-label="' + esc(p.title) + '">' +
          badgeFor(p) +
          (p.esrb ? '<span class="card-age">ESRB ' + esc(p.esrb) + '</span>' : '') +
          '<img src="' + esc(imageUrl(p)) + '" alt="' + esc(p.title) + '" loading="lazy" width="500" height="500">' +
        '</a>' +
        '<div class="card-body">' +
          '<span class="card-brand">' + esc(p.brand) + '</span>' +
          '<h3 class="card-title"><a href="' + href + '">' + esc(p.title) + '</a></h3>' +
          ratingLine(p) +
          (p.systems ? '<p class="systems-line">Works with ' + esc(p.systems) + '</p>' : '') +
          '<div class="price-row">' +
            '<span class="price">' + money(p.price) + '</span>' +
            '<span class="price-note">on Amazon</span>' +
          '</div>' +
          '<a class="btn-shop" href="' + esc(amazonUrl(p.asin)) + '" target="_blank" rel="sponsored nofollow noopener">' +
            'Shop Now' +
            '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M13.3 4.6L20 11.3l-6.7 6.7-1.3-1.3 4.4-4.4H4v-1.9h12.4L12 5.9z"/></svg>' +
          '</a>' +
        '</div>' +
      '</article>';
  }
  function cardGrid(list, wide) {
    return '<div class="p-grid' + (wide ? ' p-grid--wide' : '') + '">' + list.map(productCard).join('') + '</div>';
  }
  function rail(list) {
    return '<div class="rail">' + list.map(productCard).join('') + '</div>';
  }
  function sectionHead(eyebrow, title, sub, moreHref, moreLabel) {
    return '<div class="section-head">' +
      '<div>' +
        (eyebrow ? '<p class="section-eyebrow">' + esc(eyebrow) + '</p>' : '') +
        '<h2 class="section-title">' + esc(title) + '</h2>' +
        (sub ? '<p class="section-sub">' + esc(sub) + '</p>' : '') +
      '</div>' +
      (moreHref ? '<a class="link-more" href="' + moreHref + '">' + esc(moreLabel || 'See all') + ' →</a>' : '') +
      '</div>';
  }
  function deptTile(d) {
    var list = deptProducts(d.id);
    var img = list[0] ? imageUrl(list[0]) : '';
    return '<a class="dept-tile dept-tile--' + d.id + '" href="#/department/' + d.id + '">' +
      '<span class="dt-emoji" aria-hidden="true">' + d.emoji + '</span>' +
      '<span><span class="dt-name">' + esc(shortDept(d.id)) + '</span>' +
      '<span class="dt-count">' + list.length + ' picks</span></span>' +
      '<img class="dt-img" src="' + esc(img) + '" alt="" loading="lazy" width="96" height="96" aria-hidden="true">' +
      '<span class="dt-arrow" aria-hidden="true">→</span>' +
      '</a>';
  }
  function crumbs(items) {
    return '<nav class="crumbs" aria-label="Breadcrumb">' + items.map(function (it, i) {
      var part = it.href ? '<a href="' + it.href + '">' + esc(it.label) + '</a>' : '<span aria-current="page">' + esc(it.label) + '</span>';
      return (i ? '<span class="sep" aria-hidden="true">/</span>' : '') + part;
    }).join('') + '</nav>';
  }
  function sortSelect(current, extra) {
    var opts = [
      ['', 'Our pick'],
      ['reviews', 'Best sellers'],
      ['rating', 'Top rated'],
      ['price-asc', 'Price: low to high'],
      ['price-desc', 'Price: high to low'],
      ['new', 'New arrivals']
    ];
    return '<label class="field">Sort' +
      '<select data-sort>' + opts.map(function (o) {
        return '<option value="' + o[0] + '"' + ((current || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></label>' + (extra || '');
  }

  /* ---------------- home ---------------- */

  function viewHome() {
    var featured = PRODUCTS.filter(function (p) { return p.tag === 'featured'; });
    var best = sortProducts(PRODUCTS, 'reviews').slice(0, 10);
    var fresh = PRODUCTS.filter(function (p) { return p.tag === 'new'; });
    var budget = PRODUCTS.filter(function (p) { return p.price < 25; });
    budget = sortProducts(budget, 'reviews').slice(0, 10);
    var little = sortProducts(PRODUCTS.filter(function (p) { return ['baby', 'educational', 'books'].indexOf(p.dept) !== -1; }), 'rating').slice(0, 10);
    var bigKids = sortProducts(PRODUCTS.filter(function (p) { return ['stem', 'building', 'gaming'].indexOf(p.dept) !== -1; }), 'rating').slice(0, 10);
    var teenPicks = sortProducts(PRODUCTS.filter(function (p) { return p.dept === 'teens'; }), 'rating').slice(0, 10);
    var teenGroups = (DEPT_BY_ID.teens && DEPT_BY_ID.teens.groups) || [];

    var heroPicks = ['B00NHQF6MG', 'B07B6ZN7P8', 'B000CBSNRY'].map(function (a) { return BY_ASIN[a]; }).filter(Boolean);
    while (heroPicks.length < 3 && featured[heroPicks.length]) heroPicks.push(featured[heroPicks.length]);

    var heroCards = heroPicks.slice(0, 3).map(function (p, i) {
      return '<a class="float-card fc-' + (i + 1) + '" href="#/product/' + p.asin + '">' +
        '<img src="' + esc(imageUrl(p)) + '" alt="' + esc(p.title) + '" width="220" height="220" ' + (i ? 'loading="lazy"' : '') + '>' +
        '<span class="fc-name">' + esc(p.title.length > 46 ? p.title.slice(0, 46) + '…' : p.title) + '</span>' +
        '<span class="fc-price">' + money(p.price) + '</span>' +
        '</a>';
    }).join('');

    return '' +
      '<section class="hero">' +
        '<div class="wrap">' +
          '<div class="hero-grid">' +
            '<div class="hero-copy">' +
              '<span class="kicker"><span class="dot" aria-hidden="true"></span>160 hand-picked favorites</span>' +
              '<h1>Big Fun.<br><span class="hl">Bright Futures.</span></h1>' +
              '<p class="lede">The toys, books, gear and clothes that kids actually come back to — chosen one by one, priced on Amazon, and ready to open in a single tap.</p>' +
              '<div class="hero-cta">' +
                '<a class="btn" href="#/departments">Shop departments</a>' +
                '<a class="btn btn-ghost" href="#/shop?sort=reviews">See best sellers</a>' +
              '</div>' +
              '<div class="hero-trust">' +
                '<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6 16.4l-4-4 1.4-1.4 2.6 2.6 6.9-6.9 1.4 1.4z"/></svg>Real Amazon listings</span>' +
                '<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6 16.4l-4-4 1.4-1.4 2.6 2.6 6.9-6.9 1.4 1.4z"/></svg>Prices checked ' + esc(priceChecked() || 'on Amazon') + '</span>' +
                '<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6 16.4l-4-4 1.4-1.4 2.6 2.6 6.9-6.9 1.4 1.4z"/></svg>Checkout on Amazon</span>' +
              '</div>' +
            '</div>' +
            '<div class="hero-art" aria-label="Featured picks">' +
              '<span class="blob blob-1" aria-hidden="true"></span>' +
              '<span class="blob blob-2" aria-hidden="true"></span>' +
              '<span class="blob blob-3" aria-hidden="true"></span>' +
              '<span class="spark sp-1" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z"/></svg></span>' +
              '<span class="spark sp-2" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z"/></svg></span>' +
              '<span class="spark sp-3" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z"/></svg></span>' +
              heroCards +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="section wrap">' +
        sectionHead('Shop by department', 'Eleven departments, one happy cart', 'Every shelf is stocked with ten real Amazon products we would happily hand to a friend.', '#/departments', 'All departments') +
        '<div class="dept-grid">' + DEPTS.map(deptTile).join('') + '</div>' +
      '</section>' +

      '<section class="section wrap">' +
        sectionHead('Featured this week', 'The picks we keep recommending', 'The products that come up most when friends ask what to buy.', '#/shop', 'Shop all 160') +
        rail(featured) +
      '</section>' +

      '<section class="section wrap">' +
        sectionHead('Best sellers', 'Most-loved on Amazon', 'Ranked by the review counts on their Amazon listings.', '#/shop?sort=reviews', 'All best sellers') +
        rail(best) +
      '</section>' +

      '<section class="section wrap">' +
        sectionHead('New arrivals', 'Just added to our shelves', 'Fresh releases and fresh finds from the brands kids follow.', '#/shop?sort=new', 'See what is new') +
        rail(fresh) +
      '</section>' +

      '<section class="section wrap">' +
        sectionHead('Budget heroes', 'Brilliant gifts under $25', 'Small prices, big play value — sorted by how many families already love them.', '#/shop?price=under15', 'Shop under $15') +
        rail(budget) +
      '</section>' +

      '<section class="section wrap">' +
        sectionHead('For teens', 'Ages 10 to 17', 'Hoodies, consoles, handhelds and tablets — the shelf for older kids.', '#/department/teens', 'Explore teen picks') +
        (teenGroups.length ? '<div class="toolbar">' + teenGroups.map(function (g) { return '<a class="pill" href="#/department/teens?group=' + g.id + '">' + esc(g.name) + '</a>'; }).join('') + '</div>' : '') +
        rail(teenPicks) +
      '</section>' +

      '<section class="section wrap">' +
        sectionHead('For little learners', 'Ages 0 to 4', 'Baby gear, first words and board books for the smallest shoppers.', '#/department/educational', 'Explore learning toys') +
        rail(little) +
      '</section>' +

      '<section class="section wrap">' +
        sectionHead('For big kids', 'Ages 5 and up', 'Science kits, big builds and family game nights.', '#/department/stem', 'Explore big-kid picks') +
        rail(bigKids) +
      '</section>' +

      '<section class="section wrap">' +
        '<div class="trust-strip">' +
          '<div class="contact-card"><h2>Real products only</h2><p>Every pick is a live Amazon listing with its own photo, name and rating — no invented items, no filler.</p></div>' +
          '<div class="contact-card"><h2>Prices read from Amazon</h2><p>Prices and ratings were checked on ' + esc(priceChecked() || 'Amazon') + '. Amazon always shows the price you actually pay.</p></div>' +
          '<div class="contact-card"><h2>You check out on Amazon</h2><p>We keep no stock and ship nothing. Shop Now opens the product page, and Amazon handles payment, delivery and returns.</p></div>' +
        '</div>' +
      '</section>';
  }

  /* ---------------- departments ---------------- */

  function viewDepartments() {
    return '<div class="wrap pad">' +
      '<header class="page-head">' +
        crumbs([{ label: 'Home', href: '#/' }, { label: 'Departments' }]) +
        '<h1 class="page-title">Shop by department</h1>' +
        '<p class="page-lede">Eleven shelves, ten picks in every category, all real Amazon products. Tap a department to browse it, or search the whole store from the bar above.</p>' +
      '</header>' +
      '<div class="dept-grid" style="margin-top:22px">' + DEPTS.map(deptTile).join('') + '</div>' +
      '<section class="section">' +
        sectionHead('Not sure where to start?', 'Browse the whole store', 'Every product in one place, filterable by department, price and rating.', '#/shop', 'Open the full catalog') +
      '</section>' +
      '</div>';
  }

  function viewDepartment(id, params) {
    var d = DEPT_BY_ID[id];
    if (!d) return viewNotFound();
    var sort = params.get('sort') || '';
    var band = params.get('price') || 'all';
    var group = params.get('group') || '';
    var groups = d.groups || [];
    var groupName = '';
    groups.forEach(function (g) { if (g.id === group) groupName = g.name; });
    var list = deptProducts(id).filter(function (p) { return priceInBand(p, band); });
    if (group) list = list.filter(function (p) { return p.group === group; });
    list = sortProducts(list, sort);

    var bands = [['all', 'All prices'], ['under15', 'Under $15'], ['15to30', '$15 – $30'], ['30to60', '$30 – $60'], ['over60', '$60+']];
    var bandLinks = bands.map(function (b) {
      var q = new URLSearchParams();
      if (group) q.set('group', group);
      if (sort) q.set('sort', sort);
      if (b[0] !== 'all') q.set('price', b[0]);
      var qs = q.toString();
      return '<a class="pill" href="#/department/' + id + (qs ? '?' + qs : '') + '"' +
        (band === b[0] ? ' aria-current="page"' : '') + '>' + esc(b[1]) + '</a>';
    }).join('');

    var groupLinks = groups.length ? groups.map(function (g) {
      var q = new URLSearchParams();
      q.set('group', g.id);
      if (sort) q.set('sort', sort);
      return '<a class="pill" href="#/department/' + id + '?' + q.toString() + '"' + (group === g.id ? ' aria-current="page"' : '') + '>' + esc(g.name) + '</a>';
    }).join('') : '';

    var others = DEPTS.filter(function (x) { return x.id !== id; });

    return '<div class="wrap pad">' +
      '<header class="page-head">' +
        crumbs([{ label: 'Home', href: '#/' }, { label: 'Departments', href: '#/departments' }, { label: d.name }]) +
        '<h1 class="page-title"><span aria-hidden="true">' + d.emoji + '</span> ' + esc(d.name) + '</h1>' +
        '<p class="page-lede">' + esc(d.lede) + '</p>' +
      '</header>' +
      (groupLinks ? '<div class="toolbar">' + groupLinks + '</div>' : '') +
      '<div class="toolbar">' +
        bandLinks +
        sortSelect(sort) +
      '</div>' +
      '<p class="result-count"><strong>' + list.length + '</strong> ' + (list.length === 1 ? 'pick' : 'picks') +
        (groupName ? ' in ' + esc(groupName) : '') + (band !== 'all' ? ' in this price range' : '') + ' · prices checked ' + esc(priceChecked() || 'on Amazon') + '</p>' +
      (list.length ? cardGrid(list) :
        '<div class="empty"><span class="em-emoji" aria-hidden="true">🔍</span><h2>Nothing in that price range</h2>' +
        '<p>Try a different price band to see the rest of this department.</p><a class="btn btn-grape" href="#/department/' + id + '">Show all prices</a></div>') +
      '<section class="section">' +
        sectionHead('Keep exploring', 'Other departments', '', '#/departments', 'All eleven') +
        '<div class="dept-grid">' + others.slice(0, 5).map(deptTile).join('') + '</div>' +
      '</section>' +
      '</div>';
  }

  /* ---------------- shop ---------------- */

  function viewShop(params) {
    var dept = params.get('dept') || '';
    var sort = params.get('sort') || '';
    var band = params.get('price') || 'all';

    var list = PRODUCTS.slice();
    if (dept && DEPT_BY_ID[dept]) list = list.filter(function (p) { return p.dept === dept; });
    list = list.filter(function (p) { return priceInBand(p, band); });
    list = sortProducts(list, sort);

    var deptLinks = '<a class="pill" href="#/shop' + queryStr({ sort: sort, price: band }) + '"' +
      (dept ? '' : ' aria-current="page"') + '>All departments</a>' +
      DEPTS.map(function (d) {
        return '<a class="pill" href="#/shop' + queryStr({ dept: d.id, sort: sort, price: band }) + '"' +
          (dept === d.id ? ' aria-current="page"' : '') + '>' + esc(shortDept(d.id)) + '</a>';
      }).join('');

    var bands = [['all', 'Any price'], ['under15', 'Under $15'], ['15to30', '$15 – $30'], ['30to60', '$30 – $60'], ['over60', '$60+']];
    var bandLinks = bands.map(function (b) {
      return '<a class="pill" href="#/shop' + queryStr({ dept: dept, sort: sort, price: b[0] === 'all' ? '' : b[0] }) + '"' +
        (band === b[0] ? ' aria-current="page"' : '') + '>' + esc(b[1]) + '</a>';
    }).join('');

    return '<div class="wrap pad">' +
      '<header class="page-head">' +
        crumbs([{ label: 'Home', href: '#/' }, { label: 'Shop all' }]) +
        '<h1 class="page-title">' + (dept ? esc(deptName(dept)) : 'Shop all 160 picks') + '</h1>' +
        '<p class="page-lede">' + (dept ? esc(DEPT_BY_ID[dept].lede) : 'Every department in one place. Filter by department or price, then sort by what matters to you.') + '</p>' +
      '</header>' +
      '<div class="toolbar">' + deptLinks + '</div>' +
      '<div class="toolbar">' + bandLinks + sortSelect(sort) + '</div>' +
      '<p class="result-count"><strong>' + list.length + '</strong> ' + (list.length === 1 ? 'product' : 'products') +
        ' · prices checked ' + esc(priceChecked() || 'on Amazon') + '</p>' +
      (list.length ? cardGrid(list) :
        '<div class="empty"><span class="em-emoji" aria-hidden="true">🧩</span><h2>No matches with those filters</h2>' +
        '<p>Try another department or a wider price range.</p><a class="btn btn-grape" href="#/shop">Reset filters</a></div>') +
      '</div>';
  }

  function queryStr(obj) {
    var q = new URLSearchParams();
    Object.keys(obj).forEach(function (k) { if (obj[k]) q.set(k, obj[k]); });
    var s = q.toString();
    return s ? '?' + s : '';
  }

  /* ---------------- search ---------------- */

  function viewSearch(params) {
    var q = params.get('q') || '';
    var dept = params.get('dept') || '';
    var results = q ? searchProducts(q) : [];
    if (dept) results = results.filter(function (p) { return p.dept === dept; });

    var deptLinks = '';
    if (q) {
      deptLinks = '<a class="pill" href="#/search' + queryStr({ q: q }) + '"' + (dept ? '' : ' aria-current="page"') + '>All results</a>' +
        DEPTS.filter(function (d) {
          return searchProducts(q).some(function (p) { return p.dept === d.id; });
        }).map(function (d) {
          return '<a class="pill" href="#/search' + queryStr({ q: q, dept: d.id }) + '"' +
            (dept === d.id ? ' aria-current="page"' : '') + '>' + esc(shortDept(d.id)) + '</a>';
        }).join('');
    }

    return '<div class="wrap pad">' +
      '<header class="page-head">' +
        crumbs([{ label: 'Home', href: '#/' }, { label: 'Search' }]) +
        '<h1 class="page-title">Search the shelves</h1>' +
        '<p class="page-lede">Type a brand, a console, a toy or an age idea — we will look through all 160 picks.</p>' +
      '</header>' +
      '<form class="search search--page" id="pageSearch" role="search" autocomplete="off" style="margin:18px 0 6px;max-width:620px">' +
        '<label class="sr-only" for="qPage">Search products</label>' +
        '<svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 3a7.5 7.5 0 105.3 12.8l4.7 4.7 1.4-1.4-4.7-4.7A7.5 7.5 0 0010.5 3zm0 2a5.5 5.5 0 110 11 5.5 5.5 0 010-11z"/></svg>' +
        '<input id="qPage" name="q" type="search" value="' + esc(q) + '" placeholder="LEGO, Magna-Tiles, Crayola, phonics…" enterkeyhint="search">' +
        '<button class="search-go" type="submit">Search</button>' +
      '</form>' +
      (q ? '<p class="result-count"><strong>' + results.length + '</strong> ' + (results.length === 1 ? 'result' : 'results') + ' for “' + esc(q) + '”</p>' : '') +
      (deptLinks ? '<div class="toolbar">' + deptLinks + '</div>' : '') +
      (q ?
        (results.length ? cardGrid(results) :
          '<div class="empty"><span class="em-emoji" aria-hidden="true">🔎</span><h2>No matches yet</h2>' +
          '<p>Try a shorter word, a brand name, or browse a department instead.</p>' +
          '<a class="btn btn-grape" href="#/departments">Browse departments</a></div>') :
        '<div class="notice" style="margin-top:16px">' +
          '<p style="margin:0 0 10px"><strong>Popular searches</strong></p>' +
          ['LEGO', 'Magna-Tiles', 'LeapFrog', 'Crayola', 'science kit', 'Nintendo Switch', 'Xbox controller', 'PlayStation 5', 'hoodie', 'tablet', 'Melissa & Doug', 'board book', 'scooter', 'Play-Doh']
            .map(function (t) { return '<a class="pill" href="#/search?q=' + encodeURIComponent(t) + '" style="margin:0 6px 6px 0">' + esc(t) + '</a>'; }).join('') +
        '</div>') +
      '</div>';
  }

  /* ---------------- product ---------------- */

  function viewProduct(asin) {
    var p = BY_ASIN[asin];
    if (!p) return viewNotFound();
    var d = DEPT_BY_ID[p.dept];
    var bullets = (p.bullets || []).slice(0, 4);
    var related = deptProducts(p.dept).filter(function (x) { return x.asin !== p.asin; })
      .sort(function (a, b) { return b.reviews - a.reviews; }).slice(0, 4);
    var alsoLike = PRODUCTS.filter(function (x) { return x.dept !== p.dept && x.price <= p.price + 10 && x.rating >= 4.6; })
      .sort(function (a, b) { return b.reviews - a.reviews; }).slice(0, 4);
    var checked = priceChecked();

    return '<div class="wrap">' +
      '<div class="pad" style="padding-bottom:0">' +
        crumbs([{ label: 'Home', href: '#/' }, { label: shortDept(p.dept), href: '#/department/' + p.dept }, { label: p.title }]) +
      '</div>' +
      '<div class="product">' +
        '<div class="product-media">' +
          '<div class="pm-badges">' + badgeFor(p) + '</div>' +
          '<img src="' + esc(imageUrl(p)) + '" alt="' + esc(p.title) + '" width="800" height="800">' +
          (checked ? '<span class="pm-note">Photo &amp; price from Amazon</span>' : '') +
        '</div>' +
        '<div class="product-info">' +
          '<span class="product-brand">' + esc(p.brand) + '</span>' +
          '<h1 class="product-title">' + esc(p.title) + '</h1>' +
          '<div class="product-rating">' + stars(p.rating) +
            '<span>' + Number(p.rating).toFixed(1) + ' out of 5 on Amazon</span>' +
            '<span>' + p.reviews.toLocaleString('en-US') + ' ratings</span>' +
          '</div>' +
          (p.esrb || p.systems ? '<div class="product-specs">' +
            (p.esrb ? '<span class="chip chip-age">Age rating: <strong>ESRB ' + esc(p.esrb) + '</strong></span>' : '') +
            (p.systems ? '<span class="chip">Works with: <strong>' + esc(p.systems) + '</strong></span>' : '') +
          '</div>' : '') +
          '<div class="price-block">' +
            '<span class="price">' + money(p.price) + '</span>' +
            '<span class="price-note">Amazon price' + (checked ? ' checked ' + esc(checked) : '') + '</span>' +
          '</div>' +
          '<p class="price-fine">Amazon sets the final price, taxes and delivery — it can change at any time. You will always see the current price before you buy.</p>' +
          '<div class="product-actions">' +
            '<a class="btn" href="' + esc(amazonUrl(p.asin)) + '" target="_blank" rel="sponsored nofollow noopener">' +
              'Shop Now on Amazon' +
              '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:18px;height:18px;fill:currentColor"><path d="M13.3 4.6L20 11.3l-6.7 6.7-1.3-1.3 4.4-4.4H4v-1.9h12.4L12 5.9z"/></svg>' +
            '</a>' +
            '<button class="btn btn-ghost" type="button" data-copy-link="' + esc(amazonUrl(p.asin)) + '">Copy affiliate link</button>' +
          '</div>' +
          '<p class="aff-note">Affiliate link. As an Amazon Associate we earn from qualifying purchases — at no extra cost to you.</p>' +
          '<div class="product-meta">' +
            '<a class="chip" href="#/department/' + p.dept + '"><span aria-hidden="true">' + d.emoji + '</span> <strong>' + esc(d.name) + '</strong></a>' +
            '<span class="chip">Rated <strong>' + Number(p.rating).toFixed(1) + '★</strong></span>' +
            '<span class="chip"><strong>' + compact(p.reviews) + '</strong> ratings</span>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="product-panels">' +
        '<section class="panel">' +
          '<h2>Why it made our shelf</h2>' +
          '<p style="font-weight:700;color:var(--ink-soft);margin:0 0 14px">' + esc(p.blurb) + '</p>' +
          (bullets.length ? '<ul class="bullets">' + bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' : '') +
          '<div class="seller-note">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 6.4 6.9.5-5.3 4.5 1.6 6.7L12 16.6 6.2 20.1l1.6-6.7L2.5 8.9l6.9-.5z"/></svg>' +
            '<p>Feature details above are taken from this product’s own Amazon listing.</p>' +
          '</div>' +
        '</section>' +
        '<section class="panel">' +
          '<h2>Good to know</h2>' +
          '<ul class="bullets">' +
            '<li>Sold and shipped by Amazon or the seller shown on the Amazon page.</li>' +
            '<li>Returns, warranty and support are handled under Amazon’s policies.</li>' +
            '<li>We keep no stock and never take payment — the order is between you and Amazon.</li>' +
            '<li>Prices and availability were checked ' + esc(checked || 'recently') + ' and can change.</li>' +
          '</ul>' +
        '</section>' +
      '</div>' +

      (related.length ?
        '<section class="section">' + sectionHead('More from this department', 'You may also like', '', '#/department/' + p.dept, 'See the whole shelf') + rail(related) + '</section>' : '') +
      (alsoLike.length ?
        '<section class="section">' + sectionHead('Shoppers also open', 'Around the same price', 'Other departments, similar budget.', '#/shop', 'Shop all') + rail(alsoLike) + '</section>' : '') +
      '</div>';
  }

  /* ---------------- static pages ---------------- */

  function viewAbout() {
    var who = CFG.ownerName || 'the Little Genius team';
    return '<div class="wrap pad"><div class="prose">' +
      crumbs([{ label: 'Home', href: '#/' }, { label: 'About us' }]) +
      '<h1>Big fun, chosen by hand.</h1>' +
      '<p class="page-lede">Little Genius Marketplace is a small storefront with one job: point parents, grandparents and gift-givers at kids’ products that are genuinely worth the money.</p>' +

      '<h2>Why this store exists</h2>' +
      '<p>Shopping for a child online is noisy. Every listing promises “educational”, every box shouts “best gift ever”, and it is hard to tell which of the ten nearly identical options a four-year-old will actually keep playing with. So we built the shelf we wanted: eleven clear departments, ten picks in every category, and a plain explanation of why every item is there.</p>' +

      '<h2>How the catalog is chosen</h2>' +
      '<ul>' +
        '<li>Every product is a real, currently listed Amazon item — no made-up names, no placeholder photos.</li>' +
        '<li>Picks need strong, long-running customer ratings and a clear purpose: a first word book, a first build, a first scooter.</li>' +
        '<li>Departments stay deliberately small and balanced, so a shelf is browsable rather than endless.</li>' +
        '<li>The descriptions come from the product’s own listing features, and prices are shown as checked on the date printed beside them.</li>' +
      '</ul>' +

      '<h2>How the store makes money</h2>' +
      '<p>Little Genius Marketplace is a participant in the Amazon Services LLC Associates Program. When you tap a Shop Now button and buy on Amazon, we may earn a small commission. It costs you nothing extra, and it is the only way this site is funded — no ads, no sponsored placements, no paid reviews.</p>' +
      '<div class="callout"><p>We do not hold inventory, take payment, ship orders or handle returns. Amazon does all of that, under Amazon’s prices and policies.</p></div>' +

      '<h2>What we will not do</h2>' +
      '<p>We will not invent a product, a price or a review. If a listing stops being available, the honest fix is to take it off our shelf — and that is what we do.</p>' +
      '<p>Questions, corrections or a product you think belongs here? <a href="#/contact">Write to us</a> — ' + esc(who) + ' reads every message.</p>' +
      '</div></div>';
  }

  function viewContact() {
    var email = contactEmail();
    return '<div class="wrap pad"><div class="prose">' +
      crumbs([{ label: 'Home', href: '#/' }, { label: 'Contact' }]) +
      '<h1>Say hello</h1>' +
      '<p class="page-lede">Found a broken link, spotted a price that moved, or have a product we should look at? Tell us — we read everything.</p>' +
      '<div class="contact-cards">' +
        '<div class="contact-card"><h2>Store questions</h2><p>' +
          (email ? 'Email <a href="mailto:' + esc(email) + '">' + esc(email) + '</a> and we will reply as soon as we can.' :
            'This store has not set a contact email yet. The owner can add one on the <a href="#/affiliate-setup">store setup</a> page.') +
        '</p></div>' +
        '<div class="contact-card"><h2>Orders and delivery</h2><p>We never take payment or ship anything, so order, delivery and return questions are handled by <a href="https://www.amazon.com/gp/help/customer/display.html" target="_blank" rel="noopener">Amazon Customer Service</a>.</p></div>' +
        '<div class="contact-card"><h2>Report a listing</h2><p>The fastest way to help is to send the product name and what looks wrong — a missing page, a photo that does not match, or a price that has changed.</p></div>' +
      '</div>' +
      '<h2>Send a message</h2>' +
      '<form class="form-grid" id="contactForm">' +
        '<div><label for="cName">Your name</label><input id="cName" name="name" type="text" autocomplete="name" required></div>' +
        '<div><label for="cEmail">Your email</label><input id="cEmail" name="email" type="email" autocomplete="email" required></div>' +
        '<div><label for="cMessage">Message</label><textarea id="cMessage" name="message" required></textarea></div>' +
        '<div><button class="btn btn-grape" type="submit">Send message</button></div>' +
        '<p class="form-note" id="contactStatus">Your message opens in your own email app, ready to send. We do not run a booking system or store your details on this site.</p>' +
      '</form>' +
      '</div></div>';
  }

  function viewDisclosure() {
    var checked = priceChecked() || 'the date shown with each price';
    return '<div class="wrap pad"><div class="prose">' +
      crumbs([{ label: 'Home', href: '#/' }, { label: 'Affiliate disclosure' }]) +
      '<h1>Affiliate disclosure</h1>' +
      '<p class="page-lede">The short version: our Shop Now buttons are Amazon affiliate links, and we may earn a commission when you buy. It never changes what you pay.</p>' +
      '<div class="callout"><p><strong>As an Amazon Associate, Little Genius Marketplace earns from qualifying purchases.</strong></p></div>' +
      '<h2>The formal part</h2>' +
      '<p>Little Genius Marketplace is a participant in the Amazon Services LLC Associates Program, an affiliate advertising program designed to provide a means for sites to earn advertising fees by advertising and linking to Amazon.com.</p>' +
      '<h2>What that means for you</h2>' +
      '<ul>' +
        '<li>Every “Shop Now” button and product link opens the matching product page on Amazon, carrying our affiliate tag.</li>' +
        '<li>If you buy something after following one of those links, Amazon may pay us a small percentage of the purchase price.</li>' +
        '<li>The commission comes out of Amazon’s margin, not your pocket — you pay exactly the price Amazon shows you.</li>' +
        '<li>If an affiliate tag is not configured, the links still open the correct Amazon product pages; we simply earn nothing.</li>' +
      '</ul>' +
      '<h2>Prices and availability</h2>' +
      '<p>Prices, ratings, review counts and availability were read from the Amazon listings on ' + esc(checked) + '. Amazon prices change often, so the price at checkout is always the one that applies. We do not claim to keep this page in step with every change.</p>' +
      '<h2>Independence</h2>' +
      '<p>Product choices are ours. We do not accept payment for placement, and we do not publish sponsored reviews. Any product that stops being available is removed rather than replaced with an invented item.</p>' +
      '</div></div>';
  }

  function viewPrivacy() {
    return '<div class="wrap pad"><div class="prose">' +
      crumbs([{ label: 'Home', href: '#/' }, { label: 'Privacy policy' }]) +
      '<h1>Privacy policy</h1>' +
      '<p class="page-lede">We built this store to be simple on purpose: no accounts, no cart, no payment, and no tracking of our own.</p>' +
      '<h2>What we do not collect</h2>' +
      '<ul>' +
        '<li>No accounts, passwords or profiles.</li>' +
        '<li>No shopping cart, checkout, addresses or payment details.</li>' +
        '<li>No newsletter sign-ups and no marketing emails.</li>' +
        '<li>No advertising or analytics scripts of our own.</li>' +
      '</ul>' +
      '<h2>What stays in your browser</h2>' +
      '<p>If you use the <a href="#/affiliate-setup">store setup</a> page, your Amazon affiliate tag and contact email are saved in your browser’s local storage, and a small flag remembers whether you dismissed the setup banner. That information never leaves your device, and clearing your browser storage removes it.</p>' +
      '<h2>Other services</h2>' +
      '<p>The site loads fonts from Google Fonts and product photos from Amazon’s image servers, and Shop Now buttons take you to Amazon.com. Those services receive the ordinary information any web request sends, including your IP address, under their own privacy policies. Amazon’s policy applies once you are on Amazon.</p>' +
      '<h2>Children’s privacy</h2>' +
      '<p>This store is written for adults shopping for children. We do not knowingly collect personal information from children, and there is nothing on this site for a child to sign up to.</p>' +
      '<h2>Your choices and contact</h2>' +
      '<p>Because we keep no server-side record of visitors, there is no profile to delete. To ask a question about this policy, use the <a href="#/contact">contact page</a>.</p>' +
      '</div></div>';
  }

  function viewTerms() {
    return '<div class="wrap pad"><div class="prose">' +
      crumbs([{ label: 'Home', href: '#/' }, { label: 'Terms & conditions' }]) +
      '<h1>Terms &amp; conditions</h1>' +
      '<p class="page-lede">A plain-language summary of how this store works, so there are no surprises.</p>' +
      '<h2>What this site is</h2>' +
      '<p>Little Genius Marketplace is an informational catalog of children’s products sold on Amazon.com. We are not the seller. Nothing on this site is an offer to sell, and no contract is formed between you and us.</p>' +
      '<h2>Prices and availability</h2>' +
      '<p>Prices, ratings, review counts and availability are read from Amazon listings and shown as checked on the date printed beside them. Amazon can change all of this at any time, and the Amazon product page is the authoritative source. If a product is no longer available, we remove it.</p>' +
      '<h2>Product information and images</h2>' +
      '<p>Product names, photos and feature details belong to their respective owners and come from the Amazon listings. We describe products in our own words, but specifications and safety information should always be confirmed on the Amazon page and the manufacturer’s instructions before purchase.</p>' +
      '<h2>Affiliate links</h2>' +
      '<p>Outbound product links are Amazon affiliate links, as described in our <a href="#/affiliate-disclosure">affiliate disclosure</a>. Amazon handles payment, shipping, returns, warranty and customer service for any purchase.</p>' +
      '<h2>Acceptable use</h2>' +
      '<ul>' +
        '<li>Use the site for personal, non-commercial browsing.</li>' +
        '<li>Do not attempt to disrupt the site or misuse its links.</li>' +
        '<li>Do not scrape or republish the catalog as your own.</li>' +
      '</ul>' +
      '<h2>Trademarks</h2>' +
      '<p>Amazon and all related marks are trademarks of Amazon.com, Inc. or its affiliates. LEGO, LeapFrog, Crayola, Melissa &amp; Doug, MAGNA-TILES, VTech, Nintendo and all other product names are trademarks of their respective owners. This store is independent and is not endorsed by them.</p>' +
      '<h2>No warranty and limitation of liability</h2>' +
      '<p>The site is provided as-is. To the extent permitted by law, we make no warranties about the accuracy or completeness of the catalog, and we are not liable for losses arising from purchases made on Amazon or from use of this site.</p>' +
      '<h2>Changes</h2>' +
      '<p>We may update the catalog, prices shown and these terms at any time. Questions? <a href="#/contact">Contact us</a>.</p>' +
      '</div></div>';
  }

  function viewSetup() {
    var saved = store.get(KEYS.tag);
    var configured = String(CFG.amazonAffiliateTag || '').trim();
    var active = affiliateTag();
    var email = store.get(KEYS.email);
    var sample = amazonUrl('B00NHQF6MG');
    return '<div class="wrap pad"><div class="prose">' +
      crumbs([{ label: 'Home', href: '#/' }, { label: 'Store setup' }]) +
      '<h1>Affiliate tag setup</h1>' +
      '<p class="page-lede">Paste your Amazon Associates tracking ID once and every Shop Now button on the store will carry it. This page is for the store owner.</p>' +
      '<div class="tag-setup">' +
        '<form class="form-grid" id="tagForm">' +
          '<div><label for="tagInput">Amazon Associates tracking ID</label>' +
            '<input id="tagInput" name="tag" type="text" spellcheck="false" autocomplete="off" placeholder="littlegenius-20" value="' + esc(saved || '') + '"></div>' +
          '<p class="form-note">It looks like <strong>yourname-20</strong> for US Associates. Find it in Associates Central under Account settings → Associates ID. It is stored only in this browser.</p>' +
          '<div><label for="emailInput">Contact email (optional)</label>' +
            '<input id="emailInput" name="email" type="email" spellcheck="false" autocomplete="email" placeholder="hello@yourstore.com" value="' + esc(email || '') + '"></div>' +
          '<p class="form-note">Used by the Contact page so shoppers can reach you. Also stored only in this browser.</p>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
            '<button class="btn btn-grape" type="submit">Save settings</button>' +
            '<button class="btn btn-ghost" type="button" id="clearSettings">Clear my settings</button>' +
          '</div>' +
        '</form>' +
        '<p class="status ' + (active ? 'ok' : 'warn') + '" id="tagStatus">' +
          (active ? 'Active tag: ' + esc(active) + ' — every product link now uses it.' : 'No tag configured yet. Links open the correct Amazon pages without a tag.') +
        '</p>' +
        (configured ? '<p class="form-note">The site-wide tag in <code>assets/js/config.js</code> is <strong>' + esc(configured) + '</strong>. Whatever you save here overrides it in this browser.</p>' : '') +
        '<p class="form-note" style="margin-top:18px">Example link from a Shop Now button:</p>' +
        '<span class="preview-link" id="linkPreview">' + esc(sample) + '</span>' +
        '<div class="panel" style="margin-top:22px">' +
          '<h2>Make it permanent for every visitor</h2>' +
          '<p style="font-weight:600;color:var(--ink-soft)">Settings on this page live in this browser only. To apply your tag to everyone who visits the store, open <strong>assets/js/config.js</strong> and set <code>amazonAffiliateTag</code> to your ID. You can also set a contact email there, plus the price check date.</p>' +
        '</div>' +
      '</div>' +
      '</div></div>';
  }

  function viewNotFound() {
    return '<div class="wrap pad">' +
      '<div class="empty"><span class="em-emoji" aria-hidden="true">🧸</span>' +
      '<h2>That shelf is empty</h2><p>The page you asked for does not exist — it may have moved.</p>' +
      '<a class="btn btn-grape" href="#/">Back to the store</a></div></div>';
  }

  /* ---------------- router ---------------- */

  function parseRoute() {
    var raw = location.hash.replace(/^#\/?/, '');
    var parts = raw.split('?');
    var segs = parts[0].split('/').filter(Boolean);
    var params = new URLSearchParams(parts[1] || '');
    return { segs: segs, params: params };
  }

  var TITLES = {
    '': 'Little Genius Marketplace — Big Fun. Bright Futures.',
    shop: 'Shop all 160 picks — Little Genius Marketplace',
    departments: 'Shop by department — Little Genius Marketplace',
    search: 'Search — Little Genius Marketplace',
    about: 'About us — Little Genius Marketplace',
    contact: 'Contact — Little Genius Marketplace',
    'affiliate-disclosure': 'Affiliate disclosure — Little Genius Marketplace',
    privacy: 'Privacy policy — Little Genius Marketplace',
    terms: 'Terms & conditions — Little Genius Marketplace',
    'affiliate-setup': 'Affiliate tag setup — Little Genius Marketplace'
  };

  function render() {
    var route = parseRoute();
    var segs = route.segs;
    var params = route.params;
    var view = '';
    var title = '';
    var navKey = '';

    if (!segs.length) { view = viewHome(); title = TITLES['']; navKey = 'home'; }
    else if (segs[0] === 'shop') { view = viewShop(params); title = TITLES.shop; navKey = 'shop'; }
    else if (segs[0] === 'departments') { view = viewDepartments(); title = TITLES.departments; navKey = 'departments'; }
    else if (segs[0] === 'department' && segs[1]) {
      view = viewDepartment(segs[1], params);
      title = (DEPT_BY_ID[segs[1]] ? DEPT_BY_ID[segs[1]].name : 'Department') + ' — Little Genius Marketplace';
      navKey = 'departments';
    }
    else if (segs[0] === 'product' && segs[1]) {
      view = viewProduct(segs[1]);
      title = (BY_ASIN[segs[1]] ? BY_ASIN[segs[1]].title + ' — Little Genius Marketplace' : TITLES['']);
      navKey = 'shop';
    }
    else if (segs[0] === 'search') { view = viewSearch(params); title = TITLES.search; navKey = 'search'; }
    else if (segs[0] === 'about') { view = viewAbout(); title = TITLES.about; }
    else if (segs[0] === 'contact') { view = viewContact(); title = TITLES.contact; }
    else if (segs[0] === 'affiliate-disclosure') { view = viewDisclosure(); title = TITLES['affiliate-disclosure']; }
    else if (segs[0] === 'privacy') { view = viewPrivacy(); title = TITLES.privacy; }
    else if (segs[0] === 'terms') { view = viewTerms(); title = TITLES.terms; }
    else if (segs[0] === 'affiliate-setup') { view = viewSetup(); title = TITLES['affiliate-setup']; }
    else { view = viewNotFound(); title = 'Page not found — Little Genius Marketplace'; }

    var app = document.getElementById('app');
    app.innerHTML = view;
    document.title = title;
    document.body.dataset.route = segs[0] || 'home';
    setActiveNav(navKey, segs);
    updateBanner();
    window.scrollTo(0, 0);

    if (segs[0] === 'search') {
      var pageSearch = document.getElementById('pageSearch');
      if (pageSearch) {
        pageSearch.addEventListener('submit', function (e) {
          e.preventDefault();
          var input = document.getElementById('qPage');
          location.hash = '#/search?q=' + encodeURIComponent((input && input.value || '').trim());
        });
        var qPage = document.getElementById('qPage');
        if (qPage && !params.get('q')) qPage.focus();
      }
    }
    if (segs[0] === 'contact') wireContactForm();
    if (segs[0] === 'affiliate-setup') wireSetupForm();
  }

  function setActiveNav(navKey, segs) {
    Array.prototype.forEach.call(document.querySelectorAll('.main-nav a'), function (a) {
      var key = a.getAttribute('href').replace('#/', '').split('?')[0];
      if ((navKey === 'home' && key === '') || (key && key === (segs && segs[0]))) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.bottom-nav a'), function (a) {
      if (a.getAttribute('data-nav') === navKey) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.dept-chip'), function (a) {
      var id = a.getAttribute('data-dept');
      if (id && segs && segs[0] === 'department' && segs[1] === id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function wireContactForm() {
    var form = document.getElementById('contactForm');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var status = document.getElementById('contactStatus');
      var email = contactEmail();
      var name = (document.getElementById('cName') || {}).value || '';
      var from = (document.getElementById('cEmail') || {}).value || '';
      var message = (document.getElementById('cMessage') || {}).value || '';
      if (!email) {
        if (status) {
          status.className = 'status warn';
          status.innerHTML = 'No contact email is configured yet, so this form cannot send. The store owner can add one on the <a href="#/affiliate-setup">store setup</a> page.';
        }
        return;
      }
      var body = 'From: ' + name + ' <' + from + '>\n\n' + message + '\n\nSent from Little Genius Marketplace';
      var href = 'mailto:' + encodeURIComponent(email) + '?subject=' + encodeURIComponent('Little Genius Marketplace — message from ' + name) + '&body=' + encodeURIComponent(body);
      window.location.href = href;
      if (status) {
        status.className = 'status ok';
        status.textContent = 'Your email app should open with the message ready to send.';
      }
    });
  }

  function wireSetupForm() {
    var form = document.getElementById('tagForm');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var tagValue = ((document.getElementById('tagInput') || {}).value || '').trim();
      var emailValue = ((document.getElementById('emailInput') || {}).value || '').trim();
      var status = document.getElementById('tagStatus');
      if (tagValue && !/^[A-Za-z0-9._-]{2,40}$/.test(tagValue)) {
        if (status) {
          status.className = 'status warn';
          status.textContent = 'That does not look like an Associates ID. Use letters, numbers and dashes (for example littlegenius-20).';
        }
        return;
      }
      store.set(KEYS.tag, tagValue);
      store.set(KEYS.email, emailValue);
      var preview = document.getElementById('linkPreview');
      if (preview) preview.textContent = amazonUrl('B00NHQF6MG');
      var active = affiliateTag();
      if (status) {
        status.className = 'status ' + (active ? 'ok' : 'warn');
        status.textContent = active
          ? 'Active tag: ' + active + ' — every product link now uses it.'
          : 'No tag configured yet. Links open the correct Amazon pages without a tag.';
      }
      updateBanner();
    });
    var clearBtn = document.getElementById('clearSettings');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        store.set(KEYS.tag, '');
        store.set(KEYS.email, '');
        var tagInput = document.getElementById('tagInput');
        var emailInput = document.getElementById('emailInput');
        if (tagInput) tagInput.value = '';
        if (emailInput) emailInput.value = '';
        var preview = document.getElementById('linkPreview');
        if (preview) preview.textContent = amazonUrl('B00NHQF6MG');
        var status = document.getElementById('tagStatus');
        var active = affiliateTag();
        if (status) {
          status.className = 'status ' + (active ? 'ok' : 'warn');
          status.textContent = active
            ? 'Active tag: ' + active + ' — from the store configuration file.'
            : 'No tag configured yet. Links open the correct Amazon pages without a tag.';
        }
        updateBanner();
      });
    }
  }

  /* ---------------- header chrome ---------------- */

  function buildDeptStrip() {
    var el = document.getElementById('deptStrip');
    if (!el) return;
    el.innerHTML = '<a class="dept-chip" href="#/shop">Shop all</a>' +
      DEPTS.map(function (d) {
        return '<a class="dept-chip" href="#/department/' + d.id + '" data-dept="' + d.id + '">' +
          '<span aria-hidden="true">' + d.emoji + '</span>' + esc(shortDept(d.id)) + '</a>';
      }).join('');
  }

  function buildDrawer() {
    var el = document.getElementById('drawerLinks');
    if (!el) return;
    el.innerHTML =
      '<span class="dl-group">Shop</span>' +
      '<a href="#/shop">All 160 picks <span class="dl-count">' + PRODUCTS.length + '</span></a>' +
      '<a href="#/shop?sort=reviews">Best sellers <span class="dl-count">→</span></a>' +
      '<a href="#/shop?sort=new">New arrivals <span class="dl-count">→</span></a>' +
      '<a href="#/shop?price=under15">Under $15 <span class="dl-count">→</span></a>' +
      '<span class="dl-group">Departments</span>' +
      DEPTS.map(function (d) {
        return '<a href="#/department/' + d.id + '">' + esc(d.name) + ' <span class="dl-count">' + deptProducts(d.id).length + '</span></a>';
      }).join('') +
      '<span class="dl-group">Store</span>' +
      '<a href="#/about">About us</a>' +
      '<a href="#/contact">Contact</a>' +
      '<a href="#/affiliate-disclosure">Affiliate disclosure</a>' +
      '<a href="#/privacy">Privacy policy</a>' +
      '<a href="#/terms">Terms &amp; conditions</a>';
  }

  var lastFocus = null;

  function openDrawer() {
    var drawer = document.getElementById('drawer');
    var scrim = document.getElementById('scrim');
    var btn = document.getElementById('menuBtn');
    if (!drawer || !scrim) return;
    lastFocus = document.activeElement;
    drawer.hidden = false;
    scrim.hidden = false;
    document.body.style.overflow = 'hidden';
    if (btn) btn.setAttribute('aria-expanded', 'true');
    var close = document.getElementById('drawerClose');
    if (close) close.focus();
  }
  function closeDrawer() {
    var drawer = document.getElementById('drawer');
    var scrim = document.getElementById('scrim');
    var btn = document.getElementById('menuBtn');
    if (drawer) drawer.hidden = true;
    if (scrim) scrim.hidden = true;
    document.body.style.overflow = '';
    if (btn) btn.setAttribute('aria-expanded', 'false');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function wireHeader() {
    var menuBtn = document.getElementById('menuBtn');
    var drawerClose = document.getElementById('drawerClose');
    var scrim = document.getElementById('scrim');
    if (menuBtn) menuBtn.addEventListener('click', openDrawer);
    if (drawerClose) drawerClose.addEventListener('click', closeDrawer);
    if (scrim) scrim.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeDrawer();
        hideSuggest();
      }
    });
    var drawerLinks = document.getElementById('drawerLinks');
    if (drawerLinks) drawerLinks.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeDrawer();
    });

    var form = document.getElementById('headerSearch');
    var input = document.getElementById('qHeader');
    if (form && input) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var q = input.value.trim();
        hideSuggest();
        location.hash = q ? '#/search?q=' + encodeURIComponent(q) : '#/search';
        input.blur();
      });
      input.addEventListener('input', function () {
        showSuggest(input.value);
      });
      input.addEventListener('focus', function () {
        if (input.value.trim()) showSuggest(input.value);
      });
      input.addEventListener('blur', function () {
        setTimeout(hideSuggest, 140);
      });
    }

    var suggest = document.getElementById('suggest');
    if (suggest) {
      suggest.addEventListener('pointerdown', function (e) {
        var link = e.target.closest('a');
        if (!link) return;
        e.preventDefault();
        location.hash = link.getAttribute('href');
        hideSuggest();
        if (input) input.blur();
      });
    }
  }

  function showSuggest(q) {
    var box = document.getElementById('suggest');
    if (!box) return;
    var value = String(q || '').trim();
    if (!value) { hideSuggest(); return; }
    var matches = searchProducts(value).slice(0, 6);
    if (!matches.length) {
      box.innerHTML = '<div class="sg-empty">No picks match “' + esc(value) + '” yet.</div>';
      box.hidden = false;
      return;
    }
    box.innerHTML = matches.map(function (p) {
      return '<a href="#/product/' + p.asin + '" role="option">' +
        '<img src="' + esc(imageUrl(p)) + '" alt="" width="34" height="34" loading="lazy">' +
        '<span>' + esc(p.title.length > 48 ? p.title.slice(0, 48) + '…' : p.title) + '</span>' +
        '<span class="sg-dept">' + esc(shortDept(p.dept)) + '</span>' +
        '</a>' +
        '';
    }).join('') + '<a href="#/search?q=' + encodeURIComponent(value) + '" role="option"><span>See all results for “' + esc(value) + '”</span></a>';
    box.hidden = false;
  }
  function hideSuggest() {
    var box = document.getElementById('suggest');
    if (box) box.hidden = true;
  }

  function updateBanner() {
    var banner = document.getElementById('affBanner');
    if (!banner) return;
    var dismissed = store.get(KEYS.banner) === '1';
    /* Owner-only prompt: it never greets shoppers, only a link opened with ?setup=1. */
    var ownerView = (location.search + location.hash).indexOf('setup=1') !== -1;
    banner.hidden = !!affiliateTag() || dismissed || !ownerView;
  }

  function wireBanner() {
    var close = document.getElementById('affBannerClose');
    if (close) close.addEventListener('click', function () {
      store.set(KEYS.banner, '1');
      updateBanner();
    });
    updateBanner();
  }

  /* ---------------- global wiring ---------------- */

  document.addEventListener('click', function (e) {
    var copy = e.target.closest('[data-copy-link]');
    if (copy) {
      var link = copy.getAttribute('data-copy-link');
      var done = function () {
        var old = copy.textContent;
        copy.textContent = 'Link copied ✓';
        setTimeout(function () { copy.textContent = old; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(done, function () { window.prompt('Copy this affiliate link:', link); });
      } else {
        window.prompt('Copy this affiliate link:', link);
      }
    }
    var linkEl = e.target.closest('a[href^="#/"]');
    if (linkEl) hideSuggest();
  });

  document.addEventListener('change', function (e) {
    var sel = e.target.closest('select[data-sort]');
    if (!sel) return;
    var route = parseRoute();
    var params = new URLSearchParams(location.hash.split('?')[1] || '');
    if (sel.value) params.set('sort', sel.value); else params.delete('sort');
    var qs = params.toString();
    var base = '#/' + route.segs.join('/');
    location.hash = base + (qs ? '?' + qs : '');
  });

  window.addEventListener('hashchange', render);

  function init() {
    buildDeptStrip();
    buildDrawer();
    wireHeader();
    wireBanner();
    render();
    var year = document.getElementById('year');
    if (year) year.textContent = String(new Date().getFullYear());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
