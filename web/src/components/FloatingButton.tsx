"use client"

import type { CSSProperties, ReactNode } from "react"

// Shared constants for floating button positioning
// These values are used by FloatingTimelineButton for alignment calculations
export const FLOATING_BUTTON = {
    // Positioning
    bottom: 24, // bottom-6 = 1.5rem = 24px
    zIndex: 60, // Above slide-up panel (z-50)

    // Button dimensions
    padding: 12, // p-3 = 0.75rem = 12px
    iconSize: 24, // w-6 h-6 = 24px
    size: 48, // padding * 2 + iconSize = 48px

    // Positions from right edge (Tailwind classes)
    positions: {
        timeline: "right-6", // 24px
        print: "right-24", // 96px
        layers: "right-42", // 168px
    },
    // The same positions in px, for the arc around the timeline button
    rightPx: { timeline: 24, print: 96, layers: 168 },
} as const

/**
 * Where print and layers sit relative to the timeline button:
 * - row: left of it (default)
 * - stack: above it, swung 90° around it (phones, map key open, so they clear the key)
 * - tucked: shrunk into it (stacked, but the timeline slider needs that column)
 */
export type ArcState = "row" | "stack" | "tucked"

/** Rotates about the timeline button's centre; inner undoes the rotation so icons stay upright. */
export const ARC_OUTER_CLASS =
    "transition-[rotate,scale,opacity] duration-300 ease-out motion-reduce:transition-none"
export const ARC_INNER_CLASS =
    "transition-[rotate] duration-300 ease-out motion-reduce:transition-none"

export function arcStyles(
    position: keyof typeof FLOATING_BUTTON.positions,
    arc: ArcState,
): { outer: CSSProperties; inner: CSSProperties } {
    const distance =
        FLOATING_BUTTON.rightPx[position] - FLOATING_BUTTON.rightPx.timeline
    const angle = arc === "row" ? 0 : 90
    const tucked = arc === "tucked"
    return {
        outer: {
            transformOrigin: `calc(50% + ${distance}px) 50%`,
            rotate: `${angle}deg`,
            scale: tucked ? "0" : "1",
            opacity: tucked ? 0 : 1,
        },
        inner: { rotate: `${-angle}deg` },
    }
}

// Derived constant for timeline alignment
export const BUTTON_CENTER_FROM_BOTTOM =
    FLOATING_BUTTON.bottom + FLOATING_BUTTON.size / 2 // 48px

// Shared CSS classes
const WRAPPER_BASE = "print-hidden fixed bottom-6 z-[60]"
const BUTTON_BASE =
    "relative rounded-full p-3 shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-110"
const BUTTON_DEFAULT = "bg-white text-gray-700"
const BUTTON_ACTIVE = "bg-gray-700 text-white"

interface FloatingButtonProps {
    position: keyof typeof FLOATING_BUTTON.positions
    onClick: () => void
    active?: boolean
    ariaLabel: string
    title: string
    children: ReactNode
    arc?: ArcState
}

export function FloatingButton({
    position,
    onClick,
    active = false,
    ariaLabel,
    title,
    children,
    arc = "row",
}: FloatingButtonProps) {
    const positionClass = FLOATING_BUTTON.positions[position]
    const { outer, inner } = arcStyles(position, arc)

    return (
        <div
            className={`${WRAPPER_BASE} ${positionClass} ${ARC_OUTER_CLASS}`}
            style={outer}
            inert={arc === "tucked"}
        >
            <div className={ARC_INNER_CLASS} style={inner}>
                <button
                    type="button"
                    className={`${BUTTON_BASE} ${active ? BUTTON_ACTIVE : BUTTON_DEFAULT}`}
                    onClick={onClick}
                    aria-label={ariaLabel}
                    title={title}
                >
                    {children}
                </button>
            </div>
        </div>
    )
}

// Export icon size class for consistency
export const FLOATING_ICON_CLASS = "w-6 h-6"
