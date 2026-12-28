// Run against the local Hosting emulator after npm run build:hosting.
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const local = 'http://127.0.0.1:5000';
const origin = 'https://nexus-chat-nc.web.app';

async function response(path, status = 200) {
  const res = await fetch(local + path, {redirect:'manual'});
  assert.equal(res.status, status, path);
  return res;
}

async function check() {
  const robots = await response('/robots.txt');
  assert.match(robots.headers.get('content-type'), /^text\/plain/);
  assert.equal((await robots.text()).trim(), 'User-agent: *\nAllow: /\n\nSitemap: ' + origin + '/sitemap.xml');
  const sitemap = await response('/sitemap.xml');
  assert.match(sitemap.headers.get('content-type'), /^application\/xml/);
  const redirect = await response('/index.html', 301);
  assert.equal(new URL(redirect.headers.get('location'),local).pathname, '/');
  const deepLink = await response('/index.html?chat=demo',301);
  assert.equal(new URL(deepLink.headers.get('location'),local).href,local+'/?chat=demo');
  for (const path of ['/missing-page','/admin','/chats/private','/contacts','/u/fake/extra']) {
    await response(path,404);
  }
  for (const path of ['/dashboard.html','/error.html','/google-contact-return.html','/@demo','/%40demo','/u/demo','/@demo/']) {
    const res = await response(path);
    assert.match(res.headers.get('x-robots-tag') || '', /noindex/, path);
  }
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/chromium'});
  try {
    const page = await browser.newPage({serviceWorkers:'block'});
    await page.route('**/*', route => new URL(route.request().url()).origin === local ? route.continue() : route.abort());
    const urls = await page.evaluate(xml => {
      const doc = new DOMParser().parseFromString(xml,'application/xml');
      if (doc.documentElement.namespaceURI !== 'http://www.sitemaps.org/schemas/sitemap/0.9') throw Error('Invalid sitemap');
      return [...doc.querySelectorAll('urlset > url > loc')].map(el => el.textContent);
    }, await sitemap.text());
    assert.deepEqual(urls,[origin+'/',origin+'/guia.html']);
    for (const url of urls) {
      const res = await page.goto(local + new URL(url).pathname);
      assert.equal(res.status(),200);
      assert.equal(res.headers()['x-robots-tag'],undefined);
      assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),url);
      assert.ok(await page.locator('meta[name=description]').getAttribute('content'));
      assert.equal(await page.locator('meta[name=robots]').count(),0);
      if (url === origin+'/') assert.ok(await page.locator('meta[name=google-site-verification]').getAttribute('content'));
    }
    for (const path of ['/@demo','/u/demo','/?chat=demo','/?contact=demo','/?group=demo','/?channel=demo','/?open=saved']) {
      const res = await page.goto(local+path,{waitUntil:'domcontentloaded'});
      assert.equal(res.status(),200);
      assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex, nofollow');
      assert.equal(await page.locator('link[rel=canonical]').count(),0);
    }
    console.log('PASS Hosting SEO');
  } finally { await browser.close(); }
}
check().catch(error => {console.error(error);process.exitCode=1;});
