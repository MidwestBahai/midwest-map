"use client"

import type { Feature } from "geojson"
import { X } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { clusterCities } from "@/data/clusterCities"
import { clusterCounties } from "@/data/clusterCounties"
import { getClusterGroupAtDate, getGroupInfo } from "@/data/clusterGroups"
import clusterData from "@/data/clusters-timeline.geo.json"
import type { TimelineEntry } from "@/data/getMilestoneAtDate"
import { milestoneLabels } from "@/data/milestoneLabels"
import { useCanHover } from "@/lib/useCanHover"
import {
    type CategoryHighlight,
    hasCategory as isCategorySet,
    sameCategory,
    useCategoryHighlight,
} from "@/map/categoryHighlightContext"
import { milestoneColor } from "@/map/clusterColor"
import { useClusterFocus } from "@/map/clusterFocusContext"
import {
    effectiveClusterMilestone,
    isClusterHighlighted,
} from "@/map/clusterHighlight"

const features = clusterData.features as Feature[]
const featureByCode = new Map(
    features.map((f) => [`${f.properties?.Cluster}`, f]),
)
const regionPopulation = features.reduce(
    (sum, f) => sum + (populationOf(f) ?? 0),
    0,
)
const timelineStart = new Date("2011-01-01")

// Display order, lowest to highest
const milestoneOrder = ["n", "e", "m1", "m2", "m2r", "m3", "m3r"]
const shortLabels: Record<string, string> = {
    n: "None",
    e: "Emerging",
    m1: "M1",
    m2: "M2",
    m2r: "M2R",
    m3: "M3",
    m3r: "M3R",
}
// Neutral hue for bars that mix groups
const neutralHue = 250

function populationOf(f: Feature): number | undefined {
    const p = f.properties?.population
    return typeof p === "number" ? p : undefined
}

const formatPopulation = (n: number) =>
    n >= 1_000_000
        ? `${(n / 1_000_000).toFixed(1)}M`
        : n >= 1000
          ? `${Math.round(n / 1000)}k`
          : `${n}`

const formatMonth = (d: Date) =>
    d.toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    })

const yearsBetween = (a: Date, b: Date) =>
    (b.getTime() - a.getTime()) / (365.25 * 24 * 3600 * 1000)

const milestoneLabel = (m: string) =>
    milestoneLabels[m as keyof typeof milestoneLabels] ?? m.toUpperCase()

/** Delay a value's changes, so sweeping across the map doesn't flicker the panel. */
function useDebouncedValue<T>(value: T, ms: number): T {
    const [debounced, setDebounced] = useState(value)
    useEffect(() => {
        const t = setTimeout(() => setDebounced(value), ms)
        return () => clearTimeout(t)
    }, [value, ms])
    return debounced
}

/**
 * Info about whatever is in focus. Priority: hovered key category, pinned
 * cluster, hovered cluster, pinned category, then the whole region. A pinned
 * cluster locks the panel against map hover (presenting, or switching to
 * another window and back); key hover still previews, being deliberate and
 * next to the panel. Hover only happens on devices that can hover (see
 * useCanHover); the providers ignore it elsewhere.
 *
 * `compact` (phone layout): a shorter detail with a "More" toggle, and a
 * two-line summary.
 */
export const ClusterInfoPanel = ({
    currentDate,
    compact = false,
    summaryExpanded = false,
    onSummaryExpandedChange,
}: {
    currentDate: Date
    compact?: boolean
    /** Compact only: the summary shows its full stats (the key hides its grid to make room) */
    summaryExpanded?: boolean
    onSummaryExpandedChange?: (expanded: boolean) => void
}) => {
    const { hoveredCluster, pinnedCluster, setPinnedCluster } =
        useClusterFocus()
    const { hoveredCategory, pinnedCategory, clearPinnedCategory } =
        useCategoryHighlight()
    const debouncedHover = useDebouncedValue(hoveredCluster, 100)

    const focusCode = isCategorySet(hoveredCategory)
        ? undefined
        : (pinnedCluster ?? debouncedHover)
    const focusFeature = focusCode ? featureByCode.get(focusCode) : undefined
    const summaryCategory = isCategorySet(hoveredCategory)
        ? hoveredCategory
        : pinnedCategory

    return (
        <div className="text-sm">
            {focusFeature ? (
                <ClusterDetail
                    key={focusCode}
                    feature={focusFeature}
                    currentDate={currentDate}
                    isPinned={focusCode === pinnedCluster}
                    onUnpin={() => setPinnedCluster(undefined)}
                    compact={compact}
                />
            ) : (
                <ClusterSummary
                    categoryHighlight={summaryCategory}
                    currentDate={currentDate}
                    onPick={setPinnedCluster}
                    isPinned={sameCategory(summaryCategory, pinnedCategory)}
                    onUnpin={clearPinnedCategory}
                    compact={compact}
                    expanded={summaryExpanded}
                    onExpandedChange={onSummaryExpandedChange}
                />
            )}
        </div>
    )
}

