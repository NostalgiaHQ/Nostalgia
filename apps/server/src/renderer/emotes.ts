// The chat's emoticons in the page's own elements: the games' screens draw the same ones with React. What a text says and
// how each picture is drawn are packages/theme/src/emotes.
import { EMOTE_BOX, layersOf, pathOf } from '../../../../packages/theme/src/emotes/art.ts'
import { type EmoteMode, type EmoteName, emoteParts } from '../../../../packages/theme/src/emotes/codes.ts'
import { svgElement } from './dom.ts'

/** A picture of the mode's set, named for screen readers. */
export function emote(mode: EmoteMode, name: EmoteName): SVGSVGElement {
  const svg = svgElement('svg', { class: 'emote', viewBox: EMOTE_BOX, role: 'img', 'aria-label': name })
  svg.append(...layersOf(mode, name).map(shape => svgElement('path', pathOf(shape))))
  return svg
}

/** A line's text, its emoticons as pictures. What was typed shows as the pointer rests on one. */
export const emoteText = (text: string, mode: EmoteMode): (string | SVGSVGElement)[] =>
  emoteParts(text, mode).map(part => {
    if (typeof part === 'string') return part
    const picture = emote(mode, part.name)
    picture.prepend(svgElement('title', {}, part.code))
    return picture
  })
