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

async function editor(t, width = 390, height = 844, mobile = true, locale = "en-US", seed = initial) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile, locale });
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
    if (!localStorage.getItem('basedplanning_app_state')) localStorage.setItem('basedplanning_app_state', JSON.stringify(seed));
  }, seed);
  await page.goto(url);
  page.setDefaultTimeout(4500);
  const room = page.locator('rect[data-room-id="room"]');
  await page.locator('.drawing > svg').waitFor();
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
    const fitted = await saved();
    await touch('touchStart', [20, 310]);
    await touch('touchMove', [120, 260]);
    await settle();
    const panned = await room.boundingBox();
    closeTo(panned.x, start.x + 100);
    closeTo(panned.y, start.y - 50);
    assert.equal((await saved()).panX, fitted.panX);
    await touch('touchEnd');
    await settle();

    const x = Math.round(panned.x + 20);
    const y = Math.round(panned.y + 20);
    await touch('touchStart', [x, y], [x + 100, y, 2]);
    await touch('touchMove', [x - 25, y + 10], [x + 125, y + 10, 2]);
    await touch('touchEnd');
    await settle();
    const zoomed = await room.boundingBox();
    // Check geometry at the center, independent of the constant-width outline.
    closeTo(zoomed.x + zoomed.width/2, x+50 + (panned.x+panned.width/2-x-50)*1.5);
    closeTo(zoomed.y + zoomed.height/2, y+10 + (panned.y+panned.height/2-y)*1.5);
    const state = await saved();
    closeTo(state.zoom, fitted.zoom * 1.5);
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
  await touch('touchMove', [x - 45, y + 35]);
  await touch('touchEnd');
  await settle();
  const resized = await room.boundingBox();
  closeTo(resized.x, start.x);
  closeTo(resized.width, start.width - 45);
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
  // Selection thickens the outline. Check translation at the center on both axes.
  const preview = await item.boundingBox();
  closeTo(preview.x + preview.width/2, start.x + start.width/2 + 20);
  closeTo(preview.y + preview.height/2, start.y + start.height/2 + 12);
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
  const fitted = await saved();
  await page.getByLabel('Zoom in').tap();
  await settle();
  closeTo((await saved()).zoom, fitted.zoom + 0.2);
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
  const beforeZoom = (await saved()).zoom;
  await page.mouse.wheel(0, -100);
  await page.waitForFunction(z => JSON.parse(localStorage.getItem('basedplanning_app_state')).zoom > z, beforeZoom);
  const zoomed = await room.boundingBox();
  closeTo(zoomed.x + (x - start.x) * 1.1, x + 75);
  closeTo(zoomed.y + (y - start.y) * 1.1, y + 25);
  assert.deepEqual((await saved()).rooms, initial.rooms);
  await page.mouse.click(x + 75, y + 25, { button: 'left' });
  await settle();
  assert.deepEqual((await saved()).selectedRoomIds, ['room']);
});

test('a saved plan is fitted on load, on request and on reload without modifying its geometry', async t => {
  const seed = { ...initial, panX: -60000, zoom: 7,
    rooms: [...initial.rooms, { ...initial.rooms[0], id:'two', xCm:3200, yCm:1400 }],
    placedObjects: [{...initial.placedObjects[0], xCm:4000, rotationDeg:45}] };
  const { page, room, settle, saved } = await editor(t,390,844,true,'en-GB',seed);
  const start = await room.boundingBox();
  const item = await page.locator('[data-placed-id="item"]').boundingBox();
  assert.ok(start.x >= 30 && item.x + item.width <= 360);
  assert.ok(item.x + item.width - start.x > 280);
  await page.getByTitle('Reset view').tap();
  await settle();
  assert.equal((await saved()).zoom,1);
  await page.getByTitle('Fit plan').tap();
  await settle();
  closeTo((await room.boundingBox()).x,start.x);
  await page.getByTitle('Reset view').tap();
  await settle();
  await page.reload();
  await room.waitFor();
  await settle();
  closeTo((await room.boundingBox()).x,start.x);
  assert.deepEqual((await saved()).rooms,seed.rooms);
  assert.deepEqual((await saved()).placedObjects,seed.placedObjects);
  assert.ok(await page.getByTitle('Undo (Ctrl+Z)').isDisabled());
});

