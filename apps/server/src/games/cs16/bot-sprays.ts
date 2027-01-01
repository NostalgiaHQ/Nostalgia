// The pictures our bots spray on walls: native/sprays/<name>.svg, as the sprites the build makes of them
// (native/build-bot-sprays.ts). Our YaPB takes them from the game's folder by number, from 1 up, and players' games get them
// from the server like its other sprites.

export const SPRAY_PICTURES = ['arch', 'mixtape', 'floppy', 'monitor', 'bomb', 'skull'] as const

/** A picture's width and height in pixels, which YaPB's code has too: it scales them to the wall. */
export const SPRAY_SIZE = 128

export const spraySprite = (number: number): string => `sprites/nostalgia_spray_${number}.spr`

/** Every picture's sprite, in the game's folder and in the bundle's folder for these bots. */
export const spraySprites: string[] = SPRAY_PICTURES.map((_, index) => spraySprite(index + 1))
