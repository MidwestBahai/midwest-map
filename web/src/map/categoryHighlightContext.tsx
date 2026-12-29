import {
    createContext,
    type PropsWithChildren,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react"
import type { ClusterGroup } from "@/data/clusterGroups"
import type { Milestone } from "@/data/milestoneLabels"
import { useCanHover } from "@/lib/useCanHover"

export interface CategoryHighlight {
    clusterGroup?: ClusterGroup
    milestone?: Milestone
}

export interface CategoryHighlightContext {
    /** What to show: the hovered category if any, otherwise the pinned one. */
    categoryHighlight: CategoryHighlight
    hoveredCategory: CategoryHighlight
    pinnedCategory: CategoryHighlight
    setCategoryHighlight: (highlight: CategoryHighlight) => void
    /** Clears the hover only; a pinned category remains. */
    clearCategoryHighlight: () => void
    /** Pin a category, or unpin it if it's already pinned. */
    togglePinnedCategory: (highlight: CategoryHighlight) => void
    clearPinnedCategory: () => void
}

const defaultCategoryHighlight: CategoryHighlight = Object.freeze({})

export const hasCategory = (h: CategoryHighlight) =>
    Boolean(h.milestone || h.clusterGroup)

export const sameCategory = (a: CategoryHighlight, b: CategoryHighlight) =>
    a.milestone === b.milestone && a.clusterGroup === b.clusterGroup

const HighlightContext = createContext<CategoryHighlightContext>({
    categoryHighlight: defaultCategoryHighlight,
    hoveredCategory: defaultCategoryHighlight,
    pinnedCategory: defaultCategoryHighlight,
    setCategoryHighlight: () => {
        throw new Error("setCategoryHighlight not implemented")
    },
    clearCategoryHighlight: () => {
        throw new Error("clearCategoryHighlight not implemented")
    },
    togglePinnedCategory: () => {
        throw new Error("togglePinnedCategory not implemented")
    },
    clearPinnedCategory: () => {
        throw new Error("clearPinnedCategory not implemented")
    },
})

export const CategoryHighlightProvider = ({ children }: PropsWithChildren) => {
    const canHover = useCanHover()
    const [hoveredCategory, setHoveredCategory] = useState<CategoryHighlight>(
        defaultCategoryHighlight,
    )
    // Touch: a tap fires mouseenter but rarely mouseleave, so hover would stick
    const setCategoryHighlight = useCallback(
        (highlight: CategoryHighlight) => {
            if (canHover) setHoveredCategory(highlight)
        },
        [canHover],
    )
    useEffect(() => {
        if (!canHover) setHoveredCategory(defaultCategoryHighlight)
    }, [canHover])
    const [pinnedCategory, setPinnedCategory] = useState<CategoryHighlight>(
        defaultCategoryHighlight,
    )
    const clearCategoryHighlight = useCallback(
        () => setHoveredCategory(defaultCategoryHighlight),
        [],
    )
    const clearPinnedCategory = useCallback(
        () => setPinnedCategory(defaultCategoryHighlight),
        [],
    )
    const togglePinnedCategory = useCallback(
        (highlight: CategoryHighlight) =>
            setPinnedCategory((current) =>
                sameCategory(current, highlight)
                    ? defaultCategoryHighlight
                    : highlight,
            ),
        [],
    )

    // Esc is handled in ClusterFocusProvider (cluster first, then category)

    const value = useMemo(
        () => ({
            categoryHighlight: hasCategory(hoveredCategory)
                ? hoveredCategory
                : pinnedCategory,
            hoveredCategory,
            pinnedCategory,
            setCategoryHighlight,
            clearCategoryHighlight,
            togglePinnedCategory,
            clearPinnedCategory,
        }),
        [
            hoveredCategory,
            pinnedCategory,
            clearCategoryHighlight,
            togglePinnedCategory,
            clearPinnedCategory,
            setCategoryHighlight,
        ],
    )
    return (
        <HighlightContext.Provider value={value}>
            {children}
        </HighlightContext.Provider>
    )
}

export const useCategoryHighlight = () => useContext(HighlightContext)