// --- Phone peek -----------------------------------------------------------

/**
 * One line for a pinned cluster, e.g. "IN-03 · 2nd Milestone · since 2021",
 * as of the slider's date. Rendered in the key's header.
 */
export const ClusterPeek = ({
    code,
    currentDate,
}: {
    code: string
    currentDate: Date
}) => {
    const feature = featureByCode.get(code)
    if (!feature) return null
    const group = getClusterGroupAtDate(feature.properties ?? {}, currentDate)
    const { milestone, advancementDate } = effectiveClusterMilestone(
        feature,
        currentDate,
    )
    return (
        <span className="flex items-center gap-2 min-w-0">
            <span
                className="inline-block w-4 h-4 rounded shrink-0"
                style={{
                    backgroundColor: milestoneColor(
                        milestone,
                        getGroupInfo(group).baseHue,
                        200,
                    ),
                }}
            />
            <span className="text-sm leading-tight text-left">
                <span className="font-semibold">{code}</span> ·{" "}
                {milestoneLabel(milestone)}
                {advancementDate && (
                    <span className="text-gray-600">
                        {" "}
                        · since {advancementDate.getUTCFullYear()}
                    </span>
                )}
            </span>
        </span>
    )
}

/** The pinned cluster's compact detail, opened from its peek on phones. */
export const PinnedClusterDetail = ({ currentDate }: { currentDate: Date }) => {
    const { pinnedCluster } = useClusterFocus()
    const feature = pinnedCluster ? featureByCode.get(pinnedCluster) : undefined
    if (!feature) return null
    return (
        <div className="text-sm">
            <ClusterDetail
                key={pinnedCluster}
                feature={feature}
                currentDate={currentDate}
                // the peek below carries the unpin ×
                isPinned={false}
                onUnpin={() => {}}
                compact
            />
        </div>
    )
}

// --- Single cluster -------------------------------------------------------

