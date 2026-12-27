"use client"

import {
    createContext,
    type PropsWithChildren,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react"
import { useCanHover } from "@/lib/useCanHover"
import { useCategoryHighlight } from "@/map/categoryHighlightContext"

/**
 * Which single cluster the user is looking at: hovered on the map (transient)
 * and/or pinned by clicking (persists until cleared). Values are cluster codes.
 */
export interface ClusterFocus {
    hoveredCluster?: string
    pinnedCluster?: string
    setHoveredCluster: (code: string | undefined) => void
    setPinnedCluster: (code: string | undefined) => void
    /** Phones: the pinned cluster's detail is open below its one-line peek */
    detailExpanded: boolean
    setDetailExpanded: (expanded: boolean) => void
}

// No-op defaults so components work outside a provider (e.g. print mode).
const ClusterFocusContext = createContext<ClusterFocus>({
    setHoveredCluster: () => {},
    setPinnedCluster: () => {},
    detailExpanded: false,
    setDetailExpanded: () => {},
})

/** Must sit inside a CategoryHighlightProvider (Esc clears its pin too). */
export const ClusterFocusProvider = ({ children }: PropsWithChildren) => {
    const canHover = useCanHover()
    const [hoveredCluster, setHoveredClusterRaw] = useState<string>()
    const [pinnedCluster, setPinnedClusterRaw] = useState<string>()
    const [detailExpanded, setDetailExpanded] = useState(false)
    const { pinnedCategory, clearPinnedCategory } = useCategoryHighlight()

    // Touch: taps emulate mouse moves, so ignore hover entirely
    const setHoveredCluster = useCallback(
        (code: string | undefined) => {
            if (canHover || code === undefined) setHoveredClusterRaw(code)
        },
        [canHover],
    )
    useEffect(() => {
        if (!canHover) setHoveredClusterRaw(undefined)
    }, [canHover])

    // A new pin (or none) starts as the one-line peek, so a mis-tap on a
    // neighbour is a sideways move, not an escalation
    const setPinnedCluster = useCallback((code: string | undefined) => {
        setPinnedClusterRaw(code)
        setDetailExpanded(false)
    }, [])

    // Esc clears one level at a time: the cluster, then the category. Skipped
    // when something else (search, a popover) already handled the key.
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== "Escape" || e.defaultPrevented) return
            if (pinnedCluster !== undefined) setPinnedCluster(undefined)
            else if (pinnedCategory.milestone || pinnedCategory.clusterGroup)
                clearPinnedCategory()
        }
        window.addEventListener("keydown", onKeyDown)
        return () => window.removeEventListener("keydown", onKeyDown)
    }, [pinnedCluster, pinnedCategory, clearPinnedCategory, setPinnedCluster])

    const value = useMemo(
        () => ({
            hoveredCluster,
            pinnedCluster,
            setHoveredCluster,
            setPinnedCluster,
            detailExpanded,
            setDetailExpanded,
        }),
        [
            hoveredCluster,
            pinnedCluster,
            setHoveredCluster,
            setPinnedCluster,
            detailExpanded,
        ],
    )
    return (
        <ClusterFocusContext.Provider value={value}>
            {children}
        </ClusterFocusContext.Provider>
    )
}

export const useClusterFocus = () => useContext(ClusterFocusContext)
