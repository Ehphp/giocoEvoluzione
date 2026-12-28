/** Every screen sees the same amount of forest, whatever its shape: a tablet is no advantage. */
const VISIBLE_AREA = 620_000

export function cameraZoom(width: number, height: number): number {
    return Math.sqrt((Math.max(1, width) * Math.max(1, height)) / VISIBLE_AREA)
}