const ClusterDetail = ({
    feature,
    currentDate,
    isPinned,
    onUnpin,
    compact,
}: {
    feature: Feature
    currentDate: Date
    isPinned: boolean
    onUnpin: () => void
    compact: boolean
}) => {
    const [showMore, setShowMore] = useState(false)
    const canHover = useCanHover()
    const full = !compact || showMore
    const props = feature.properties ?? {}
    const code = `${props.Cluster}`
    const group = getClusterGroupAtDate(props, currentDate)
    const groupInfo = getGroupInfo(group)
    const { milestone, advancementDate } = effectiveClusterMilestone(
        feature,
        currentDate,
    )
    const population = populationOf(feature)
    const populationRank = useMemo(() => {
        if (population === undefined) return undefined
        return (
            features.filter((f) => (populationOf(f) ?? 0) > population).length +
            1
        )
    }, [population])
    const timeline = (props.timeline as TimelineEntry[] | undefined) ?? []
    const pastTimeline = timeline.filter((t) => new Date(t.date) <= currentDate)
    const groupTimeline = props.groupTimeline as
        | { group: string; from: string }[]
        | undefined
    const counties = clusterCounties[code] ?? []
    const cities = clusterCities[code] ?? []

    return (
        <div>
            <div className="flex items-start gap-2">
                <div className="flex-1">
                    <div className="font-semibold text-base leading-tight">
                        {code} · {props["Cluster Na"]}
                    </div>
                    <div className="text-gray-600">
                        {groupInfo.displayName} · {props.ST}
                    </div>
                </div>
                {isPinned && (
                    <button
                        type="button"
                        onClick={onUnpin}
                        className="text-gray-500 hover:text-gray-900 p-0.5"
                        title="Unpin (Esc)"
                    >
                        <X className="h-4 w-4" />
                    </button>
                )}
            </div>

            <div className="mt-2 flex items-center gap-2">
                <span
                    className="inline-block w-4 h-4 rounded"
                    style={{
                        backgroundColor: milestoneColor(
                            milestone,
                            groupInfo.baseHue,
                            200,
                        ),
                    }}
                />
                <span className="font-medium">{milestoneLabel(milestone)}</span>
            </div>
            {advancementDate && (
                <div className="text-gray-600">
                    since {formatMonth(advancementDate)} (
                    {yearsBetween(advancementDate, currentDate).toFixed(1)}{" "}
                    years)
                </div>
            )}

            <TimelineStrip
                feature={feature}
                hue={groupInfo.baseHue}
                currentDate={currentDate}
            />
            {full && pastTimeline.length > 1 && (
                <div className="text-xs text-gray-600">
                    {pastTimeline.slice(1).map((t, i) => (
                        // index key: some clusters have two entries on one date
                        // biome-ignore lint/suspicious/noArrayIndexKey: static list
                        <span key={i}>
                            {i > 0 && " · "}
                            {pastTimeline[i].milestone}→{t.milestone} in{" "}
                            {yearsBetween(
                                new Date(pastTimeline[i].date),
                                new Date(t.date),
                            ).toFixed(1)}
                            y
                        </span>
                    ))}
                </div>
            )}

            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
                <dt className="text-gray-500">People</dt>
                <dd>
                    {population !== undefined
                        ? `${population.toLocaleString()} (#${populationRank} of ${features.length})`
                        : "unknown"}
                </dd>
                {full && counties.length > 0 && (
                    <>
                        <dt className="text-gray-500">
                            {counties.length === 1 ? "County" : "Counties"}
                        </dt>
                        <dd>{counties.join(", ")}</dd>
                    </>
                )}
                {full && cities.length > 0 && (
                    <>
                        <dt className="text-gray-500">Cities</dt>
                        <dd>{cities.join(", ")}</dd>
                    </>
                )}
                {full && groupTimeline && groupTimeline.length > 1 && (
                    <>
                        <dt className="text-gray-500">Group</dt>
                        <dd>
                            {groupTimeline
                                .map((g) => getGroupInfo(g.group).displayName)
                                .join(" → ")}{" "}
                            <span className="text-gray-500">
                                (
                                {formatMonth(
                                    new Date(
                                        groupTimeline[groupTimeline.length - 1]
                                            .from,
                                    ),
                                )}
                                )
                            </span>
                        </dd>
                    </>
                )}
            </dl>
            {compact && (
                <button
                    type="button"
                    onClick={() => setShowMore(!showMore)}
                    className="mt-1 text-xs text-blue-600 hover:underline"
                >
                    {showMore ? "Less" : "More"}
                </button>
            )}
            {!isPinned && !compact && canHover && (
                <div className="mt-2 text-xs text-gray-400">
                    Click the cluster to pin
                </div>
            )}
        </div>
    )
}

/** Milestone periods as colored segments from 2011 to now; the slider's date is marked. */
const TimelineStrip = ({
    feature,
    hue,
    currentDate,
}: {
    feature: Feature
    hue: number
    currentDate: Date
}) => {
    const props = feature.properties ?? {}
    const timeline = (props.timeline as TimelineEntry[] | undefined) ?? []
    const end = new Date(Math.max(Date.now(), currentDate.getTime()))
    const span = end.getTime() - timelineStart.getTime()
    const x = (d: Date) =>
        Math.max(
            0,
            Math.min(1, (d.getTime() - timelineStart.getTime()) / span),
        ) * 100

    // Segment boundaries: start, each advancement, end
    const rawM = `${props.M || "N"}`.toLowerCase()
    const segments =
        timeline.length === 0
            ? [{ from: timelineStart, milestone: rawM }]
            : [
                  { from: timelineStart, milestone: "e" },
                  ...timeline.map((t, i) => {
                      const m = t.milestone.toLowerCase()
                      const isLast = i === timeline.length - 1
                      // keep the reservoir suffix on the final period
                      return {
                          from: new Date(t.date),
                          milestone:
                              isLast && rawM.replace("r", "") === m ? rawM : m,
                      }
                  }),
              ]
    const years = [2012, 2016, 2020, 2024]

    return (
        <div className="mt-2">
            <svg
                viewBox="0 0 100 9"
                preserveAspectRatio="none"
                className="block w-full h-[18px]"
                role="img"
                aria-label="Milestone history"
            >
                {segments.map((s, i) => {
                    const to = segments[i + 1]?.from ?? end
                    const future = s.from > currentDate
                    return (
                        <rect
                            // index key: two advancements can share a date (MI-17)
                            // biome-ignore lint/suspicious/noArrayIndexKey: static list
                            key={i}
                            x={x(s.from)}
                            width={Math.max(0, x(to) - x(s.from))}
                            y={0}
                            height={7}
                            fill={milestoneColor(s.milestone, hue, 230)}
                            opacity={future ? 0.25 : 1}
                        >
                            <title>
                                {milestoneLabel(s.milestone)} from{" "}
                                {formatMonth(s.from)}
                            </title>
                        </rect>
                    )
                })}
                <line
                    x1={x(currentDate)}
                    x2={x(currentDate)}
                    y1={0}
                    y2={8.5}
                    stroke="black"
                    strokeWidth={0.6}
                    vectorEffect="non-scaling-stroke"
                />
            </svg>
            {/* Year labels as HTML: the stretched viewBox would distort SVG text */}
            <div className="relative h-4 text-[10px] leading-4 text-gray-500">
                {years.map((y) => (
                    <span
                        key={y}
                        className="absolute -translate-x-1/2"
                        style={{ left: `${x(new Date(`${y}-01-01`))}%` }}
                    >
                        {y}
                    </span>
                ))}
            </div>
        </div>
    )
}

