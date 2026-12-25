const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
});
after(async () => browser?.close());

const initial = {
  rooms: [{ id: 'room', name: 'Office', xCm: 150, yCm: 300, widthCm: 500, heightCm: 400 }],
  selectedRoomIds: ['room'], globalWallThicknessCm: 12, panX: 1000, panY: 1500, zoom: 1,
  objectDefs: [{ id: 'desk', name: 'Desk', widthCm: 160, heightCm: 80 }],
  placedObjects: [{ id: 'item', defId: 'desk', roomId: 'room', xCm: 300, yCm: 470 }],
  wallOpenings: [],
};

async function editor(t, width = 390, height = 844, mobile = true) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });

  // Exercise the same static export and base path as GitHub Pages, without a server.
  const url = 'http://localhost/BasedPlanning/';
  await page.route(url + '**', route => {
    const file = route.request().url().slice(url.length).split('?')[0] || 'index.html';
    return route.fulfill({ path: path.join(__dirname, '../out', file) });
  });
  await page.addInitScript(seed => {
    localStorage.setItem('basedplanning_app_state', JSON.stringify(seed));
  }, initial);
  await page.goto(url);
  const room = page.locator('rect[data-room-id="room"]');
  await room.waitFor();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: points.map(([x, y, id = 1]) => ({ x, y, id })),
  });
  const settle = () => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('basedplanning_app_state')));
  await settle();
  return { page, room, touch, settle, saved };
}

function closeTo(value, expected) {
  assert.ok(Math.abs(value - expected) < 0.1, `expected ${expected}, got ${value}`);
}

for (const [width, height] of [[390, 844], [844, 390]]) {
  test(`one-to-one pan and anchored pinch at ${width}x${height}`, async t => {
    const { room, touch, settle, saved } = await editor(t, width, height);
    const start = await room.boundingBox();
    await touch('touchStart', [80, 310]);
    await touch('touchMove', [180, 260]);
    await settle();
    const panned = await room.boundingBox();
    closeTo(panned.x, start.x + 100);
    closeTo(panned.y, start.y - 50);
    assert.equal((await saved()).panX, initial.panX);
    await touch('touchEnd');
    await settle();

    const x = Math.round(panned.x + 20);
    const y = Math.round(panned.y + 20);
    await touch('touchStart', [x, y], [x + 100, y, 2]);
    await touch('touchMove', [x - 25, y + 10], [x + 125, y + 10, 2]);
    await touch('touchEnd');
    await settle();
    const zoomed = await room.boundingBox();
    closeTo(zoomed.x + (x + 50 - panned.x) * 1.5, x + 50);
    closeTo(zoomed.y + (y - panned.y) * 1.5, y + 10);
    const state = await saved();
    closeTo(state.zoom, 1.5);
    assert.deepEqual(state.rooms, initial.rooms);
    assert.deepEqual(state.selectedRoomIds, initial.selectedRoomIds);
  });
}

test('adding a finger cancels the room edit and lifting it continues panning', async t => {
  const { page, room, touch, settle, saved } = await editor(t);
  const start = await room.boundingBox();
  await touch('touchStart', [94, 395]);
  await touch('touchMove', [134, 415]);
  await settle();
  closeTo((await room.boundingBox()).x, start.x + 40);
  await touch('touchStart', [134, 415], [254, 415, 2]);
  await touch('touchMove', [154, 425], [274, 425, 2]);
  await touch('touchEnd', [274, 425, 2]);
  await touch('touchMove', [184, 435]);
  await touch('touchEnd');
  await settle();
  const end = await room.boundingBox();
  closeTo(end.x, start.x + 50);
  closeTo(end.y, start.y + 20);
  assert.deepEqual((await saved()).rooms, initial.rooms);
  assert.ok(await page.getByTitle('Undo (Ctrl+Z)').isDisabled());
});

test('resize from the padded target uses only the finger delta and is undoable once', async t => {
  const { page, room, touch, settle, saved } = await editor(t);
  const start = await room.boundingBox();
  const x = Math.round(start.x + start.width + 10);
  const y = Math.round(start.y + start.height + 8);
  await touch('touchStart', [x, y]);
  await touch('touchMove', [x + 20, y + 10]);
  await touch('touchMove', [x + 45, y + 35]);
  await touch('touchEnd');
  await settle();
  const resized = await room.boundingBox();
  closeTo(resized.x, start.x);
  closeTo(resized.width, start.width + 45);
  closeTo(resized.height, start.height + 35);
  await page.keyboard.press('Control+z');
  await settle();
  assert.deepEqual((await saved()).rooms, initial.rooms);
  assert.ok(await page.getByTitle('Undo (Ctrl+Z)').isDisabled());
  await page.keyboard.press('Control+y');
  await settle();
  closeTo((await room.boundingBox()).width, resized.width);
});

