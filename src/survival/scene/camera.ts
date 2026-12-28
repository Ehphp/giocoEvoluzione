/** Every screen sees the same amount of forest, whatever its shape: a tablet is no advantage. */
const VISIBLE_AREA = 540_000

export function cameraZoom(width: number, height: number): number {
    return Math.sqrt((Math.max(1, width) * Math.max(1, height)) / VISIBLE_AREA)
}

/** Upright, the thumbs cover the bottom of the screen: the player stands above the middle.
 * `--ev-survival-focus` places the interface around the same point. */
export function cameraFocus(width: number, height: number): Readonly<{ x: number; y: number }> {
    return { x: width / 2, y: height * (height > width ? 0.4 : 0.5) }
}