// --- Several clusters -----------------------------------------------------

const ClusterSummary = ({
    categoryHighlight,
    currentDate,
    onPick,
    isPinned,
    onUnpin,
    compact,
    expanded,
    onExpandedChange,
}: {
    categoryHighlight: CategoryHighlight
    currentDate: Date
    onPick: (code: string) => void
    isPinned: boolean
    onUnpin: () => void
    compact: boolean
    expanded: boolean
    onExpandedChange?: (expanded: boolean) => void
}) => {
    const canHover = useCanHover()
    const { milestone: catMilestone, clusterGroup: catGroup } =
        categoryHighlight
    const hasCategory = Boolean(catMilestone || catGroup)

    const rows = useMemo(
        () =>
            features
                .map((f) => {
                    const { milestone } = effectiveClusterMilestone(
                        f,
                        currentDate,
                    )
                    return {
                        feature: f,
                        code: `${f.properties?.Cluster}`,
                        milestone,
                        group: getClusterGroupAtDate(f.properties, currentDate),
                        population: populationOf(f),
                    }
                })
                .filter(
                    (r) =>
                        !hasCategory ||
                        isClusterHighlighted(
                            r.feature,
                            r.milestone,
                            currentDate,
                            undefined,
                            categoryHighlight,
                        ),
                )
                .sort(
                    (a, b) =>
                        milestoneOrder.indexOf(b.milestone) -
                            milestoneOrder.indexOf(a.milestone) ||
                        (b.population ?? 0) - (a.population ?? 0),
                ),
        [categoryHighlight, currentDate, hasCategory],
    )

    const population = rows.reduce((s, r) => s + (r.population ?? 0), 0)
    const missingPopulation = rows.filter((r) => r.population === undefined)
    const title = [
        catGroup && getGroupInfo(catGroup).displayName,
        catMilestone && milestoneLabel(catMilestone),
    ]
        .filter(Boolean)
        .join(" · ")

    // Bar: split by group when a milestone alone is selected (otherwise it'd
    // be one color), else split by milestone.
    const splitByGroup = Boolean(catMilestone && !catGroup)
    const barHue = catGroup ? getGroupInfo(catGroup).baseHue : neutralHue
    const segments = useMemo(() => {
        const counts = new Map<string, number>()
        for (const r of rows) {
            const key = splitByGroup ? r.group : r.milestone
            counts.set(key, (counts.get(key) ?? 0) + 1)
        }
        const keys = splitByGroup
            ? [...counts.keys()].sort()
            : milestoneOrder.filter((m) => counts.has(m))
        return keys.map((key) => ({
            key,
            count: counts.get(key) ?? 0,
            label: splitByGroup ? key : (shortLabels[key] ?? key),
            color: splitByGroup
                ? milestoneColor(
                      catMilestone ?? "m1",
                      getGroupInfo(key).baseHue,
                      220,
                  )
                : milestoneColor(key, barHue, 220),
        }))
    }, [rows, splitByGroup, catMilestone, barHue])

    // Advancements in the 12 months up to the slider's date
    const yearAgo = new Date(currentDate.getTime() - 365.25 * 24 * 3600 * 1000)
    const recent = rows
        .flatMap((r) =>
            ((r.feature.properties?.timeline as TimelineEntry[]) ?? [])
                .filter((t) => {
                    const d = new Date(t.date)
                    return d > yearAgo && d <= currentDate
                })
                .map((t) => ({ code: r.code, ...t })),
        )
        .sort((a, b) => b.date.localeCompare(a.date))

    const clusterCount = `${rows.length} ${rows.length === 1 ? "cluster" : "clusters"}`
    const peopleLine = `${formatPopulation(population)} people${
        hasCategory
            ? ` (${Math.round((100 * population) / regionPopulation)}% of region)`
            : ""
    }`
    const moreOrLess = compact && onExpandedChange && (
        <button
            type="button"
            onClick={() => onExpandedChange(!expanded)}
            className="mt-1 text-xs text-blue-600 hover:underline"
        >
            {expanded ? "Less" : "More"}
        </button>
    )

    // Phones: break after the count, so the two lines are of similar width
    if (compact && !expanded)
        return (
            <div className="text-gray-600">
                <div>
                    <span className="font-semibold text-gray-900">
                        {title || "Midwest Region"}
                    </span>
                    : {clusterCount}
                </div>
                <div>{peopleLine}</div>
                {moreOrLess}
            </div>
        )

    return (
        <div>
            <div className="flex items-start gap-2">
                <div className="flex-1 font-semibold text-base leading-tight">
                    {title || "Midwest Region"}
                </div>
                {hasCategory && isPinned && (
                    <button
                        type="button"
                        onClick={onUnpin}
                        className="text-gray-500 hover:text-gray-900 p-0.5"
                        title="Unpin (Esc)"
                    >
                        <X className="h-4 w-4" />
                    </button>
                )}
            </div>
            <div className="text-gray-600">
                <div>{clusterCount}</div>
                <div>{peopleLine}</div>
            </div>
            {missingPopulation.length > 0 && (
                <div className="text-xs text-gray-400">
                    population unknown for{" "}
                    {missingPopulation.map((r) => r.code).join(", ")}
                </div>
            )}

            {rows.length > 0 && (
                <>
                    <div className="mt-2 flex h-4 w-full overflow-hidden rounded">
                        {segments.map((s) => (
                            <div
                                key={s.key}
                                style={{
                                    flexGrow: s.count,
                                    backgroundColor: s.color,
                                }}
                                title={`${s.label}: ${s.count}`}
                            />
                        ))}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-gray-600">
                        {segments.map((s) => (
                            <span key={s.key}>
                                {s.label} {s.count}
                            </span>
                        ))}
                    </div>
                </>
            )}

            {recent.length > 0 && (
                <div className="mt-2">
                    <div className="text-xs font-medium text-gray-500">
                        Past 12 months
                    </div>
                    <div className="text-xs">
                        {recent.slice(0, 6).map((t, i) => (
                            <span key={`${t.code}-${t.milestone}`}>
                                {i > 0 && " · "}
                                {t.code} → {t.milestone} (
                                {formatMonth(new Date(t.date))})
                            </span>
                        ))}
                        {recent.length > 6 && ` · +${recent.length - 6} more`}
                    </div>
                </div>
            )}

            {hasCategory && rows.length <= 24 ? (
                <div className="mt-2 flex flex-wrap gap-1">
                    {rows.map((r) => (
                        <button
                            type="button"
                            key={r.code}
                            onClick={() => onPick(r.code)}
                            className="rounded px-1 text-xs tabular-nums hover:ring-1 hover:ring-gray-500"
                            style={{
                                backgroundColor: milestoneColor(
                                    r.milestone,
                                    getGroupInfo(r.group).baseHue,
                                    110,
                                ),
                            }}
                            title={`${r.feature.properties?.["Cluster Na"]} — click to pin`}
                        >
                            {r.code}
                        </button>
                    ))}
                </div>
            ) : (
                !hasCategory &&
                !compact && (
                    <div className="mt-2 text-xs text-gray-400">
                        {canHover ? "Hover or click" : "Tap"} a cluster, or the
                        key below
                    </div>
                )
            )}
            {moreOrLess}
        </div>
    )
}
