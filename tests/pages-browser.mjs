import { preview } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

const base = '/Frontier_Skies/'
const live = process.argv.includes('--live')
const server = live ? null : await preview({ base, preview: { host: '127.0.0.1', port: 4268 } })
const root = live ? 'https://olivialaborde.github.io' + base : server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: 'chrome', headless: true })
mkdirSync('tests/output', { recursive: true })
try {
  if (!live) {
    const film = await browser.newPage({ viewport: { width: 390, height: 844 } })
    await film.goto(root + 'showcase/index.html')
    await film.waitForSelector('video')
    await film.screenshot({ path: 'tests/output/5g-mobile.jpg' })
    assert.equal(await film.locator('header a').evaluate((a) => a.href), root)
    assert.ok(await film.evaluate(() => document.body.scrollWidth <= window.innerWidth))
    const metadata = await film.locator('video').evaluate(async (v) => {
      v.muted = true
      await v.play()
      return [v.duration, v.videoWidth, v.videoHeight]
    })
    assert.ok(metadata[0] > 20 && metadata[1] >= 1280)
    await film.waitForFunction(() => document.querySelector('video').currentTime > 0.2)
    await film.locator('video').evaluate((v) => {
      v.currentTime = v.duration * 0.8
    })
    await film.waitForFunction(() => {
      const v = document.querySelector('video')
      return (
        !v.seeking &&
        v.currentTime > v.duration * 0.8 + 0.2 &&
        v.getVideoPlaybackQuality().totalVideoFrames > 4
      )
    })
    console.log('Showcase playback and seek passed', metadata)
    await film.close()
  }
  for (const renderer of ['WebGPU', 'WebGL 2']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    const seen = new Set()
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error' || /GPUValidationError|compilation failed|GL_INVALID/.test(m.text()))
        errors.push(m.text().slice(0, 160))
    })
    page.on('requestfailed', (r) => errors.push(r.url() + ' ' + r.failure()?.errorText))
    page.on('response', (r) => {
      if (!/^https?:/.test(r.url())) return
      const path = new URL(r.url()).pathname
      if (!path.startsWith(base) || r.status() >= 400) errors.push(r.status() + ' ' + r.url())
      if (path.endsWith('.wasm') && !r.headers()['content-type']?.includes('application/wasm'))
        errors.push('Unexpected MIME type ' + path)
      seen.add(path)
    })
    try {
      const url = new URL(root)
      if (renderer === 'WebGL 2') url.searchParams.set('renderer', 'webgl')
      await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 60000 })
      await page.waitForSelector('body.ready', { state: 'attached', timeout: 90000 })
      assert.ok((await page.locator('#diagnostics').textContent()).includes(renderer))
      if (!live) {
        const readyTime = () =>
          page.evaluate(() => Math.round(performance.getEntriesByName('frontier-10')[0].startTime))
        const cold = await readyTime()
        await page.reload({ waitUntil: 'domcontentloaded' })
        await page.waitForSelector('body.ready', { state: 'attached', timeout: 90000 })
        console.log(renderer, 'local production ready ms · fresh context', cold, 'reload', await readyTime())
      }
      await page.click('#play')
      await page.waitForSelector('body.locked', { state: 'attached' })
      for (const key of ['b', 'Tab']) await page.keyboard.press(key)
      await page.waitForSelector('body.palette', { state: 'attached' })
      assert.ok((await page.locator('[data-piece]').count()) >= 157)
      await page.locator('#piece-search').fill('Furnished retreat')
      await page.keyboard.press('Enter')
      await page.waitForSelector('body.locked', { state: 'attached' })
      assert.equal(await page.locator('#partname').getAttribute('data-tool'), 'retreat')
      await page.keyboard.press('b')
      await page.keyboard.press('f')
      await page.waitForFunction(() =>
        document.querySelector('#mode').textContent.toLowerCase().includes('free'),
      )
      assert.equal(await page.inputValue('#world'), 'aether')
      await page.keyboard.down('Shift')
      await page.keyboard.down('e')
      await page.waitForFunction(() => parseFloat(document.querySelector('#altitude').innerText) > 345)
      await page.keyboard.up('e')
      await page.keyboard.up('Shift')
      await page.screenshot({
        path: 'tests/output/pages-' + (live ? 'live-' : 'local-') + renderer + '.jpg',
        quality: 95,
      })
      await page.keyboard.press('r')
      await page.waitForFunction(
        () => Math.abs(parseFloat(document.querySelector('#altitude').innerText) - 216) < 2,
      )
      assert.ok(seen.has(base + 'mark.svg'))
      assert.ok([...seen].some((x) => x.endsWith('.wasm') && x.includes('HavokPhysics')))
      assert.equal([...seen].filter((x) => x.endsWith('.jpg')).length, 6)
      if (renderer === 'WebGPU')
        for (const name of ['glslang', 'twgsl']) assert.ok(seen.has(base + 'compiler/' + name + '.wasm'))
      if (!live) {
        // Exercise the separate preview worker through the deployed subpath.
        await page.keyboard.press('h')
        await page.click('#manage-worlds')
        await page.click('#wm-new')
        await page.fill('#wm-seed', 'Azure Rise')
        await page.waitForSelector('#wm-submit:enabled')
        await page.waitForFunction(() => document.querySelector('#wm-image').naturalWidth === 640)
        await page.click('#wm-submit')
        await page.waitForURL(/slot=/)
        await page.waitForSelector('body.ready', { state: 'attached', timeout: 90000 })
        assert.equal(new URL(page.url()).pathname, base)
        assert.equal(await page.inputValue('#world'), 'slot')
        assert.ok((await page.locator('#diagnostics').textContent()).includes(renderer))
        console.log('Pages preview worker and named save passed', renderer)
      }
      assert.ok(![...seen].some((path) => path.includes('/showcase/')))
      assert.deepEqual(errors, [])
      console.log(root, renderer, seen.size, 'paths checked, catalogue, free camera and reset passed')
    } catch (e) {
      console.error(
        errors.slice(0, 8),
        [...seen].filter((x) => !x.includes('assets/')),
      )
      throw e
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
  server?.httpServer.close()
}
