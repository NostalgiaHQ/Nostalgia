// Builds the advertisement's own picture (advert-poster.ts) into sprites/. Needs Google Chrome, which draws it.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { quantize } from '../src/shared/quantize.ts'
import { spriteTypes, writeSprite } from '../src/shared/sprite.ts'
import { paintPoster, POSTER, posterInput, posterText } from './advert-poster.ts'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const FONTS = {
  stencil: 'big-shoulders-stencil-latin-800-normal.woff2',
  label: 'chakra-petch-latin-700-normal.woff2'
}

export async function drawPoster(): Promise<Uint8Array> {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] })
  try {
    const page = await browser.newPage()
    const fonts = Object.entries(FONTS).map(([name, file]) => ({
      name,
      data: fs.readFileSync(path.join(ROOT, '../../../packages/theme/fonts', file)).toString('base64')
    }))
    await page.evaluate(async list => {
      for (const { name, data } of list) {
        document.fonts.add(await new FontFace(name, `url(data:font/woff2;base64,${data})`).load())
      }
    }, fonts)
    return Uint8Array.from(await page.evaluate(paintPoster, posterInput()))
  } finally {
    await browser.close()
  }
}

const { palette, indices, transparent } = quantize({ ...POSTER, data: await drawPoster() })
const sprite = writeSprite({
  ...POSTER,
  frames: [indices],
  palette,
  type: spriteTypes.oriented,
  // See-through where the paint is gone. The engine also lights such a sprite like the place it hangs in.
  format: transparent ? 'alphatest' : 'normal'
})
const folder = path.join(ROOT, 'sprites')
fs.writeFileSync(path.join(folder, 'nostalgia_advert.spr'), sprite)
fs.writeFileSync(path.join(folder, 'nostalgia_advert.json'), JSON.stringify({ text: posterText() }, null, 2) + '\n')
console.log(`Wrote ${path.join(folder, 'nostalgia_advert.spr')}`)