test('German browser, synchronized dimensions and deletion with undo', async t => {
  const seed = { ...initial, wallOpenings: [{id:'o',roomId:'room',wall:'north',type:'door',positionCm:40,widthCm:90}] };
  const {page, room, touch, settle, saved} = await editor(t,390,844,true,'de-AT',seed);
  const start = await room.boundingBox();
  const x = Math.round(start.x+start.width), y = Math.round(start.y+start.height);
  await touch('touchStart',[x,y]);
  await touch('touchMove',[x-30,y-20]);
  await touch('touchEnd');
  await settle();
  const resized = (await saved()).rooms[0];
  assert.ok(resized.widthCm < 500);
  await page.getByTitle('Eigenschaften',{exact:true}).tap();
  const sheet = page.getByRole('dialog',{name:'Eigenschaften'});
  assert.equal(await page.locator('html').getAttribute('lang'),'de');
  closeTo(Number(await sheet.locator('input[type=number]').first().inputValue()), resized.widthCm);
  const depth = sheet.getByLabel('Tiefe', {exact:false}).first();
  await depth.fill('450');
  await depth.blur();
  await settle();
  const changed = await saved();
  assert.equal(changed.rooms[0].heightCm,450);
  assert.equal(changed.rooms[0].widthCm,resized.widthCm);
  page.once('dialog',d=>d.accept());
  await sheet.getByText('Raum löschen',{exact:true}).tap();
  await settle();
  const removed = await saved();
  assert.equal(removed.rooms.length+removed.wallOpenings.length+removed.placedObjects.length,0);
  assert.equal(removed.objectDefs.length,1);
  await page.getByTitle('Rückgängig (Strg+Z)').tap();
  await settle();
  assert.deepEqual((await saved()).placedObjects,initial.placedObjects);
  assert.deepEqual((await saved()).wallOpenings,seed.wallOpenings);
});

test('room actions duplicate contents into free space and long press selects multiple rooms', async t => {
  const seed = {...initial, wallOpenings:[{id:'door',roomId:'room',wall:'north',type:'door',widthCm:90,positionCm:40}]};
  const {page,room,touch,settle,saved}=await editor(t,390,844,true,'en-US',seed);
  await page.getByTitle('Duplicate selection').tap();
  await settle();
  const copy = await saved();
  assert.equal(copy.rooms.length,2);
  const [a,b]=copy.rooms;
  assert.ok(b.xCm >= a.xCm+a.widthCm || b.yCm >= a.yCm+a.heightCm);
  assert.equal(copy.placedObjects[1].roomId,b.id);
  assert.equal(copy.wallOpenings[1].roomId,b.id);
  assert.notEqual(copy.wallOpenings[1].id,copy.wallOpenings[0].id);
  const pos=await room.boundingBox();
  const hit = [Math.round(pos.x+pos.width*0.25),Math.round(pos.y+pos.height*0.25)];
  await touch('touchStart',hit);
  await page.getByTitle('Done').waitFor();
  await touch('touchEnd');
  await settle();
  assert.equal((await saved()).selectedRoomIds.length,2);
  await page.touchscreen.tap(...hit);
  await settle();
  assert.deepEqual((await saved()).selectedRoomIds,[b.id]);
  await page.getByTitle('Done').tap();
  await page.getByTitle('Doors & windows',{exact:true}).tap();
  await settle();
  const dialog=page.getByRole('dialog');
  const box=await dialog.boundingBox();
  const header=await dialog.locator('.panel-header').boundingBox();
  await touch('touchStart',[185,header.y+10]);
  await touch('touchMove',[185,header.y-100]);
  await touch('touchEnd');
  await settle();
  assert.ok((await dialog.boundingBox()).height > box.height+100);
});

test('English fallback, furniture actions, local theme and controls on a small device', async t => {
  const {page,settle,saved}=await editor(t,320,640,true,'fr-FR');
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  await page.locator('[data-placed-id="item"]').tap();
  await page.getByRole('button',{name:'Rotate 90°'}).tap();
  await settle();
  assert.equal((await saved()).placedObjects[0].rotationDeg,90);
  await page.getByTitle('Move item').tap();
  await page.getByTitle('Right',{exact:true}).tap();
  await settle();
  assert.equal((await saved()).placedObjects[0].xCm,301);
  await page.getByTitle('Done').tap();
  await page.getByTitle('Menu',{exact:true}).tap();
  const dialog=page.getByRole('dialog');
  await dialog.getByText('Project settings',{exact:true}).tap();
  await dialog.getByText('Dark mode',{exact:true}).tap();
  await settle();
  await page.reload();
  await page.locator('main[data-theme=dark]').waitFor();
  await settle();
  assert.equal((await saved()).placedObjects[0].xCm,301);
  assert.equal(await page.locator('.selection').evaluate(el=>el.scrollWidth <= el.clientWidth),true);
});

test('first room and adjacent rooms are fitted and the selected walls are dimensioned', async t => {
  const {page, settle, saved} = await editor(t,320,640,true,'de-DE', { rooms: [] });
  await page.getByText('Raum anlegen').tap();
  const dialog = page.getByRole('dialog');
  for (const name of ['Küche','Flur']) {
    await dialog.getByLabel('Raumname').fill(name);
    await dialog.getByText('Raum hinzufügen',{exact:true}).tap();
    await settle();
    const boxes = await page.locator('rect[data-room-id]').evaluateAll(els => els.map(el=>el.getBoundingClientRect()));
    assert.equal(boxes.length, name === 'Küche' ? 1 : 2);
    for (const b of boxes) assert.ok(b.left > 12 && b.right < 308 && b.top > 80 && b.bottom < 560);
    if (boxes.length === 1) {
      assert.ok(boxes[0].width > 200);
      assert.equal(await page.locator('[data-dimension="north"]').textContent(),'300 cm');
      assert.equal(await page.locator('[data-dimension="west"]').textContent(),'400 cm');
      await page.getByTitle('Menü',{exact:true}).tap();
    }
  }
  const [a,b] = (await saved()).rooms;
  assert.ok(b.xCm >= a.xCm+a.widthCm+24 || b.yCm >= a.yCm+a.heightCm+24);
  for (const selector of ['.selection','.toolbar']) {
    assert.ok(await page.locator(selector).evaluate(el=>el.scrollWidth <= el.clientWidth));
  }
});

