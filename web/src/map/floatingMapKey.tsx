"use client"

import type { Feature } from "geojson"
import { ChevronDown, ChevronUp, X } from "lucide-react"
import { Fragment, useCallback, useEffect, useMemo, useState } from "react"
import { objectEntries, objectKeys } from "ts-extras"
import { Button } from "@/components/ui/button"
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
    getActiveScheme,
    getGroupInfo,
    REGROUPING_DATE,
} from "@/data/clusterGroups"
import clusterData from "@/data/clusters-timeline.geo.json"
import type { Milestone } from "@/data/milestoneLabels"
import { BREAKPOINTS, isPhoneWidth, TIMING } from "@/lib/constants"
import { useLocalState } from "@/lib/useLocalState"
import { milestoneColor } from "@/map/clusterColor"
import {
    effectiveClusterMilestone,
    isClusterHighlighted,
} from "@/map/clusterHighlight"
import { useWindowSize } from "../lib/useWindowSize"
import {
    type CategoryHighlight,
    useCategoryHighlight,
} from "./categoryHighlightContext"
import { useClusterFocus } from "./clusterFocusContext"
import {
    ClusterInfoPanel,
    ClusterPeek,
    PinnedClusterDetail,
} from "./clusterInfoPanel"

const allDisplayMilestones: Partial<Record<Milestone, string>> = {
    n: "No Program of Growth",
    e: "Emerging",
    m1: "1st Milestone",
    m2: "2nd Milestone",
    m3: "3rd Milestone",
    m3r: "Reservoir",
}

const postTransitionDisplayMilestones: Partial<Record<Milestone, string>> = {
    n: "No Program of Growth",
    m1: "1st Milestone",
    m2: "2nd Milestone",
    m3: "3rd Milestone",
    m3r: "Reservoir",
}

/**
 * Open width of the key card. Measured 2026-11-27 (PT Sans): the widest group
 * name, "Western Michigan", ends 233px into the grid; 276 leaves ~11px of
 * slack before the 16px right padding.
 */
const KEY_WIDTH_CLASS = "w-[276px]"

