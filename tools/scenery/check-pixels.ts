import type { Finding, SpriteEntry } from './check-manifest.ts'
import { FAMILIES, MARGIN } from './kit-specs.ts'

/** RGBA, eight bits a channel, straight alpha. */
export type Raster = Readonly<{ width: number; height: number; data: Uint8Array }>
export type Problem = Readonly<Pick<Finding, 'level' | 'message'>>

type Box = Readonly<{ left: number; top: number; right: number; bottom: number }>

/** Less than this nobody sees, and background removers leave it everywhere. */
const FAINT = 8
const SOLID = 200
const LEAST_FILL = 0.85
const ANCHOR_TOLERANCE = 8
/** A drawing cut out well is almost all solid or empty: more in between is a shadow or a glow. */
const MOST_HALF_TRANSPARENT = 0.16
const WIDEST_BARE_TRUNK = 0.4
const MOST_SIDE_LIGHT = 0.1
const MOST_STRAY_MAGENTA = 0.002
const LIGHT_FRINGE = 45
/** How much harder the wrap may be than the drawing's own neighbouring lines. */
const SEAM_RATIO = 1.6
const GROUND_CELLS = 8
const MOST_GROUND_DRIFT = 0.06

const error = (message: string): Problem => ({ level: 'ERROR', message })
const warning = (message: string): Problem => ({ level: 'WARNING', message })
const percent = (share: number) => `${Math.round(share * 100)}%`

function lightAt(data: Uint8Array, offset: number): number {
    return data[offset]! * 0.299 + data[offset + 1]! * 0.587 + data[offset + 2]! * 0.114
}

function contentBox({ width, height, data }: Raster, threshold: number, fromRow = 0, toRow = height): Box | null {
    let [left, top, right, bottom] = [width, toRow, -1, -1]

    for (let y = fromRow; y < toRow; y += 1) {
        for (let x = 0; x < width; x += 1) {
            if (data[(y * width + x) * 4 + 3]! <= threshold) continue
            left = Math.min(left, x)
            right = Math.max(right, x)
            top = Math.min(top, y)
            bottom = y
        }
    }

    return right < 0 ? null : { left, top, right, bottom }
}

type Census = Readonly<{ half: number; visible: number; magenta: number; edgeLight: number; bodyLight: number; leftLight: number; rightLight: number }>

/** One pass over the drawing for everything that is a share or an average. */
function takeCensus({ width, height, data }: Raster): Census {
    const sums = { half: 0, visible: 0, magenta: 0, edge: 0, edgeLight: 0, body: 0, bodyLight: 0, left: 0, leftLight: 0, right: 0, rightLight: 0 }

    for (let pixel = 0; pixel < width * height; pixel += 1) {
        const offset = pixel * 4
        const alpha = data[offset + 3]!
        if (alpha <= FAINT) continue
        const light = lightAt(data, offset)
        const [red, green, blue] = [data[offset]!, data[offset + 1]!, data[offset + 2]!]

        sums.visible += 1
        if (Math.min(red, blue) > 150 && Math.min(red, blue) - green > 90 && Math.abs(red - blue) < 60) sums.magenta += 1
        if (alpha < SOLID) {
            sums.half += 1
            sums.edge += 1
            sums.edgeLight += light
            continue
        }
        sums.body += 1
        sums.bodyLight += light
        const side = pixel % width < width / 2 ? 'left' : 'right'
        sums[side] += 1
        sums[`${side}Light`] += light
    }
    const mean = (sum: number, count: number) => count === 0 ? 0 : sum / count

    return {
        half: mean(sums.half, sums.visible),
        visible: sums.visible,
        magenta: mean(sums.magenta, sums.visible),
        edgeLight: mean(sums.edgeLight, sums.edge),
        bodyLight: mean(sums.bodyLight, sums.body),
        leftLight: mean(sums.leftLight, sums.left),
        rightLight: mean(sums.rightLight, sums.right),
    }
}

/** Where the drawing really touches the ground, for a thing that stands on its anchor. */
function footingProblem(raster: Raster, [anchorX, anchorY]: readonly [number, number]): Problem | null {
    const whole = contentBox(raster, SOLID)
    if (!whole) return null
    const foot = contentBox(raster, SOLID, Math.max(0, whole.bottom - Math.round(raster.height * 0.04)))!
    const middle = (foot.left + foot.right + 1) / 2
    const wantedX = anchorX * raster.width
    const wantedY = anchorY * raster.height

    if (whole.bottom + 1 < wantedY - ANCHOR_TOLERANCE) {
        return warning(`la base finisce ${Math.round(wantedY - whole.bottom)} px sopra l'àncora: nel gioco sembrerà sospeso`)
    }
    if (Math.abs(middle - wantedX) > Math.max(ANCHOR_TOLERANCE, raster.width * 0.06)) {
        return warning(`la base è spostata di ${Math.round(middle - wantedX)} px rispetto all'àncora: correggere \`anchor\` o l'immagine`)
    }
    return null
}

function trunkProblem(raster: Raster, { crownLine = 0, anchor, rootLine }: SpriteEntry): Problem | null {
    // Exclude the flared roots at the foot. Check the exposed trunk immediately below the foliage.
    const from = Math.round(crownLine * raster.height)
    const to = Math.round(Math.min(rootLine ?? 1, anchor[1] - 0.06) * raster.height)
    if (from >= to) return error('`crownLine` deve stare sopra la base del tronco')
    const bare = contentBox(raster, SOLID, from, to)
    if (!bare) return error('sotto `crownLine` non c\'è il tronco')
    const share = (bare.right - bare.left + 1) / raster.width

    return share > WIDEST_BARE_TRUNK
        ? warning(`sotto \`crownLine\` il disegno è largo il ${percent(share)} della tela: rami o foglie resterebbero sospesi quando la chioma sfuma`)
        : null
}

