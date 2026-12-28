import type { Feature, Position } from "geojson"

/** Twice the signed area: positive if counterclockwise. Relative to the first point, for precision. */
const signedArea = (ring: Position[]): number => {
    const [x0, y0] = ring[0]
    let sum = 0
    for (let i = 0; i < ring.length - 1; i++) {
        const [x1, y1] = ring[i]
        const [x2, y2] = ring[i + 1]
        sum += (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
    }
    return sum
}

const orientPolygon = (rings: Position[][]): Position[][] =>
    rings.map((ring, i) => {
        if (ring.length === 0) return ring
        const area = signedArea(ring)
        const isWrongWay = i === 0 ? area > 0 : area < 0
        return isWrongWay ? [...ring].reverse() : ring
    })

/**
 * Point outer rings clockwise and holes counterclockwise, as shapefiles do.
 *
 * The direction depends on the version of loaders.gl (it flipped between 4.3 and 4.5). Fixing it here
 * keeps regenerated data the same across upgrades, including the label rectangles, whose random seed
 * depends on the order of the points.
 */
export const stabilizeRingDirection = (feature: Feature): Feature => {
    const { geometry } = feature
    if (geometry?.type === "Polygon")
        return {
            ...feature,
            geometry: {
                ...geometry,
                coordinates: orientPolygon(geometry.coordinates),
            },
        }
    if (geometry?.type === "MultiPolygon")
        return {
            ...feature,
            geometry: {
                ...geometry,
                coordinates: geometry.coordinates.map(orientPolygon),
            },
        }
    return feature
}