export const FloatingMapKey = ({
    currentDate,
    onOpenChange,
}: {
    currentDate: Date
    /** Told when the key card widens to reach the button row: open, or showing a
     * pin's one-line peek (the floating buttons move out of its way on phones) */
    onOpenChange?: (open: boolean) => void
}) => {
    const windowSize = useWindowSize()
    const {
        categoryHighlight,
        pinnedCategory,
        setCategoryHighlight,
        clearCategoryHighlight,
        clearPinnedCategory,
    } = useCategoryHighlight()
    const pinCategory = usePinCategory()
    const [initialOpen, setInitialOpen] = useState(false)
    const [isOpen, setIsOpen] = useLocalState<boolean>("map-key-open", true)
    const [isFullscreen, setIsFullscreen] = useState(false)
    const [summaryExpanded, setSummaryExpanded] = useState(false)
    const toggleOpen = useCallback(() => {
        setIsOpen(!isOpen)
        // wait for the animation to finish and then clear highlights
        // (a mouseenter can fire, then the element disappears, and the mouseleave never fires)
        if (isOpen)
            setTimeout(() => clearCategoryHighlight(), TIMING.highlightClearMs)
    }, [clearCategoryHighlight, isOpen, setIsOpen])
    const isReallyOpen = isOpen && initialOpen

    // Phones: no title block and a compact info panel. A pinned cluster shows
    // as a one-line peek in the header, open or closed, and its detail opens
    // from there; it never takes the key grid's place. Elsewhere the peek (or a
    // pinned category's line) shows only while the key is closed, so a pin is
    // never invisible.
    const isPhone = isPhoneWidth(windowSize.width)
    const {
        pinnedCluster,
        setPinnedCluster,
        detailExpanded,
        setDetailExpanded,
    } = useClusterFocus()
    const showClusterPeek =
        initialOpen && pinnedCluster !== undefined && (isPhone || !isReallyOpen)
    const showCategoryPeek =
        initialOpen &&
        !showClusterPeek &&
        !isReallyOpen &&
        Boolean(pinnedCategory.milestone || pinnedCategory.clusterGroup)
    const isWide = isReallyOpen || showClusterPeek || showCategoryPeek
    const showDetail = isPhone && showClusterPeek && detailExpanded
    const showTitle = isFullscreen && !isPhone
    // On phones the pinned cluster's detail lives by its peek, not up here
    const showInfoPanel = !isPhone || pinnedCluster === undefined
    const showKeyGrid = !isPhone || !summaryExpanded || !showInfoPanel
    useEffect(() => {
        onOpenChange?.(isWide)
    }, [isWide, onOpenChange])

    const displayMilestones = useMemo(() => {
        const labels =
            currentDate >= REGROUPING_DATE
                ? postTransitionDisplayMilestones
                : allDisplayMilestones
        return isPhone ? { ...labels, n: "No Program" } : labels
    }, [currentDate, isPhone])
    const activeScheme = useMemo(
        () => getActiveScheme(currentDate),
        [currentDate],
    )
    const highlightedClusterCount = useMemo(
        () => countClusters(categoryHighlight, currentDate),
        [categoryHighlight, currentDate],
    )
    const pinnedCategoryCount = useMemo(
        () => countClusters(pinnedCategory, currentDate),
        [pinnedCategory, currentDate],
    )
    const displayClusterGroups = useMemo(
        () => Object.entries(activeScheme.groups),
        [activeScheme],
    )

    // Run this exactly once, on load. Force colors to be rendered on client rather than pre-rendered
    // during static generation, when Canvas isn't available.
    useEffect(() => {
        // start out closed on small screens (phones)
        if (windowSize.width < BREAKPOINTS.sm) setIsOpen(false)
        setInitialOpen(true)
        // Check if we're in fullscreen (not embedded in an iframe)
        setIsFullscreen(window.self === window.top)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [setIsOpen, windowSize.width])

    return (
        <div className="fixed bottom-4 left-4">
            <Collapsible
                open={isReallyOpen}
                onOpenChange={setIsOpen}
                className={`${isWide ? KEY_WIDTH_CLASS : "w-36"} bg-white rounded-lg shadow-lg overflow-hidden transition-[width] duration-300 ease-out`}
            >
                <CollapsibleContent className="CollapsibleContent">
                    {/* Fixed width: lay out at the open width from the first frame, so Radix
                        measures the final height rather than a narrow-column one while the
                        card's width is still animating. The card's overflow-hidden clips it. */}
                    <div className={KEY_WIDTH_CLASS}>
                        {showTitle && (
                            <div className="mx-4 mt-4 mb-2 border-b border-gray-200 pb-3">
                                <h1 className="text-lg font-semibold">
                                    <a
                                        className="text-blue-600 hover:underline"
                                        href="https://midwestbahai.org"
                                    >
                                        Midwest Region
                                    </a>{" "}
                                    Bahá&apos;í Map
                                </h1>
                                <p className="text-sm text-gray-600">
                                    Cluster Milestones ·{" "}
                                    <a
                                        href="https://github.com/MidwestBahai/midwest-map"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-blue-600 hover:underline"
                                    >
                                        source code
                                    </a>
                                </p>
                            </div>
                        )}
                        {showInfoPanel && (
                            <div
                                className={`${showTitle ? "mx-4" : "m-4 mb-0"} pb-3 max-h-[45vh] overflow-y-auto ${showKeyGrid ? "border-b border-gray-200" : ""}`}
                            >
                                <ClusterInfoPanel
                                    currentDate={currentDate}
                                    compact={isPhone}
                                    summaryExpanded={summaryExpanded}
                                    onSummaryExpandedChange={setSummaryExpanded}
                                />
                            </div>
                        )}
                        {showKeyGrid && (
                            <div
                                className="m-4 grid"
                                style={{
                                    gridTemplateColumns: `repeat(${Object.keys(displayMilestones).length + 1}, min-content)`,
                                }}
                            >
                                {objectEntries(displayMilestones).map(
                                    ([milestone, label]) => (
                                        <div
                                            className={`cursor-pointer text-sm text-nowrap origin-left -rotate-90 w-2 ${categoryHighlight.milestone === milestone ? "font-semibold" : ""} ${pinnedCategory.milestone === milestone && !pinnedCategory.clusterGroup ? "underline" : ""}`}
                                            key={milestone}
                                            style={milestoneLabelStyle(isPhone)}
                                            onMouseEnter={() =>
                                                setCategoryHighlight({
                                                    milestone,
                                                })
                                            }
                                            {...clickable(() =>
                                                pinCategory({ milestone }),
                                            )}
                                            onMouseLeave={
                                                clearCategoryHighlight
                                            }
                                        >
                                            {label}
                                        </div>
                                    ),
                                )}
                                <span />
                                {displayClusterGroups.map(
                                    ([clusterGroup, details]) => (
                                        <Fragment key={clusterGroup}>
                                            {objectKeys(displayMilestones).map(
                                                (milestone) => (
                                                    <ColorSwatch
                                                        key={milestone}
                                                        milestone={milestone}
                                                        clusterGroup={
                                                            clusterGroup
                                                        }
                                                    />
                                                ),
                                            )}
                                            <span
                                                className={`cursor-pointer text-sm text-nowrap content-center pl-1.5 ${categoryHighlight.clusterGroup === clusterGroup ? "font-semibold" : ""} ${pinnedCategory.clusterGroup === clusterGroup && !pinnedCategory.milestone ? "underline" : ""}`}
                                                onMouseEnter={() =>
                                                    setCategoryHighlight({
                                                        clusterGroup,
                                                    })
                                                }
                                                {...clickable(() =>
                                                    pinCategory({
                                                        clusterGroup,
                                                    }),
                                                )}
                                                onMouseLeave={
                                                    clearCategoryHighlight
                                                }
                                            >
                                                {details.displayName}
                                            </span>
                                        </Fragment>
                                    ),
                                )}
                            </div>
                        )}
                    </div>
                </CollapsibleContent>
                {showDetail && (
                    <div
                        className={`${KEY_WIDTH_CLASS} px-4 py-3 max-h-[35vh] overflow-y-auto border-t border-gray-200`}
                    >
                        <PinnedClusterDetail currentDate={currentDate} />
                    </div>
                )}
                <div
                    className={`${showClusterPeek || showCategoryPeek ? "py-1 pl-3 pr-1" : "p-4"} gap-1 bg-gray-200 flex justify-between items-center cursor-pointer hover:bg-gray-300 transition-colors duration-200`}
                    onClick={toggleOpen}
                    onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            toggleOpen()
                        }
                    }}
                    role="button"
                    tabIndex={0}
                >
                    {showClusterPeek && pinnedCluster ? (
                        <>
                            <button
                                type="button"
                                className="flex-1 min-w-0 py-2 text-left"
                                aria-expanded={
                                    isPhone ? detailExpanded : isReallyOpen
                                }
                                onClick={(e) => {
                                    // Phones: the peek opens its detail.
                                    // Elsewhere it bubbles up and opens the key.
                                    if (!isPhone) return
                                    e.stopPropagation()
                                    setDetailExpanded(!detailExpanded)
                                }}
                            >
                                <ClusterPeek
                                    code={pinnedCluster}
                                    currentDate={currentDate}
                                />
                            </button>
                            <UnpinButton
                                onClick={() => setPinnedCluster(undefined)}
                            />
                        </>
                    ) : showCategoryPeek ? (
                        <>
                            <span className="flex-1 min-w-0 py-2 text-sm leading-tight">
                                <span className="font-semibold">
                                    {[
                                        pinnedCategory.clusterGroup &&
                                            getGroupInfo(
                                                pinnedCategory.clusterGroup,
                                            ).displayName,
                                        pinnedCategory.milestone &&
                                            allDisplayMilestones[
                                                pinnedCategory.milestone
                                            ],
                                    ]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </span>{" "}
                                <span className="text-gray-600 tabular-nums">
                                    · {pinnedCategoryCount} clusters
                                </span>
                            </span>
                            <UnpinButton onClick={clearPinnedCategory} />
                        </>
                    ) : (
                        <>
                            <h2 className="text-lg font-semibold">Map Key</h2>
                            {isReallyOpen && (
                                <span
                                    className="ml-auto mr-2 text-sm text-gray-600 tabular-nums"
                                    aria-live="polite"
                                >
                                    {highlightedClusterCount} clusters
                                </span>
                            )}
                        </>
                    )}
                    <CollapsibleTrigger asChild>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="w-9 p-0 shrink-0"
                        >
                            {isReallyOpen ? (
                                <ChevronUp className="h-4 w-4" />
                            ) : (
                                <ChevronDown className="h-4 w-4" />
                            )}
                            <span className="sr-only">Toggle map key</span>
                        </Button>
                    </CollapsibleTrigger>
                </div>
            </Collapsible>
        </div>
    )
}

