import assert from 'node:assert/strict'

// Disposable Chrome context only. Advance the rolling backup timer without
// speeding up rendering, the simulation clock or any other timers.
export async function recovery({
  page,
  url,
  ready,
  click,
  open,
  photos,
  pose,
  key,
  hour,
  lock,
  nav,
  inserted,
}) {
  await page.addInitScript(() => {
    const interval = window.setInterval
    window.setInterval = function (f, t, ...args) {
      if (t === 600000) window.roll = f
      return interval(f, t, ...args)
    }
  })
  const timing = async () => {
    await ready()
    const ms = await page.evaluate(() =>
      performance
        .getEntriesByType('mark')
        .filter((e) => e.name.startsWith('frontier-'))
        .map((e) => Math.round(e.startTime)),
    )
    assert.equal(ms.length, 10)
    return ms.join(', ')
  }
  const saved = () =>
    page.waitForFunction(
      () =>
        window.sim.book.storage === 'Saved locally' &&
        window.sim.store.status === 'Saved locally' &&
        window.sim.build.saveStatus === 'Saved',
    )
  const text = (s) => page.waitForSelector('#wm-message:has-text("' + s + '")')
  const load = async () => {
    await page.reload()
    await ready()
  }
  const play = async () => {
    await page.click('#play')
    await lock()
  }
  const act = (label) => page.locator('#place-list button').getByText(label, { exact: true }).first().click()
  const name = async (v) => {
    await page.fill('#place-form input', v)
    await key('Enter')
    await saved()
  }
  const position = () =>
    page.evaluate(() => {
      const { x, y, z, yaw, pitch, airborne } = window.sim.player
      return [x, y, z, yaw, pitch, airborne]
    })
  const checkPhoto = () =>
    page.waitForFunction(() => {
      const image = document.querySelector('#wm-photo')
      return image.naturalWidth === 960 && image.naturalHeight === 540
    })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('#journey').value >= 2)
  await photos('loading')
  console.log('Cold ready milestones ms', await timing())
  await page.reload()
  console.log('Warm ready milestones ms', await timing())
  await play()
  await key('f')
  await hour(6.4)
  await pose(-1230, 185, -1880, 0.97, 0.22)
  const first = await position()
  await key('u')
  await page.click('#places-tab')
  await name('Sunrise')
  await act('Rename')
  await name('Glasslands at dawn')
  await act('Course')
  await saved()
  await key('u')
  await pose(-418, 3.4, -324, 1.43, -0.04)
  await key('u')
  await name('Stillwater')
  await page.click('#zoom-fit')
  await photos('places')
  await page.locator('#place-list button').getByText('Return', { exact: true }).last().click()
  await page.waitForSelector('#atlas', { state: 'hidden' })
  assert.deepEqual(await position(), first)
  await key('p')
  await photos('arrival')
  await key('p')
  await key('h')
  await open('#manage-worlds')
  await checkPhoto()
  await click('view')
  await page.waitForSelector('#wm-landscape', { state: 'hidden' })
  await click('view')
  await click('remember')
  await text('Return saved')
  await click('rolling')
  await text('First backup saved')
  await photos('library')
  await page.fill('#wm-search', 'kestrel')
  assert.equal(await page.locator('.wm-card').count(), 1)
  await page.fill('#wm-search', '')
  await page.selectOption('#wm-sort', 'name')
  await page.click('[data-id="direct:aether:71403"]')
  await click('backup')
  await text('Local backup saved')
  const manual = await page.locator('.wm-card[aria-pressed=true]').getAttribute('data-id')
  await load()
  assert.deepEqual(await position(), first)
  assert.equal(await page.evaluate(() => window.sim.climate.hour), 6.4)
  console.log('View, photo, course, rename, sorting and parked resume passed.')
  await play()
  await key('u')
  await page.click('#places-tab')
  await act('Remove')
  await act('Confirm removal')
  await saved()
  await key('u')
  await page.evaluate(() => {
    window.sim.player.reset()
    const [v] = window.sim.book.places
    const part = {
      kind: 'floor',
      id: 'new-deck',
      x: v.x,
      y: v.y,
      z: v.z,
      rot: 0,
      rise: 1,
      active: false,
      finish: 0,
    }
    window.project.edit([], [part])
  })
  await saved()
  const launch = await position()
  await key('u')
  await act('Return')
  await page.waitForSelector('#place-message:has-text("blocked")')
  assert.deepEqual(await position(), launch)
  await photos('obstructed')
  await key('u')
  await load()
  await text('parking spot is blocked')
  assert.deepEqual(await position(), launch)
  await click('remember')
  await text('Return cleared')
  await click('close')
  const put = async (n) => {
    await page.evaluate((n) => window.sim.book.pack('Tray ' + n), n)
    await saved()
  }
  const rotate = () => page.evaluate(() => window.roll())
  for (let i = 1; i <= 4; i++) {
    await put(i)
    await rotate()
  }
  const ids = () =>
    page.evaluate(async () => {
      const { list } = await import('/src/worlds/catalog.ts')
      return (await list()).filter((c) => c.backup).map((c) => c.id)
    })
  const good = await ids()
  assert.equal(good.length, 4)
  assert.ok(good.includes(manual))
  await put(5)
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === 'journal') {
        IDBObjectStore.prototype.add = add
        throw new DOMException('full', 'QuotaExceededError')
      }
      return add.apply(this, args)
    }
  })
  await rotate()
  assert.deepEqual(await ids(), good)
  await rotate()
  assert.notDeepEqual(await ids(), good)
  console.log('Rolling history capped at three. Manual backup survived rotation and quota rollback.')
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'surfaces') {
        IDBObjectStore.prototype.put = put
        throw new DOMException('full', 'QuotaExceededError')
      }
      return put.apply(this, args)
    }
    const { store } = window.sim
    store.mine.stamp({ x: -614, y: 200, z: -1388 }, 2, false)
    store.mine.finish()
    store.save(true)
    store.save('landscape')
  })
  await page.waitForSelector('#save-state:has-text("Unsaved edits")')
  await open()
  await text('Storage full')
  await photos('retry')
  await click('retry')
  await text('All pending edits saved')
  await saved()
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      const req = put.apply(this, args)
      if (this.name === 'journal') {
        IDBObjectStore.prototype.put = put
        this.transaction.abort()
      }
      return req
    }
    window.sim.book.pack('Not committed')
  })
  await page.waitForFunction(() => window.sim.book.storage === 'Save failed')
  page.once('dialog', async (d) => d.accept())
  await load()
  await text('previous save may have been interrupted')
  assert.equal(await page.evaluate(() => window.sim.book.cargo.size), 5)
  assert.ok(await page.evaluate(() => window.sim.store.mine.blocks.size > 0))
  await photos('interrupted')
  await page.click('[data-list=backups]')
  await page.evaluate(async (manual) => {
    const { openStorage, commit } = await import('/src/worlds/database.ts')
    const db = await openStorage('')
    const tx = db.transaction('journal', 'readwrite')
    const id = document.querySelector('.wm-card:not([data-id="' + manual + '"])').dataset.id
    await commit(tx, () => tx.objectStore('journal').delete('kestrel:v1:' + id))
    db.close()
  }, manual)
  await page
    .locator('.wm-card:not([data-id="' + manual + '"])')
    .first()
    .click()
  await click('open')
  await text('integrity check failed')
  await page.click('[data-id="' + manual + '"]')
  await click('open')
  await inserted()
  await nav('#wm-open')
  assert.equal(await page.evaluate(() => window.sim.book.places.length), 2)
  assert.equal(await page.evaluate(() => window.sim.book.cargo.size), 0)
  assert.equal(await page.evaluate(() => window.sim.currentWorld.stop), undefined)
  console.log(
    'Quota retry, aborted journal recovery, corrupt backup refusal and private places in independent copy passed.',
  )
}
