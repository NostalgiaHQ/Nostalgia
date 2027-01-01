// Builds the pictures Counter-Strike's bots spray (sprays/*.svg) into sprites/nostalgia_spray_<n>.spr, which our YaPB looks
// for by number. They are sprites of the server, not sprays of the game, so no player can pick one. Needs Google Chrome,
// which draws them.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { quantize } from '../src/shared/quantize.ts'
import { spriteTypes, writeSprite } from '../src/shared/sprite.ts'
import { SPRAY_PICTURES, SPRAY_SIZE, spraySprite } from "../src/games/cs16/bot-sprays.ts"

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const FONTS = {
  stencil: 'big-shoulders-stencil-latin-800-normal.woff2',
  label: 'chakra-petch-latin-700-normal.woff2'
}

/** Paint on a rough wall: edges that wander a little, and specks where the wall shows through. */
const PAINT = `<filter id="paint" filterUnits="userSpaceOnUse" x="0" y="0" width="128" height="128">
  <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="7" result="wander"/>
  <feDisplacementMap in="SourceGraphic" in2="wander" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="edge"/>
  <feTurbulence type="fractalNoise" baseFrequency=".3" numOctaves="3" seed="3"/>
  <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -16 11.6" result="worn"/>
  <feComposite in="edge" in2="worn" operator="in"/>
</filter>`

const font = (file: string) =>
  fs.readFileSync(path.join(ROOT, '../../../packages/theme/fonts', file)).toString('base64')

const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] })
try {
  const page = await browser.newPage({ viewport: { width: SPRAY_SIZE, height: SPRAY_SIZE } })
  const faces = Object.entries(FONTS).map(
    ([name, file]) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${font(file)})}`
  )
  for (const [index, name] of SPRAY_PICTURES.entries()) {
    const svg = fs
      .readFileSync(path.join(ROOT, 'sprays', `${name}.svg`), 'utf8')
      .replace('<g ', `${PAINT}<g filter="url(#paint)" `)
    await page.setContent(`<style>${faces.join('')}body{margin:0}svg{display:block}</style>${svg}`)
    await page.evaluate(() => document.fonts.ready)
    const png = await page.screenshot({ omitBackground: true })
    const data = Uint8Array.from(
      await page.evaluate(async source => {
        const image = new Image()
        image.src = source
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        const context = canvas.getContext('2d')!
        context.drawImage(image, 0, 0)
        return [...context.getImageData(0, 0, image.width, image.height).data]
      }, `data:image/png;base64,${png.toString('base64')}`)
    )
    const { palette, indices } = quantize({ width: SPRAY_SIZE, height: SPRAY_SIZE, data }, { dither: false })
    const sprite = writeSprite({
      width: SPRAY_SIZE,
      height: SPRAY_SIZE,
      frames: [indices],
      palette,
      type: spriteTypes.oriented,
      format: 'alphatest'
    })
    fs.writeFileSync(path.join(ROOT, spraySprite(index + 1)), sprite)
    console.log(`Wrote ${spraySprite(index + 1)} (${name})`)
  }
} finally {
  await browser.close()
}
