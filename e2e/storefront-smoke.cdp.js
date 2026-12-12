// Storefront smoke test: drives pals-web in headless Chrome over the DevTools protocol (no npm deps; Node 22+).
// Needs: pals-web on SITE (default http://localhost:4200) and a local Scan4Earn server with seeds/003_pals_demo.sql,
// OTP_DEV_MODE=true and PAYMENT_GATEWAY=mock.   Run: node e2e/storefront-smoke.cdp.js
// CHROME=<path to the Chrome binary> (default: macOS Google Chrome).
const { spawn } = require('child_process');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SITE = process.env.SITE || 'http://localhost:4200';
const os = require('os');
const PROFILE = require('fs').mkdtempSync(require('path').join(os.tmpdir(), 'pals-e2e-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--remote-debugging-port=9333', `--user-data-dir=${PROFILE}`, '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  let ws;
  try {
    let target;
    for (let i = 0; i < 40 && !target; i++) { try { target = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page'); } catch {} await sleep(250); }
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    let id = 0; const pending = new Map(); const logs = [];
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
      if (d.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).split('\n')[0]);
      if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push('console.error ' + d.params.args.map((a) => a.value || a.description).join(' ').slice(0, 200)); };
    const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value; };
    const go = async (url) => { await send('Page.navigate', { url }); await sleep(2500); };
    const waitFor = async (expr, ms = 8000) => { for (let t = 0; t < ms; t += 250) { if (await ev(expr)) return true; await sleep(250); } throw new Error('timeout waiting for ' + expr); };
    const click = (sel, text) => ev(`(() => { const els=[...document.querySelectorAll(${JSON.stringify(sel)})]; const el = ${text ? `els.find(e=>e.textContent.includes(${JSON.stringify(text)}))` : 'els[0]'}; if(!el) return false; el.click(); return true; })()`);
    const type = (sel, v) => ev(`(() => { const el=document.querySelector(${JSON.stringify(sel)}); el.value=${JSON.stringify(v)}; el.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`);
    const step = (k, v) => console.log(k.padEnd(34), v);
    await send('Page.enable'); await send('Runtime.enable');

    await go(`${SITE}/products`);
    await waitFor(`document.querySelectorAll('app-product-card').length > 0 && !document.body.innerText.includes('Loading')`);
    step('product cards (families)', await ev(`document.querySelectorAll('app-product-card').length`));

    await go(`${SITE}/products/plastic-interior`);
    await waitFor(`document.querySelectorAll('app-product-quantity-card button').length > 0`);
    step('pack rows', await ev(`document.querySelectorAll('app-product-quantity-card').length`));
    await click('button', 'Add to cart');
    await sleep(800);
    step('add w/o login → url', await ev('location.pathname + location.search'));

    // sign in through the UI (server OTP_DEV_MODE: code 000000)
    await waitFor(`!!document.querySelector('#email')`);
    await type('#email', 'ui-shopper@example.com');
    await click('button[type=submit]');
    await waitFor(`!!document.querySelector('#otp')`);
    step('otp step text', await ev(`document.querySelector('.login-card p').innerText`));
    await type('#otp', '000000');
    await click('button[type=submit]');
    await waitFor(`location.pathname.startsWith('/products/')`);
    step('after login → url', await ev('location.pathname'));
    await waitFor(`document.querySelectorAll('app-product-quantity-card .qty-btn').length > 0`);
    // +2 on the first pack (20L), +1 on the last (1L)
    await ev(`(() => { const rows=[...document.querySelectorAll('app-product-quantity-card')]; const plus=r=>[...r.querySelectorAll('.qty-btn')].find(b=>b.textContent.includes('+')); plus(rows[0]).click(); plus(rows[0]).click(); plus(rows[rows.length-1]).click(); return true; })()`);
    await sleep(300);
    step('selection summary', await ev(`(document.querySelector('.small strong')||{}).innerText`));
    await click('button', 'Add to cart');
    await waitFor(`document.body.innerText.includes('Added to your cart')`);
    step('header cart badge', await ev(`(document.querySelector('nav .badge')||{}).innerText`));

    await go(`${SITE}/cart`);
    await waitFor(`document.body.innerText.includes('Order summary')`);
    step('cart lines', await ev(`document.querySelectorAll('.card-body .fw-semibold').length`));
    step('cart subtotal', await ev(`[...document.querySelectorAll('strong')].map(s=>s.innerText).find(t=>t.includes('₹'))`));
    await click('button', 'Proceed to checkout');
    await waitFor(`location.pathname === '/checkout' && document.body.innerText.includes('1. Delivery address')`, 10000);
    // new shopper: the address form is open
    await waitFor(`!!document.querySelector('#af-name')`);
    for (const [s, v] of [['#af-name', 'UI Shopper'], ['#af-phone', '9876543210'], ['#af-l1', '7 Boring Road'], ['#af-city', 'Patna'], ['#af-state', 'Bihar'], ['#af-pin', '800001']]) await type(s, v);
    await click('app-address-form button[type=submit]');
    await waitFor(`!!document.querySelector('input[name=address]:checked')`);
    step('payment options', await ev(`[...document.querySelectorAll('input[name=method]')].map(i=>i.value).join(',')`));
    await click('#pm-cod'); await sleep(200);
    await click('button', 'Place order');
    await waitFor(`location.pathname.startsWith('/account/orders/')`, 10000);
    await waitFor(`document.body.innerText.includes('has been placed')`);
    step('order page', await ev(`document.querySelector('h2').innerText + ' | ' + [...document.querySelectorAll('.badge.fs-6')].map(b=>b.innerText).join(' / ')`));
    step('can cancel?', await ev(`!![...document.querySelectorAll('button')].find(b=>b.textContent.includes('Cancel order'))`));

    // online order paid through the dev mock
    await go(`${SITE}/products/primer-interior`);
    await waitFor(`document.querySelectorAll('app-product-quantity-card .qty-btn').length > 0`);
    await ev(`(() => { const r=document.querySelector('app-product-quantity-card'); [...r.querySelectorAll('.qty-btn')].find(b=>b.textContent.includes('+')).click(); return true; })()`);
    await click('button', 'Buy now');
    await waitFor(`location.pathname === '/cart'`);
    await waitFor(`document.body.innerText.includes('Order summary')`);
    await click('button', 'Proceed to checkout');
    await waitFor(`!!document.querySelector('#pm-online')`, 10000);
    await click('#pm-online'); await sleep(200);
    await click('button', 'Place order');
    await waitFor(`document.body.innerText.includes('Complete your payment')`);
    await click('button', 'Simulate successful payment');
    await waitFor(`location.pathname.startsWith('/account/orders/')`, 15000);
    await waitFor(`[...document.querySelectorAll('.badge.fs-6')].some(b=>b.innerText.includes('Paid'))`, 10000);
    step('online order', await ev(`document.querySelector('h2').innerText + ' | ' + [...document.querySelectorAll('.badge.fs-6')].map(b=>b.innerText).join(' / ')`));
    step('invoice button', await ev(`!![...document.querySelectorAll('button')].find(b=>b.textContent.includes('Download invoice'))`));

    await go(`${SITE}/account/orders`);
    await waitFor(`document.querySelectorAll('.list-group-item').length > 0`);
    step('orders list', await ev(`[...document.querySelectorAll('.list-group-item')].map(a=>a.innerText.replace(/\\s+/g,' ')).join(' || ')`));
    step('errors/exceptions in page', logs.filter((l) => !/jQuery|NG0505|NG0913|favicon/.test(l)).join(' ; ') || 'none');
  } catch (e) {
    console.error('E2E FAILED:', e.message);
    process.exitCode = 1;
  } finally { try { ws?.close(); } catch {} chrome.kill(); }
})();
