"use client"

import { Printer } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import validatedData from "@/data/clusters-timeline.geo.json"
import { isPhoneWidth } from "@/lib/constants"
import { useMilestoneEvents } from "@/lib/useMilestoneEvents"
import { useWindowSize } from "@/lib/useWindowSize"
import type { LayerMode } from "@/map/types"
import {
    type ArcState,
    FLOATING_ICON_CLASS,
    FloatingButton,
} from "./FloatingButton"
import { FloatingLayerPicker } from "./FloatingLayerPicker"
import { FloatingTimelineButton } from "./FloatingTimelineButton"

interface FloatingControlsProps {
    mode: "main" | "print"
    currentDate: Date
    onDateChange: (date: Date) => void
    layerMode?: LayerMode
    onLayerModeChange?: (mode: LayerMode) => void
    showCountyBoundaries?: boolean
    onShowCountyBoundariesChange?: (show: boolean) => void
    showCountyNames?: boolean
    onShowCountyNamesChange?: (show: boolean) => void
    initialTimelineOpen?: boolean
    /** The map key card is open (bottom-left); on phones the buttons move out of its way */
    mapKeyOpen?: boolean
}

export const FloatingControls = ({
    mode,
    currentDate,
    onDateChange,
    layerMode = "clusters",
    onLayerModeChange,
    showCountyBoundaries = false,
    onShowCountyBoundariesChange,
    showCountyNames = false,
    onShowCountyNamesChange,
    initialTimelineOpen = false,
    mapKeyOpen = false,
}: FloatingControlsProps) => {
    const router = useRouter()
    const windowSize = useWindowSize()
    const [timelineOpen, setTimelineOpen] = useState(initialTimelineOpen)
    // On phones the open key reaches the button row, so print and layers
    // stack above the timeline button instead, and tuck into it while the
    // timeline slider is using that column.
    const arc: ArcState =
        mapKeyOpen && isPhoneWidth(windowSize.width)
            ? timelineOpen
                ? "tucked"
                : "stack"
            : "row"
    const milestoneEvents = useMilestoneEvents()
    const isPrintMode = mode === "print"

    // Check if current date is today (meaning timeline is effectively "closed")
    const isToday =
        currentDate.toISOString().split("T")[0] ===
        new Date().toISOString().split("T")[0]

    const handlePrintButtonClick = () => {
        if (isPrintMode) {
            if (isToday) {
                router.push("/")
            } else {
                const dateParam = currentDate.toISOString().split("T")[0]
                router.push(`/?date=${dateParam}`)
            }
        } else {
            if (isToday) {
                router.push("/print")
            } else {
                const dateParam = currentDate.toISOString().split("T")[0]
                router.push(`/print?date=${dateParam}`)
            }
        }
    }

    return (
        <>
            {/* Layer picker only in non-print mode */}
            {onLayerModeChange && !isPrintMode && (
                <FloatingLayerPicker
                    layerMode={layerMode}
                    onLayerModeChange={onLayerModeChange}
                    showCountyBoundaries={showCountyBoundaries}
                    onShowCountyBoundariesChange={onShowCountyBoundariesChange}
                    showCountyNames={showCountyNames}
                    onShowCountyNamesChange={onShowCountyNamesChange}
                    arc={arc}
                />
            )}

            {/* Print/Export button */}
            <FloatingButton
                position="print"
                arc={arc}
                onClick={handlePrintButtonClick}
                active={isPrintMode}
                ariaLabel={
                    isPrintMode ? "Exit print mode" : "Export map for printing"
                }
                title={
                    isPrintMode ? "Exit print mode" : "Export map for printing"
                }
            >
                <Printer className={FLOATING_ICON_CLASS} />
            </FloatingButton>

            {/* Timeline button */}
            <div className="print-hidden">
                <FloatingTimelineButton
                    startDate={new Date(validatedData.timelineBounds.minDate)}
                    endDate={new Date(validatedData.timelineBounds.maxDate)}
                    currentDate={currentDate}
                    onDateChange={onDateChange}
                    milestoneEvents={milestoneEvents}
                    initialOpen={initialTimelineOpen}
                    onOpenChange={setTimelineOpen}
                />
            </div>
        </>
    )
}
