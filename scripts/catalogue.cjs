const {chromium} = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const catalogue = page.waitForResponse(r => r.url().endsWith('/api/books'));
    await page.goto(process.argv[2]);
    const response = await catalogue;
    assert.equal(response.status(), 200);
    const books = await response.json();
    assert.ok(books.length);
    await page.getByText(books[0].title, {exact:true}).first().waitFor();
    assert.equal(await page.locator('article').count(), books.length);
    console.log(response.url(), response.status(), books);
    await page.screenshot({path:'evidence/catalogue.png'});
    const order = page.waitForResponse(r => r.url().endsWith('/api/orders'));
    let message;
    page.once('dialog', async dialog => {
      message = dialog.message();
      await dialog.accept();
    });
    await page.getByText('Place demo order').first().click();
    const result = await order;
    const body = await result.json();
    assert.equal(result.status(), 201);
    assert.deepEqual(body.bookIds, [books[0].id]);
    assert.equal(message, 'Demo order accepted');
    console.log(result.url(), result.status(), body, message);
  } finally { await browser.close(); }
})();
