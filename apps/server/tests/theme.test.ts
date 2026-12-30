import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { GAME_MODES } from '../src/shared/modes.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
// The shared theme, Nostalgia Server's styles and the website's (its in-game screens, under components/game, keep one dark
// look over the game and are checked by their own tests).
const FOLDERS = [
  'packages/theme/scss',
  'packages/theme/scss/glass',
  'apps/server/src/renderer/styles',
  'apps/web/app',
  'apps/web/components'
]
/** The glass look's tokens, which Nostalgia Server shares with the play pages. */
const GLASS = 'packages/theme/scss/glass'

test('styles take every colour from the theme tokens', () => {
  const literals: string[] = []
  for (const folder of FOLDERS) {
    for (const file of fs.readdirSync(path.join(ROOT, folder)).filter(name => name.endsWith('.scss'))) {
      // The token layer, and the glass look's palettes it puts on the page, are where colours are defined.
      if (file === '_tokens.scss' || (folder === GLASS && file === '_palette.scss')) continue
      const lines = fs.readFileSync(path.join(ROOT, folder, file), 'utf8').split('\n')
      lines.forEach((line, index) => {
        // A // comment, not the // of a URL.
        const code = line.replace(/(^|[^:])\/\/.*$/, '$1')
        // %23 is a # inside a data URL, as in an SVG background.
        if (/(#|%23)[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i.test(code))
          literals.push(`${folder}/${file}:${index + 1}: ${line.trim()}`)
      })
    }
  }
  assert.deepEqual(literals, [])
})

// Dark and light take every colour from the same names, so a name one of them lacks would come out as nothing.
test("Nostalgia Server's styles use only custom properties that are set somewhere", () => {
  const scss = [GLASS, 'apps/server/src/renderer/styles']
    .map(folder => path.join(ROOT, folder))
    .flatMap(folder => fs.readdirSync(folder).map(file => fs.readFileSync(path.join(folder, file), 'utf8')))
    .join('\n')
  const defined = new Set([...scss.matchAll(/(--[a-z0-9-]+)\s*:/g)].map(([, name]) => name))
  // A fallback covers a name that may be missing.
  const used = [...scss.matchAll(/var\((--[a-z0-9-]+)\)/g)].map(([, name]) => name)
  assert.deepEqual([...new Set(used.filter(name => !defined.has(name)))], [])
})

// A play page loads the glass tokens without Nostalgia Server's own styles.
test('the shared glass tokens stand alone', async () => {
  const sass = await import('sass')
  const folder = path.join(ROOT, GLASS)
  const css = sass.compile(path.join(folder, '_tokens.scss')).css
  const defined = new Set([...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map(([, name]) => name))
  const used = fs
    .readdirSync(folder)
    .flatMap(file => [...fs.readFileSync(path.join(folder, file), 'utf8').matchAll(/var\((--[a-z0-9-]+)\)/g)])
    .map(([, name]) => name)
  assert.deepEqual([...new Set(used.filter(name => !defined.has(name)))], [])
  // The roles of a server's managers are Nostalgia Server's, not the look's.
  for (const own of ['--owner', '--admin', '--moderator']) assert.ok(!defined.has(own), own)
})

test('every game mode has its accent in both themes', async () => {
  const sass = await import('sass')
  const { css } = sass.compile(path.join(ROOT, GLASS, '_tokens.scss'))
  for (const mode of GAME_MODES) {
    const accent = (theme: string) =>
      new RegExp(`(?:^|\\n)${theme}\\[data-mode="?${mode}"?\\] \\{\\s*--accent: (#\\w+);`).exec(css)?.[1]
    const [dark, light] = [accent(''), accent('\\[data-theme="?light"?\\]')]
    assert.ok(dark, mode)
    assert.ok(light, mode)
    assert.notEqual(dark, light, mode)
  }
})

test('dark and light have the symbols for a background, on the page and on a phone', async () => {
  const sass = await import('sass')
  const options = { loadPaths: [path.join(ROOT, 'apps/server/node_modules')] }
  const { css } = sass.compile(path.join(ROOT, 'apps/server/src/renderer/styles/app.scss'), options)
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector, body }))
  const plain = (part: string) =>
    rules
      .filter(({ selector }) => selector?.includes('html:not([data-theme=dynamic]) .wall' + part))
      .map(({ body }) => body)
      .join('')
  assert.match(plain('::before'), /mask: var\(--symbols\)/)
  assert.match(plain('::after'), /var\(--symbols-shade\).*var\(--symbols-shade-phone\)/s)
  for (const theme of ['dark', 'light']) {
    const tokens = rules.filter(({ selector }) => selector?.trim() === `[data-theme=${theme}]`).map(({ body }) => body)
    const shades = tokens.join('').match(/--symbols-shade[a-z-]*: .*/g) ?? []
    assert.equal(shades.length, 2, theme)
    // Sass leaves a custom property as it is written, a variable's name included.
    for (const shade of shades) assert.doesNotMatch(shade, /\$/)
  }
})

test("the sign-in page names its photo's author only with the photo", async () => {
  const sass = await import('sass')
  const options = { loadPaths: [path.join(ROOT, 'apps/server/node_modules')] }
  const { css } = sass.compile(path.join(ROOT, 'apps/server/src/renderer/styles/app.scss'), options)
  // `login` is the class of the page's root, which is where the theme is too.
  assert.match(css, /(^|\n)\.login:not\(\[data-theme="?dynamic"?\]\) \.credit \{\s*display: none;/)
})

test('a disabled primary button looks disabled, as every other button does', async () => {
  const sass = await import('sass')
  const css = sass.compile(path.join(ROOT, 'apps/server/src/renderer/styles/app.scss'), {
    loadPaths: [path.join(ROOT, 'apps/server/node_modules')],
    style: 'expanded'
  }).css
  // The accent colour must not reach a disabled button, or it would win over the theme's muted disabled colour.
  const colours = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(
      ([, selectors, body]) =>
        /(^|;)\s*color:/.test(body ?? '') && selectors?.split(',').some(one => /\.btn\.primary\s*$/.test(one))
    )
    .map(([rule]) => rule.trim())
  assert.deepEqual(colours, [])
})