const ColorSwatch = ({
    milestone,
    clusterGroup,
}: {
    milestone: Milestone
    clusterGroup: string
}) => {
    const {
        categoryHighlight,
        pinnedCategory,
        setCategoryHighlight,
        clearCategoryHighlight,
    } = useCategoryHighlight()
    const pinCategory = usePinCategory()
    const isPinned =
        pinnedCategory.milestone === milestone &&
        pinnedCategory.clusterGroup === clusterGroup
    const baseHue = getGroupInfo(clusterGroup).baseHue
    const highlighted =
        // both grouping & milestone are highlighted
        (categoryHighlight.milestone === milestone &&
            categoryHighlight.clusterGroup === clusterGroup) ||
        // only a milestone is highlighted
        (categoryHighlight.milestone === milestone &&
            !categoryHighlight.clusterGroup) ||
        // only a grouping is highlighted
        (categoryHighlight.clusterGroup === clusterGroup &&
            !categoryHighlight.milestone)
    return (
        <div
            className={`w-6 h-6 rounded cursor-pointer ${isPinned ? "outline-2 outline-gray-800" : ""}`}
            style={{
                backgroundColor: milestoneColor(
                    milestone,
                    baseHue,
                    highlighted ? 90 : undefined,
                ),
                border: `3px solid ${highlighted ? milestoneColor(milestone, baseHue, 180) : "white"}`,
            }}
            title={`${getGroupInfo(clusterGroup).displayName}, ${milestone.toUpperCase()}`}
            onMouseEnter={() =>
                setCategoryHighlight({ milestone, clusterGroup })
            }
            onMouseLeave={clearCategoryHighlight}
            {...clickable(() => pinCategory({ milestone, clusterGroup }))}
        />
    )
}

