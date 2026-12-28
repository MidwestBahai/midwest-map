import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js"

/** @type {import('next').NextConfig} */
const nextConfig =  (phase) => {
    const isDev = phase === PHASE_DEVELOPMENT_SERVER
    return {
        // PR previews set ASSET_PREFIX to empty, to load assets from their own host
        assetPrefix: isDev
            ? undefined
            : (process.env.ASSET_PREFIX ?? 'https://map.midwestbahai.org'),
        output: 'export',
    }
}

export default nextConfig

// const nextConfig = {
//     // static build
//     // https://nextjs.org/docs/pages/building-your-application/deploying/static-exports
//     output: 'export',
// };
//
// export default nextConfig;
