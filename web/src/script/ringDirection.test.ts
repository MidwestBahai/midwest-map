import type { Feature, Geometry, Position } from "geojson"
import { stabilizeRingDirection } from "./ringDirection"

const outer: Position[] = [
    [-86, 40],
    [-86, 41],
    [-85, 41],
    [-85, 40],
    [-86, 40],
]
const hole: Position[] = [
    [-85.8, 40.2],
    [-85.2, 40.2],
    [-85.2, 40.8],
    [-85.8, 40.8],
    [-85.8, 40.2],
]
const reversed = (ring: Position[]) => [...ring].reverse()
const feature = (geometry: Geometry): Feature => ({
    type: "Feature",
    properties: { Cluster: "IN-01" },
    geometry,
})

describe("stabilizeRingDirection", () => {
    const polygon = feature({ type: "Polygon", coordinates: [outer, hole] })
    const multi = feature({
        type: "MultiPolygon",
        coordinates: [[outer, hole], [outer]],
    })

    it("leaves clockwise outer rings and counterclockwise holes alone", () => {
        expect(stabilizeRingDirection(polygon)).toEqual(polygon)
        expect(stabilizeRingDirection(multi)).toEqual(multi)
    })

    it("reverses rings that point the other way", () => {
        expect(
            stabilizeRingDirection(
                feature({
                    type: "Polygon",
                    coordinates: [reversed(outer), reversed(hole)],
                }),
            ),
        ).toEqual(polygon)
        expect(
            stabilizeRingDirection(
                feature({
                    type: "MultiPolygon",
                    coordinates: [
                        [reversed(outer), reversed(hole)],
                        [reversed(outer)],
                    ],
                }),
            ),
        ).toEqual(multi)
    })

    it("leaves other geometry alone", () => {
        const point = feature({ type: "Point", coordinates: [-86, 40] })
        expect(stabilizeRingDirection(point)).toEqual(point)
    })
})