/**
 * Rotated column headers: each sits in a cell as tall as the longest label
 * ("No Program of Growth" on desktop, "2nd Milestone" on phones), rotated about
 * its left-middle point and shifted so the end of the text lands at the cell's
 * bottom-left.
 */
const milestoneLabelStyle = (isPhone: boolean) => {
    const height = isPhone ? 104 : 144
    return {
        height,
        translate: `${height / 2 + 2}px ${height / 2 - 2}px`,
    }
}

/** Click + Enter/Space handling for key labels, so keyboard users can pin too. */
const clickable = (action: () => void) => ({
    role: "button",
    tabIndex: 0,
    onClick: action,
    onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            action()
        }
    },
})

/** Pin (or unpin) a key category; a pinned cluster gives way to it. */
const usePinCategory = () => {
    const { togglePinnedCategory } = useCategoryHighlight()
    const { setPinnedCluster } = useClusterFocus()
    return useCallback(
        (category: Parameters<typeof togglePinnedCategory>[0]) => {
            togglePinnedCategory(category)
            setPinnedCluster(undefined)
        },
        [togglePinnedCategory, setPinnedCluster],
    )
}

/** A 44px target for unpinning, kept apart from the peek's expand target. */
const UnpinButton = ({ onClick }: { onClick: () => void }) => (
    <button
        type="button"
        onClick={(e) => {
            e.stopPropagation()
            onClick()
        }}
        className="h-11 w-11 shrink-0 flex items-center justify-center rounded text-gray-600 hover:text-gray-900 hover:bg-gray-300"
        title="Unpin (Esc)"
    >
        <X className="h-4 w-4" />
        <span className="sr-only">Unpin</span>
    </button>
)

const countClusters = (category: CategoryHighlight, currentDate: Date) => {
    const features = clusterData.features as Feature[]
    if (!category.milestone && !category.clusterGroup) return features.length
    return features.filter((f) =>
        isClusterHighlighted(
            f,
            effectiveClusterMilestone(f, currentDate).milestone,
            currentDate,
            undefined,
            category,
        ),
    ).length
}
