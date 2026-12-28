# Midwest Map - AI Assistant Context

This document provides context for AI assistants working on the Midwest Map project.

## Project Overview
Interactive map showing Bahá'í clusters (geographic areas for systematic growth) in the US Midwest region with milestone advancement tracking over time.

## Architecture
- **Framework:** Next.js 15 with React
- **Map:** react-map-gl/mapbox
- **Styling:** Tailwind CSS v4
- **Package Manager:** pnpm
- **Language:** TypeScript

## Data Pipeline

### Multi-Stage Process
1. **ImportShapefiles.ts**: Converts cluster shapefiles to GeoJSON (`clusters-static.geo.json`)
2. **ImportCounties.ts**: Converts county shapefiles to GeoJSON (`counties.geo.json`)
3. **MergeAdvancementData.ts**: Merges timeline data (`clusters-timeline.geo.json`)
4. **MapCountiesToClusters.ts**: Enriches counties with cluster associations (adds `clusterCode`, `clusterState`, `clusterGroup` to each county)

### Key Data Structure
```typescript
interface ClusterProperties {
  // From shapefile
  Cluster: string       // e.g., "IN-01"
  Group: string        // e.g., "INDY"
  M: string           // Original milestone marker
  
  // From timeline merge
  population: number
  currentMilestone: string  // e.g., "M3"
  timeline: Array<{
    milestone: string
    date: string      // e.g., "2011-11-11"
  }>
  firstAdvancement: string | null
  latestAdvancement: string | null
}
```

## Key Components
- `web/src/map/regionMap.tsx` - Main map component
- `web/src/map/clusterLayers.tsx` - Renders cluster polygons
- `web/src/map/floatingMapKey.tsx` - Map legend
- `web/src/components/FloatingTimelineButton.tsx` - Timeline slider for viewing historical milestones
- `web/src/components/FloatingLayerToggle.tsx` - Toggle between cluster overlay and reference map
- `web/src/components/FloatingSearch.tsx` - Search clusters/groups by code, name, city, or county
- `web/src/lib/useSearchIndex.ts` - Builds search index from GeoJSON features
- `web/src/data/milestoneLabels.ts` - Milestone definitions (M1, M2, M3, etc.)

## Commands
Run from the `web/` directory:
```bash
pnpm dev          # Development server
pnpm build        # Production build
pnpm prepare-data # Rebuild all data files
```

## Data Sources
- Shapefiles: `web/data-sources/shapefiles/clusters-YYYY.shp`
- Timeline: `web/data-sources/advancement-dates.tsv`

## Important Notes
- Cluster IDs are unique (IN-01N and IN-01S are separate from IN-01)
- Some clusters have no advancement data (OK, haven't advanced)
- Timeline spans 2011-2025
- Population data is static per cluster
- Each county belongs to exactly one cluster; clusters are composed of whole counties
- Counties have `clusterState` (IN/MI/OH) and `clusterGroup` (INDY/CLV/etc.) for filtering

## Current Status
- Timeline data structure is implemented
- Map displays current milestone status with colored polygons and labels
- Timeline slider (FloatingTimelineButton) allows viewing historical milestone states
- Layer toggle allows switching to reference map view with cluster boundaries only
- Print mode (`/print`) for generating printable maps

## Print Mode

Access via `/print` route. Features:

### Print Controls (`web/src/app/print/PrintToolbar.tsx`)
- **Label options**: Toggle which elements appear in cluster labels (codes, milestones, names, dates)
- **Scope/Area filter**: Filter visible clusters and county boundaries by state (IN, MI, OH) or cluster group (INDY, CLV, etc.)
- **Paper size**: Select target paper dimensions (affects @page CSS)
- **Timeline**: Optional historical date selection

### Key Components
- `web/src/app/print/PrintClient.tsx` - Main print page with state management
- `web/src/app/print/PrintToolbar.tsx` - Bottom toolbar with controls
- `web/src/app/print/DraggableLegend.tsx` - Draggable per-group legends
- `web/src/app/print/DraggableBox.tsx` - Draggable title box
- `web/src/app/print/usePageSize.ts` - Dynamic @page CSS + print zoom injection
- `web/src/app/print/paperDimensions.ts` - Paper size constants and container sizing
- `web/src/app/print/types.ts` - Shared types (LabelOptions)
- `web/src/map/countyBoundaries.tsx` - County boundary lines (filtered by scope)

### Architecture Notes
- Layers use Mapbox `visibility` and opacity transitions (not React mount/unmount) to preserve layer ordering
- All clusters render always; scope filtering controls visibility via opacity
- Two-pass rendering: fills first, then symbols, ensures labels stay above fills
- Draggable element positions persist to localStorage
- **Print scaling**: CSS `zoom` on `.print-container` scales the on-screen container to fill Chrome's print viewport (96 CSS px/inch × paper width). Injected dynamically by `usePageSize.ts`.
- **Font scaling**: Map labels (`printTextSize`), legends, and title scale proportionally to container width (baseline: 600px = 1.0×)
- **Map must use uncontrolled mode**: `RegionMap` uses `initialViewState` (not `viewState`) to avoid infinite render loops (React #185) during rapid zoom. With ~120 cluster layers, controlled mode cannot re-render fast enough per animation frame. `onMoveEnd` persists the final position to localStorage.

## Deployment

Static export (`next build` produces `out/`). Configure host cache headers:
- `index.html`: `max-age=0, must-revalidate` (always check for updates)
- `/_next/static/*`: `max-age=31536000, immutable` (fingerprinted, cache forever)

## TypeScript Compilation for Scripts
The import scripts use a separate TypeScript config: `web/tsconfig-import-shapefiles.json`

## Routine work

Standing permission: do these without asking, then say what you did.

- **Commit, push, open the PR** when a feature branch is finished and `pnpm test`, `pnpm lint` and
  `pnpm build` pass in `web/`. There is no CI. The repo is public, so PRs and previews are too.
- **Start the PR description with "Try it on the preview"**, written for someone who has forgotten
  the feature: 2–6 checkboxes, each one action and what you should see. Include `/print` if map
  layers changed, and a phone if the layout did. The preview link appears in a PR comment within
  a few minutes of a push. If nothing is visible, say so in one line.
- **Review each PR once**, unless it only changes docs or data. Have a fresh-context subagent run
  `/code-review`, check its findings against the code, and push the fixes you're confident about.
  Take wording, design and milestone-data questions to Bill. The reviewer doesn't start another
  review.
- **Keep open PR branches current** by merging `main` in (no rebasing) and rerunning the checks.
- **Push docs-only changes straight to `main`.**
- **Clean up finished worktrees and local branches** only when the tip is in `origin/main`,
  nothing is uncommitted, and no other session is using it. Some old branches exist only on
  Bill's laptop; report those.

Ask first: merging a PR, pushing code or data straight to `main`, or discarding unmerged work.
`main` deploys to map.midwestbahai.org nightly at 11 pm Eastern.

## Review guidelines

- Generated data edited by hand instead of through `pnpm prepare-data`: **P1**.
- Controlled `viewState` on `RegionMap`, or layers mounted/unmounted instead of hidden: **P1**.
