import { useSyncExternalStore } from "react"

/**
 * Whether the primary pointer can hover (a mouse or trackpad). Touch screens
 * emulate mousemove/mouseenter on tap, which leaves hovers that never clear, so
 * hover behaviour follows the input device rather than the screen width: a
 * phone held sideways or an iPad is still touch.
 */
const query = "(hover: hover) and (pointer: fine)"

const subscribe = (onChange: () => void) => {
    const mql = window.matchMedia(query)
    mql.addEventListener("change", onChange)
    return () => mql.removeEventListener("change", onChange)
}

export const useCanHover = () =>
    useSyncExternalStore(
        subscribe,
        () => window.matchMedia(query).matches,
        // static export: assume no hover until the client says otherwise
        () => false,
    )
