/* ============================================================
 * Rendux — LIVE DEMO shim
 * ------------------------------------------------------------
 * This file makes index.html run with ZERO backend. It intercepts
 * every `/api/*` request and serves realistic, seeded data from an
 * in-browser store (persisted to localStorage so edits stick during
 * the session). Nothing here ships in the real desktop app.
 * ========================================================== */
(function () {
  'use strict';

  var DB_KEY = 'rendux_demo_db_v1';

  // --- date helpers (keep the demo looking "current") ---------
  function ym(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function ymd(d) { return d.toISOString().split('T')[0]; }
  function addMonths(d, n) { var x = new Date(d); x.setMonth(x.getMonth() + n); return x; }
  var NOW = new Date();
  var THIS_MONTH = ym(NOW);

  function uid(p) { return (p || 'id') + '-' + Math.random().toString(36).slice(2, 9); }

  // --- seed data ----------------------------------------------
  function seed() {
    var props = [
      { id: 'prop-sandton',  name: 'The Marc Residences', address: '129 Rivonia Rd',   city: 'Sandton',      property_type: 'apartment', units_count: 6 },
      { id: 'prop-rosebank', name: 'Oxford Parks Lofts',  address: '5 Oxford Rd',       city: 'Rosebank',     property_type: 'mixed',     units_count: 4 },
      { id: 'prop-midrand',  name: 'Waterfall Corner',    address: '22 Magwa Cres',     city: 'Midrand',      property_type: 'office',    units_count: 3 },
    ];

    var firstNames = ['Thabo','Lerato','Sipho','Naledi','Johan','Aisha','Kagiso','Zanele','Riaan','Nomsa','Pieter','Fatima','Bongani','Chloe'];
    var lastNames  = ['Mokoena','Naidoo','Van der Merwe','Dlamini','Botha','Khumalo','Pillay','Nkosi','Coetzee','Mahlangu','Adams','Sithole'];
    function person(i) { return firstNames[i % firstNames.length] + ' ' + lastNames[(i * 3) % lastNames.length]; }

    var tenants = [];
    var payments = [];
    var rentByType = { apartment: 12500, mixed: 18500, office: 26000 };
    var counter = 0;

    props.forEach(function (p) {
      var occupied = Math.max(2, p.units_count - (p.id === 'prop-midrand' ? 1 : 1));
      for (var u = 1; u <= occupied; u++) {
        counter++;
        var name = person(counter);
        var rent = rentByType[p.property_type] + (u - 1) * 750;
        var unitLabel = (p.property_type === 'office' ? 'Suite ' : 'Unit ') + String.fromCharCode(64 + u) + (100 + u * 3);
        // lease end: some expiring soon, most far out
        var leaseMonthsOut = (counter % 5 === 0) ? 1 : (counter % 3 === 0) ? 2 : (8 + counter % 10);
        var t = {
          id: uid('ten'),
          property_id: p.id,
          name: name,
          unit: unitLabel,
          email: name.toLowerCase().replace(/[^a-z]/g, '.') + '@example.com',
          phone: '+27 8' + (counter % 9) + ' ' + (200 + counter) + ' ' + (1000 + counter * 7).toString().slice(0, 4),
          monthly_rent: rent,
          id_number: '9' + (String(counter).padStart(2, '0')) + '0' + (counter % 9) + '15' + (5000 + counter) + '08' + (counter % 9),
          lease_end: ymd(addMonths(NOW, leaseMonthsOut)),
        };
        tenants.push(t);

        // payment behaviour: most pay in full, some partial, some unpaid
        var behaviour = counter % 7;
        var ref = 'EFT' + (NOW.getFullYear()) + String(NOW.getMonth() + 1).padStart(2, '0') + '/' + t.unit.replace(/\D/g, '');
        if (behaviour === 0) {
          // unpaid this month — no payment record
        } else if (behaviour === 3) {
          // partial
          payments.push(pay(p.id, t, Math.round(rent * 0.6), ref, 6, 'partial'));
        } else {
          // paid in full
          payments.push(pay(p.id, t, rent, ref, (counter % 12) + 1, 'matched'));
        }
      }
      // one unmatched deposit floating on the first property (great for reconciliation demo)
      if (p.id === 'prop-sandton') {
        payments.push({
          id: uid('pay'), property_id: p.id, tenant_id: null, tenant_name: null,
          unit: null, amount: 12500, reference: 'FNB TRANSFER 4471', date_received: ymd(addMonths(NOW, 0)),
          status: 'unmatched', month: THIS_MONTH,
        });
      }
    });

    function pay(propId, t, amount, ref, dayOffset, status) {
      var d = new Date(NOW.getFullYear(), NOW.getMonth(), Math.min(28, dayOffset));
      return {
        id: uid('pay'), property_id: propId, tenant_id: t.id, tenant_name: t.name,
        unit: t.unit, amount: amount, reference: ref, date_received: ymd(d),
        status: status, month: THIS_MONTH,
      };
    }

    return {
      profile: {
        full_name: 'Demo Manager', email: 'demo@rendux.app', phone: '+27 82 000 0000',
        address: 'Rendux Property Group, Johannesburg', banking_details: 'FNB · Acc 620••••••1234 · Branch 250655',
        brevo_api_key: '', invoice_template_footer: 'Thank you for renting with Rendux Property Group.',
        invoice_template_logo: '', invoice_notes: '',
      },
      properties: props, tenants: tenants, payments: payments,
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(DB_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    var db = seed();
    save(db);
    return db;
  }
  function save(db) { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) {} }
  var db = load();

  // --- derived / aggregation ----------------------------------
  function daysUntil(dateStr) {
    if (!dateStr) return null;
    return Math.round((new Date(dateStr + 'T00:00:00') - NOW) / 86400000);
  }
  function tenantPaymentThisMonth(t) {
    var ps = db.payments.filter(function (p) { return p.tenant_id === t.id && p.month === THIS_MONTH; });
    if (!ps.length) return null;
    var total = ps.reduce(function (s, p) { return s + p.amount; }, 0);
    return { amount: total, status: total >= t.monthly_rent ? 'matched' : 'partial' };
  }
  function decorateTenant(t) {
    return Object.assign({}, t, {
      payment_this_month: tenantPaymentThisMonth(t),
      days_until_lease_end: daysUntil(t.lease_end),
    });
  }
  function propAgg(p) {
    var ts = db.tenants.filter(function (t) { return t.property_id === p.id; });
    var rentRoll = ts.reduce(function (s, t) { return s + t.monthly_rent; }, 0);
    var collected = 0, late = 0, partial = 0, expiring = 0;
    ts.forEach(function (t) {
      var pm = tenantPaymentThisMonth(t);
      if (!pm) { late++; }
      else { collected += pm.amount; if (pm.status === 'partial') partial++; }
      var d = daysUntil(t.lease_end);
      if (d != null && d >= 0 && d <= 60) expiring++;
    });
    var rate = rentRoll ? Math.round((collected / rentRoll) * 100) : 0;
    return Object.assign({}, p, {
      active_tenants: ts.length, total_monthly_rent: rentRoll, collected_this_month: collected,
      collection_rate: rate, late_payments: late, partial_payments: partial, expiring_soon: expiring,
    });
  }
  function dashboard() {
    var props = db.properties.map(propAgg);
    var rentRoll = props.reduce(function (s, p) { return s + p.total_monthly_rent; }, 0);
    var collected = props.reduce(function (s, p) { return s + p.collected_this_month; }, 0);
    return {
      total_monthly_rent_roll: rentRoll,
      collected_this_month: collected,
      overall_collection_rate: rentRoll ? Math.round((collected / rentRoll) * 100) : 0,
      late_payments: props.reduce(function (s, p) { return s + p.late_payments; }, 0),
      partial_payments: props.reduce(function (s, p) { return s + p.partial_payments; }, 0),
      expiring_soon: props.reduce(function (s, p) { return s + p.expiring_soon; }, 0),
      total_properties: props.length,
      active_tenants: db.tenants.length,
      total_units: db.properties.reduce(function (s, p) { return s + p.units_count; }, 0),
    };
  }
  function collectionHistory() {
    var months = [];
    var rentRoll = db.tenants.reduce(function (s, t) { return s + t.monthly_rent; }, 0);
    for (var i = 5; i >= 0; i--) {
      var d = addMonths(NOW, -i);
      var label = d.toLocaleDateString('en-ZA', { month: 'short' });
      var rate = i === 0 ? (rentRoll ? Math.round(dashboard().collected_this_month / rentRoll * 100) : 0)
                         : [88, 92, 85, 96, 91][5 - i - 1] || 90;
      months.push({ label: label, rate: rate, collected: Math.round(rentRoll * rate / 100) });
    }
    return { months: months };
  }

  // --- routing ------------------------------------------------
  function json(body, status) {
    return new Response(JSON.stringify(body == null ? {} : body), {
      status: status || 200, headers: { 'Content-Type': 'application/json' },
    });
  }
  function m(method, path, re) { return method === this.method && re.test(path); } // unused helper placeholder

  function route(method, path, query, body) {
    var seg = path.split('/').filter(Boolean); // e.g. ['properties','prop-x','tenants']

    // license — never enforced in the demo
    if (path === '/license/status') return json({ enforced: false, valid: true });
    if (path === '/license/activate') return json({ valid: true });

    // auth
    if (path === '/auth/login')    return json({ token: 'demo-token', full_name: 'Demo Manager' });
    if (path === '/auth/register') return json({ token: 'demo-token', full_name: (body && body.full_name) || 'Demo Manager' });
    if (path === '/auth/profile' && method === 'GET') return json(db.profile);
    if (path === '/auth/profile' && method === 'PUT') { Object.assign(db.profile, body || {}); save(db); return json(Object.assign({ message: 'Profile saved' }, db.profile)); }

    // dashboard
    if (path === '/dashboard') return json(dashboard());
    if (path === '/dashboard/collection-history') return json(collectionHistory());

    // properties collection
    if (path === '/properties' && method === 'GET') return json(db.properties.map(propAgg));
    if (path === '/properties' && method === 'POST') {
      var np = Object.assign({ id: uid('prop'), units_count: Number(body.units_count) || 1 }, body);
      db.properties.push(np); save(db); return json(Object.assign({ message: 'Property added' }, propAgg(np)));
    }

    // /properties/:id/...
    if (seg[0] === 'properties' && seg[1]) {
      var pid = seg[1];
      if (seg[2] === 'tenants' && method === 'GET')
        return json(db.tenants.filter(function (t) { return t.property_id === pid; }).map(decorateTenant));
      if (seg[2] === 'tenants' && method === 'POST') {
        var nt = Object.assign({ id: uid('ten'), property_id: pid }, body, { monthly_rent: Number(body.monthly_rent) || 0 });
        db.tenants.push(nt); save(db); return json(Object.assign({ message: 'Tenant added' }, nt));
      }
      if (seg[2] === 'payments' && method === 'GET') {
        var mo = query.month || THIS_MONTH;
        return json(db.payments.filter(function (p) { return p.property_id === pid && p.month === mo; }));
      }
      if (seg[2] === 'payments' && method === 'POST') {
        var t = db.tenants.find(function (x) { return x.id === body.tenant_id; });
        var amt = Number(body.amount) || 0;
        var status = body.tenant_id ? (t && amt >= t.monthly_rent ? 'matched' : 'partial') : 'unmatched';
        var npay = {
          id: uid('pay'), property_id: pid, tenant_id: body.tenant_id || null,
          tenant_name: t ? t.name : null, unit: t ? t.unit : null,
          amount: amt, reference: body.reference || '', date_received: body.date_received || ymd(NOW),
          status: status, month: (body.date_received ? body.date_received.slice(0, 7) : THIS_MONTH),
        };
        db.payments.push(npay); save(db); return json(Object.assign({ message: 'Payment recorded' }, npay));
      }
      if (seg[2] === 'invoice-template' && seg[3] === 'branding') return json({ message: 'Branding saved (demo)' });
      if (seg[2] === 'invoice-template' && method === 'GET') return json({ logo: '', footer: db.profile.invoice_template_footer, accent: '#4f46e5' });
      if (seg[2] === 'invoice-template' && method === 'DELETE') return json({ message: 'Template reset (demo)' });
      // batch invoice endpoints — not available offline
      if (seg[2] === 'invoices' || (seg[2] === undefined)) { /* fallthrough */ }
    }

    // tenants
    if (seg[0] === 'tenants' && seg[1]) {
      var tid = seg[1];
      if (seg[2] === 'history') return json(tenantHistory(tid));
      if (method === 'PUT') {
        var idx = db.tenants.findIndex(function (t) { return t.id === tid; });
        if (idx >= 0) { db.tenants[idx] = Object.assign(db.tenants[idx], body, { monthly_rent: Number(body.monthly_rent) || db.tenants[idx].monthly_rent }); save(db); }
        return json({ message: 'Tenant updated' });
      }
      if (method === 'DELETE') {
        db.tenants = db.tenants.filter(function (t) { return t.id !== tid; });
        db.payments = db.payments.filter(function (p) { return p.tenant_id !== tid; });
        save(db); return json({ message: 'Tenant removed' });
      }
    }

    // payments
    if (seg[0] === 'payments' && seg[1]) {
      var payId = seg[1];
      if (seg[2] === 'assign' && method === 'POST') {
        var p = db.payments.find(function (x) { return x.id === payId; });
        if (p) {
          p.tenant_id = body.tenant_id || null;
          var tt = db.tenants.find(function (x) { return x.id === body.tenant_id; });
          p.tenant_name = tt ? tt.name : null; p.unit = tt ? tt.unit : p.unit;
          p.status = tt ? (p.amount >= tt.monthly_rent ? 'matched' : 'partial') : 'unmatched';
          save(db);
        }
        return json({ message: 'Payment assigned' });
      }
      if (method === 'DELETE') { db.payments = db.payments.filter(function (x) { return x.id !== payId; }); save(db); return json({ message: 'Payment removed' }); }
    }

    // invoice sends history
    if (path.indexOf('/invoices/sends') === 0 && method === 'GET') return json({ sends: [] });
    if (path === '/invoices/sends/refresh-delivery') return json({ message: 'No sent invoices to refresh in the demo.' });

    // PDF / email invoice generation — genuinely needs the desktop app
    if (path.indexOf('/invoices/') === 0) {
      return json({ error: 'Invoice PDF generation runs in the full Rendux desktop app — it isn’t available in this browser demo.' }, 400);
    }

    // default
    return json({ error: 'Not found in demo: ' + method + ' ' + path }, 404);
  }

  function tenantHistory(tid) {
    var t = db.tenants.find(function (x) { return x.id === tid; });
    var pays = db.payments.filter(function (p) { return p.tenant_id === tid; })
      .sort(function (a, b) { return new Date(b.date_received) - new Date(a.date_received); });
    var totalPaid = pays.reduce(function (s, p) { return s + p.amount; }, 0);
    var rent = t ? t.monthly_rent : 0;
    // synth 3 months of invoices
    var invoices = [];
    var running = 0;
    for (var i = 2; i >= 0; i--) {
      var d = addMonths(NOW, -i);
      var prev = running;
      var total = rent + prev;
      invoices.push({
        period: d.toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' }),
        invoice_number: 'INV-' + ym(d).replace('-', '') + '-' + (t ? t.unit.replace(/\D/g, '') : '00'),
        rent_amount: rent, charges_total: 0, previous_balance: prev, total_payable: total,
      });
      running = 0; // assume mostly settled
    }
    var totalCharged = rent * 3;
    return {
      balance: Math.max(0, totalCharged - totalPaid) - Math.max(0, totalCharged - totalPaid), // ~settled
      invoices: invoices, payments: pays,
      total_charged: totalCharged, total_paid: totalPaid,
    };
  }

  // --- fetch interception -------------------------------------
  var realFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var apiIdx = url.indexOf('/api/');
    if (apiIdx === -1 && url.indexOf('/api') !== 0) {
      return realFetch ? realFetch(input, init) : Promise.reject(new Error('offline'));
    }
    // normalise to path after /api
    var after = url.slice(url.indexOf('/api') + 4); // keep leading '/...'
    var qs = '';
    var qIdx = after.indexOf('?');
    var query = {};
    if (qIdx >= 0) { qs = after.slice(qIdx + 1); after = after.slice(0, qIdx); qs.split('&').forEach(function (kv) { var p = kv.split('='); query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); }); }
    var method = ((init && init.method) || 'GET').toUpperCase();
    var body = null;
    if (init && init.body && typeof init.body === 'string') { try { body = JSON.parse(init.body); } catch (e) { body = null; } }

    return new Promise(function (resolve) {
      // small latency so the UI's spinners/animations are visible
      setTimeout(function () {
        try { resolve(route(method, after, query, body)); }
        catch (e) { resolve(json({ error: 'Demo error: ' + e.message }, 500)); }
      }, 140);
    });
  };

  // --- auto-login + demo banner -------------------------------
  try {
    localStorage.setItem('rendux_token', 'demo-token');
    localStorage.setItem('rendux_user', JSON.stringify({ full_name: 'Demo Manager', email: 'demo@rendux.app' }));
  } catch (e) {}

  function mountBanner() {
    if (document.getElementById('rendux-demo-banner')) return;
    var bar = document.createElement('div');
    bar.id = 'rendux-demo-banner';
    bar.innerHTML =
      '<span><strong>Live demo</strong> — sample data, no sign-up. Add tenants &amp; log payments; the dashboard updates in real time.</span>' +
      '<button id="rendux-demo-reset">Reset demo data</button>';
    bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;display:flex;gap:14px;align-items:center;justify-content:center;' +
      'padding:9px 16px;font:500 12.5px/1.4 Inter,system-ui,sans-serif;color:#fff;' +
      'background:linear-gradient(90deg,#4338ca,#6d28d9);box-shadow:0 -2px 14px rgba(0,0,0,.18);flex-wrap:wrap;text-align:center';
    document.body.appendChild(bar);
    var btn = document.getElementById('rendux-demo-reset');
    btn.style.cssText = 'background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.5);color:#fff;border-radius:7px;' +
      'padding:5px 12px;font:600 12px Inter,sans-serif;cursor:pointer';
    btn.onclick = function () { localStorage.removeItem(DB_KEY); location.reload(); };
    // keep app content clear of the fixed bar
    document.body.style.paddingBottom = '46px';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountBanner);
  else mountBanner();
})();