export function checkSprite(raster: Raster, sprite: SpriteEntry): Problem[] {
    const { width, height } = raster
    const family = FAMILIES[sprite.kind]!
    const box = contentBox(raster, FAINT)

    if (width !== sprite.size[0] || height !== sprite.size[1]) return [error(`è ${width} × ${height} px, il manifest dice ${sprite.size.join(' × ')}`)]
    if (width !== family.size[0] || height !== family.size[1]) return [error(`è ${width} × ${height} px, la specifica chiede ${family.size.join(' × ')}`)]
    if (!box) return [error('l\'immagine è vuota')]
    if (box.left === 0 && box.top === 0 && box.right === width - 1 && box.bottom === height - 1) {
        return [error('il disegno tocca tutti i bordi: lo sfondo non è trasparente, o manca il margine')]
    }

    const problems: (Problem | null)[] = []
    const census = takeCensus(raster)
    const margin = Math.min(box.left, box.top, width - 1 - box.right, height - 1 - box.bottom)
    const fill = Math.max((box.right - box.left + 1) / (width - MARGIN * 2), (box.bottom - box.top + 1) / (height - MARGIN * 2))
    const sideLight = Math.abs(census.leftLight - census.rightLight) / Math.max(1, census.bodyLight)

    if (margin < MARGIN) problems.push(error(`il margine trasparente è di ${margin} px, ne servono ${MARGIN}`))
    if (fill < LEAST_FILL) problems.push(warning(`riempie solo il ${percent(fill)} dello spazio dentro i margini: nel gioco sembrerà più piccolo del previsto`))
    if (census.magenta > MOST_STRAY_MAGENTA) problems.push(error('sono rimasti pixel magenta dello sfondo'))
    if (!family.isSoft) {
        if (census.half > MOST_HALF_TRANSPARENT) problems.push(warning(`il ${percent(census.half)} del disegno è semitrasparente: forse c'è un'ombra o un bagliore dentro l'immagine`))
        if (census.edgeLight - census.bodyLight > LIGHT_FRINGE) problems.push(warning('i bordi sono molto più chiari del disegno: probabile alone dello scontorno'))
    }
    if (sprite.canMirror !== false && !family.isSoft && sideLight > MOST_SIDE_LIGHT) {
        problems.push(warning(`un lato è più chiaro dell'altro del ${percent(sideLight)}: specchiato, la luce sembrerà cambiare posto`))
    }
    if (family.isStanding) problems.push(footingProblem(raster, sprite.anchor))
    if (sprite.kind === 'tree') problems.push(trunkProblem(raster, sprite))

    return problems.filter((problem) => problem !== null)
}

/** Mean difference between two lines of pixels, across or down. */
function lineDifference({ width, height, data }: Raster, one: number, other: number, isColumn: boolean): number {
    const length = isColumn ? height : width
    let sum = 0

    for (let step = 0; step < length; step += 1) {
        const [a, b] = isColumn ? [step * width + one, step * width + other] : [one * width + step, other * width + step]
        for (let channel = 0; channel < 3; channel += 1) sum += Math.abs(data[a * 4 + channel]! - data[b * 4 + channel]!)
    }

    return sum / length / 3
}

function seamProblem(raster: Raster, isColumn: boolean): Problem | null {
    const size = isColumn ? raster.width : raster.height
    const samples = Array.from({ length: 32 }, (_, index) => Math.floor(((index + 0.5) / 32) * (size - 1)))
    const usual = samples.reduce((sum, line) => sum + lineDifference(raster, line, line + 1, isColumn), 0) / samples.length
    const seam = lineDifference(raster, size - 1, 0, isColumn)

    return seam > usual * SEAM_RATIO + 1
        ? error(`non si ripete: tra il bordo ${isColumn ? 'destro e il sinistro' : 'inferiore e il superiore'} si vedrà una riga`)
        : null
}

function driftProblem({ width, height, data }: Raster): Problem | null {
    const sums = new Float64Array(GROUND_CELLS ** 2)
    const cellWidth = width / GROUND_CELLS
    const cellHeight = height / GROUND_CELLS

    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) sums[Math.floor(y / cellHeight) * GROUND_CELLS + Math.floor(x / cellWidth)]! += lightAt(data, (y * width + x) * 4)
    }
    const cells = [...sums].map((sum) => sum / (cellWidth * cellHeight))
    const mean = cells.reduce((sum, cell) => sum + cell, 0) / cells.length
    const drift = (Math.max(...cells) - Math.min(...cells)) / Math.max(1, mean)

    return drift > MOST_GROUND_DRIFT
        ? warning(`tra una zona e l'altra la luminosità cambia del ${percent(drift)}: ripetuta, si vedrà la griglia`)
        : null
}

export function checkGround(raster: Raster, size: readonly [number, number]): Problem[] {
    const { width, height, data } = raster
    if (width !== size[0] || height !== size[1]) return [error(`è ${width} × ${height} px, ne servono ${size.join(' × ')}`)]

    const isOpaque = data.every((value, index) => index % 4 !== 3 || value === 255)
    const problems = [isOpaque ? null : error('il terreno deve essere del tutto opaco'), seamProblem(raster, true), seamProblem(raster, false), driftProblem(raster)]

    return problems.filter((problem) => problem !== null)
}