test('cancellation discards an object preview and the next tap still selects it', async t => {
  const { page, touch, settle, saved } = await editor(t);
  const item = page.locator('[data-placed-id="item"]');
  const start = await item.boundingBox();
  const x = Math.round(start.x + start.width / 2);
  const y = Math.round(start.y + start.height / 2);
  await touch('touchStart', [x, y]);
  await touch('touchMove', [x + 20, y + 12]);
  await settle();
  closeTo((await item.boundingBox()).x, start.x + 20);
  await touch('touchCancel');
  await settle();
  closeTo((await item.boundingBox()).x, start.x);
  await page.touchscreen.tap(x, y);
  await settle();
  const state = await saved();
  assert.equal(state.selectedObjectId, 'item');
  assert.deepEqual(state.placedObjects, initial.placedObjects);
  assert.ok(await page.getByTitle('Undo (Ctrl+Z)').isDisabled());
});

test('pinching between measurement taps never places a point', async t => {
  const { page, touch, settle } = await editor(t);
  await page.getByTitle('Measure tool (M)').tap();
  const marks = page.locator('svg[viewBox="0 0 10000 10000"] circle');
  await page.touchscreen.tap(140, 400);
  await touch('touchStart', [100, 400], [200, 400, 2]);
  await touch('touchMove', [80, 400], [220, 400, 2]);
  await touch('touchEnd');
  await settle();
  assert.equal(await marks.count(), 1);
  await page.touchscreen.tap(260, 400);
  await settle();
  assert.equal(await marks.count(), 2);
});

test('locking a room allows a one-finger pan over it and the percentage resets the view', async t => {
  const { page, room, touch, settle, saved } = await editor(t);
  await page.getByTitle('Lock all rooms').tap();
  await settle();
  assert.equal(await page.locator('[data-resize-handle]').count(), 0);
  const start = await room.boundingBox();
  await touch('touchStart', [94, 395]);
  // A fast swipe must not swallow the first toolbar tap that follows.
  await touch('touchMove', [164, 430]);
  await touch('touchEnd');
  await settle();
  closeTo((await room.boundingBox()).x, start.x + 70);
  assert.equal((await saved()).rooms[0].xCm, initial.rooms[0].xCm);
  await page.getByLabel('Zoom in').tap();
  await settle();
  closeTo((await saved()).zoom, 1.2);
  await page.getByTitle('Reset view', { exact: true }).tap();
  await settle();
  const { panX, panY, zoom } = await saved();
  assert.deepEqual([panX, panY, zoom], [50, 50, 1]);
});

test('toolbar controls fit a single row in portrait and landscape', async t => {
  const { page, settle } = await editor(t);
  for (const width of [320, 360, 390, 672, 704, 768, 800, 844, 928]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 390 });
    await settle();
    const menu = await page.getByTitle('Menu', { exact: true }).boundingBox();
    const properties = await page.getByTitle('Properties', { exact: true }).boundingBox();
    assert.ok(menu.width >= 32 && menu.x >= 0);
    assert.ok(properties.width >= 32 && properties.x + properties.width <= width + 0.1);
    closeTo(properties.y, menu.y);
    const zoom = await page.getByLabel('Zoom in').boundingBox();
    const centerY = bounds => bounds.y + bounds.height / 2;
    assert.ok(Math.abs(centerY(zoom) - centerY(menu)) < 1);
  }
});

test('desktop middle-drag and wheel preserve the room and zoom around the cursor', async t => {
  const { page, room, settle, saved } = await editor(t, 1440, 900, false);
  const start = await room.boundingBox();
  const x = Math.round(start.x + 30);
  const y = Math.round(start.y + 30);
  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(x + 75, y + 25, { steps: 4 });
  await page.mouse.up({ button: 'middle' });
  await settle();
  const panned = await room.boundingBox();
  closeTo(panned.x, start.x + 75);
  closeTo(panned.y, start.y + 25);
  await page.mouse.wheel(0, -100);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('basedplanning_app_state')).zoom > 1);
  const zoomed = await room.boundingBox();
  closeTo(zoomed.x + (x - start.x) * 1.1, x + 75);
  closeTo(zoomed.y + (y - start.y) * 1.1, y + 25);
  assert.deepEqual((await saved()).rooms, initial.rooms);
  await page.mouse.click(x + 75, y + 25, { button: 'left' });
  await settle();
  assert.deepEqual((await saved()).selectedRoomIds, ['room']);
});
