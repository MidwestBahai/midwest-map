"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useSearchParams } from "next/navigation"
import { Suspense, useState } from "react"
import { DebugProvider } from "@/app/DebugContext"
import { FloatingControls } from "@/components/FloatingControls"
import { FullScreenLinkButton } from "@/components/FullScreenLinkButton"
import { CategoryHighlightProvider } from "@/map/categoryHighlightContext"
import { ClusterFocusProvider } from "@/map/clusterFocusContext"
import { FloatingMapKey } from "@/map/floatingMapKey"
import { RegionMap } from "@/map/regionMap"
import type { LayerMode } from "@/map/types"

const queryClient = new QueryClient()

function ClientMainInner({
    mapboxAccessToken,
    debug,
}: {
    mapboxAccessToken: string
    debug: boolean
}) {
    const searchParams = useSearchParams()

    // Parse date from URL query param, default to today
    const dateParam = searchParams.get("date")
    const initialDate = dateParam ? new Date(dateParam) : new Date()
    const isValidDate = !Number.isNaN(initialDate.getTime())

    const [layerMode, setLayerMode] = useState<LayerMode>("clusters")
    // Intentionally not persisted — resets to off on each visit
    const [showCountyBoundaries, setShowCountyBoundaries] = useState(false)
    const [showCountyNames, setShowCountyNames] = useState(false)
    const [mapKeyOpen, setMapKeyOpen] = useState(false)
    const [currentDate, setCurrentDate] = useState<Date>(
        isValidDate ? initialDate : new Date(),
    )

    return (
        <DebugProvider debug={debug}>
            <QueryClientProvider client={queryClient}>
                <CategoryHighlightProvider>
                    <ClusterFocusProvider>
                        <RegionMap
                            mapboxAccessToken={mapboxAccessToken}
                            layerMode={layerMode}
                            showCountyBoundaries={showCountyBoundaries}
                            showCountyNames={showCountyNames}
                            currentDate={currentDate}
                            onDateChange={setCurrentDate}
                        />
                        <Suspense>
                            <FullScreenLinkButton />
                        </Suspense>
                        {layerMode !== "reference" && (
                            <FloatingMapKey
                                currentDate={currentDate}
                                onOpenChange={setMapKeyOpen}
                            />
                        )}
                        <FloatingControls
                            mode="main"
                            currentDate={currentDate}
                            onDateChange={setCurrentDate}
                            layerMode={layerMode}
                            onLayerModeChange={setLayerMode}
                            showCountyBoundaries={showCountyBoundaries}
                            onShowCountyBoundariesChange={
                                setShowCountyBoundaries
                            }
                            showCountyNames={showCountyNames}
                            onShowCountyNamesChange={setShowCountyNames}
                            mapKeyOpen={layerMode !== "reference" && mapKeyOpen}
                            initialTimelineOpen={Boolean(
                                dateParam && isValidDate,
                            )}
                        />
                    </ClusterFocusProvider>
                </CategoryHighlightProvider>
            </QueryClientProvider>
        </DebugProvider>
    )
}

export const ClientMain = ({
    mapboxAccessToken,
    debug,
}: {
    mapboxAccessToken: string
    debug: boolean
}) => {
    return (
        <Suspense>
            <ClientMainInner
                mapboxAccessToken={mapboxAccessToken}
                debug={debug}
            />
        </Suspense>
    )
}