test('grid snapping, resizing and optional furniture movement persist on reload', async t => {
  const {page, room, settle, saved, touch} = await editor(t);
  const dialog = page.getByRole('dialog');
  assert.equal(await page.locator('[data-grid]').count(),0);
  await page.getByTitle('Menu',{exact:true}).tap();
  await dialog.getByText('Project settings',{exact:true}).tap();
  await dialog.getByText('Show 10 cm grid').tap();
  await dialog.getByText('Snap to grid').tap();
  await dialog.getByRole('button',{name:'Close',exact:true}).tap();
  await page.reload();
  await page.locator('[data-grid="10"]').waitFor();
  await settle();
  const drag = async (x,y,dx,dy) => {
    await touch('touchStart',[x,y]);
    await touch('touchMove',[x+dx,y+dy]);
    await touch('touchEnd');
    await settle();
  };
  const b = await room.boundingBox();
  await drag(b.x+35,b.y+38,21,16);
  const next = await saved();
  const r = next.rooms[0], p = next.placedObjects[0];
  assert.ok(r.xCm > 150 && r.yCm > 300);
  closeTo(r.xCm%10,0);
  closeTo(r.yCm%10,0);
  closeTo(p.xCm-r.xCm,150);
  closeTo(p.yCm-r.yCm,170);
  const moved = await room.boundingBox();
  await drag(moved.x+moved.width,moved.y+moved.height,-34,-23);
  const resized = (await saved()).rooms[0];
  assert.ok(resized.widthCm < 500 && resized.heightCm < 400);
  closeTo(resized.widthCm%10,0);
  closeTo(resized.heightCm%10,0);
  await page.getByTitle('Menu',{exact:true}).tap();
  await dialog.getByText('Project settings',{exact:true}).tap();
  await dialog.getByText('Move furniture with rooms').tap();
  await dialog.getByRole('button',{name:'Close',exact:true}).tap();
  await drag(moved.x+35,moved.y+38,-19,10);
  const changed = await saved();
  assert.ok(changed.rooms[0].xCm < r.xCm);
  assert.deepEqual(changed.placedObjects[0],p);
});

test('desktop group movement keeps spacing at the boundary, respects locks and supports undo', async t => {
  const rooms = [
    initial.rooms[0],
    {...initial.rooms[0], id:'second',xCm:5, yCm:780},
    {...initial.rooms[0], id:'third',xCm:740, yCm:300,locked:true},
  ];
  const seed = {...initial, rooms, selectedRoomIds:rooms.map(r=>r.id)};
  const {page, settle, saved} = await editor(t,1280,800,false,'en-US',seed);
  await page.keyboard.press('Shift+ArrowLeft');
  await settle();
  const moved = await saved();
  assert.deepEqual(moved.rooms.map(r=>r.xCm),[145,0,740]);
  assert.equal(moved.placedObjects[0].xCm,295);
  await page.keyboard.press('Control+z');
  await settle();
  assert.deepEqual((await saved()).rooms,rooms);
  assert.deepEqual((await saved()).placedObjects,initial.placedObjects);
});

test('angled wall labels and grid alignment use the rendered geometry', async t => {
  const seed = {...initial,
    rooms:[{...initial.rooms[0],wallLengths:{south:430}}],
    placedObjects:[{...initial.placedObjects[0],rotationDeg:45}]};
  const {page,touch,settle,saved}=await editor(t,390,844,true,'en-US',seed);
  assert.equal(await page.locator('[data-dimension="south"]').textContent(),'430 cm');
  await page.getByTitle('Menu',{exact:true}).tap();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Project settings',{exact:true}).tap();
  await dialog.getByText('Show 10 cm grid').tap();
  await dialog.getByText('Snap to grid').tap();
  await dialog.getByRole('button',{name:'Close',exact:true}).tap();
  const box = await page.locator('[data-placed-id="item"]').boundingBox();
  await touch('touchStart',[box.x+box.width/2,box.y+box.height/2]);
  await touch('touchMove',[box.x+box.width/2+21,box.y+box.height/2+13]);
  await touch('touchEnd');
  await settle();
  const p = (await saved()).placedObjects[0];
  const half = 120 / Math.sqrt(2);
  for (const v of [p.xCm+80-half,p.yCm+40-half]) closeTo(v,10*Math.round(v/10));
});
