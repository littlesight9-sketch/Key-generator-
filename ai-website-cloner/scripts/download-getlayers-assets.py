#!/usr/bin/env python3
"""Download assets used by the getlayers.ai homepage clone."""
import concurrent.futures
import os
import subprocess

ROOT = os.path.join(os.path.dirname(__file__), "..", "public", "sites", "getlayers")
SRC = "https://www.getlayers.ai"

CARDS = {
    "templates": [
        "christmas-d39e6dcf04", "relay-4ee0729d77", "kova-218d52b5e6", "lumi-re-9893947dfd",
        "hale-hone-31b1c06620", "ai-studio", "kelder-16e7bb63f4", "fathom-a8c2405830",
        "leeward-42f6578e8a", "nocturne-e9048ee6d5", "brewns-b9f02b6657", "artefakt-5f7a0c9962",
    ],
    "sections": [
        "mirror-hall", "cards-cascade", "curve-reel-3dce10a7d9", "slider-slipstream",
        "numeral-steps-36a4546c6f", "segment-stack-f361993d18", "blueprint-tabs-6f6ae48458",
        "carousel-spotlight", "cards-almanac", "era-dial-e9baadeeed", "headline-gallery-e78b915c1f",
        "carousel-under-the-radar",
    ],
    "3d-scenes": [
        "tunnel-gallery-9581e0b975", "token-ring-380c9f0d90", "obsidian-rift-8bb4e5656c",
        "shop-sign-631b50c9a4", "voxel-cube-87a9b931e0", "mossy-rocks-3653f37a8e",
        "neural-cathedral-8e381928e0", "glow-city-f53bd7917f", "candle-jar-a75cba1546",
        "bioluminescent-bay-f2f8d11d8b", "aperture-iris-4783f2d5f3", "cassette-tape-034bd3c639",
    ],
    "gradients": [
        "tress", "tombac", "strigil", "serigraph", "quicksilver", "raking-83dff4a536",
        "pharos", "planckian-35aedb233d", "occultation-4963c3ba12", "laminar", "komorebi",
        "fetch-a9e593e101",
    ],
    "backgrounds": [
        "violet-bloom-cap-657e222e77", "midnight-iridescent-silk-e65eb78198",
        "lilac-crystal-moon-8d51719295", "retro-computer-flowers-94a0a6e11b",
        "rose-blue-grain-blobs-d11b98bb50", "rust-charcoal-swirl-9a30053b12",
        "pastel-dream-city-c6f2de8acb", "lilac-mushroom-clocks-d8fe407072",
        "pastel-sphere-wedge-6fc19b56bd", "green-inkblot-symmetry-9a60b02d91",
        "green-glass-pebbles-b9f5936ed6", "zen-arch-waterfall-b762f34fa3",
    ],
}

# storage kind mapping
STORAGE_KIND = {
    "templates": "templates",
    "sections": "sections",
    "3d-scenes": "3d_scenes",
    "gradients": "gradients",
    "backgrounds": "backgrounds",
}

TOOLS = [
    "text-animations", "custom-cursors", "ascii-studio", "particle-forms", "holographic-cloth",
    "depth-swarm", "kinetic-type", "cutout-type", "ocean", "halftone-pulse", "stained-glass",
    "sketchify", "fluid", "light-trails", "physics-drop", "grain", "sky-clouds", "holo-card",
    "dither-reveal", "live-wire", "ascii-type", "particle-type", "dot-globe", "light-veils",
    "image-compressor", "image-motion", "svg-to-3d", "refract", "liquid-colour", "orb-studio",
    "dither-art", "shader-backgrounds",
]

HOME_IMAGES = [
    "hiw-find-v2-poster.webp", "hiw-yours-scene-v2-poster.webp", "hiw-yours-gradient-v1-poster.webp",
    "hiw-yours-tool-v2-poster.webp", "hiw-ship-v2-poster.webp", "hiw-agent-v2-poster.webp",
    "mcp-figma-rebuild-v4-poster.webp", "mcp-website-poster.webp", "mcp-scene-poster.webp",
    "mcp-library-poster.webp", "mcp-background-poster.webp",
    "studio/generate-3d-card-poster.webp", "studio/generate-image-card-poster.webp",
    "studio/generate-video-card-poster.webp",
    "objections/flora-desktop-scroll-poster.webp", "objections/flora-phone-scroll-poster.webp",
]

HOME_VIDEOS = [
    "hiw-find-v2.mp4", "hiw-yours-scene-v2.mp4", "hiw-ship-v2.mp4", "hiw-agent-v2.mp4",
    "mcp-figma-rebuild-v4.mp4",
    "studio/generate-3d-card.mp4", "studio/generate-image-card.mp4", "studio/generate-video-card.mp4",
    "objections/flora-desktop-scroll.mp4", "objections/flora-phone-scroll.mp4",
]

FONTS = {
    "Onest-Variable.woff2": "https://www.getlayers.ai/_next/static/media/8800dfc60902df36-s.p.0w5jfcbmuwuqr.woff2",
    "GeneralSans-Regular.woff2": "https://www.getlayers.ai/_next/static/media/GeneralSans_Regular-s.p.0aqd04_idyb6d.woff2",
    "GeneralSans-Medium.woff2": "https://www.getlayers.ai/_next/static/media/GeneralSans_Medium-s.p.0rb3ehjtk_okh.woff2",
    "GeneralSans-Semibold.woff2": "https://www.getlayers.ai/_next/static/media/GeneralSans_Semibold-s.p.0hfk9k1kkjsdy.woff2",
}


def jobs():
    for slug, url in FONTS.items():
        yield url, f"fonts/{slug}"
    for group, names in CARDS.items():
        kind = STORAGE_KIND[group]
        for name in names:
            if group == "gradients" and not any(c.isdigit() for c in name.split("-")[-1]):
                url = f"{SRC}/home/gradients/{name}.webp"
            else:
                url = f"https://storage.getlayers.ai/{kind}/{name}.webp"
            yield url, f"cards/{group}/{name}.webp"
    for slug in TOOLS:
        yield f"{SRC}/tool-previews/{slug}-film-v3-poster.webp", f"tools/{slug}.webp"
    for name in HOME_IMAGES:
        yield f"{SRC}/home/{name}", f"home/{os.path.basename(name)}"
    for name in HOME_VIDEOS:
        yield f"{SRC}/home/{name}", f"home/{os.path.basename(name)}"
    yield f"{SRC}/figma/figma-hero-v3.webp", "figma-hero-v3.webp"
    yield f"{SRC}/figma/figma-hero-v3.mp4", "figma-hero-v3.mp4"


def fetch(job):
    url, rel = job
    dest = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    r = subprocess.run(
        ["curl", "-sL", "--fail", "-o", dest, url], capture_output=True, text=True
    )
    if r.returncode != 0:
        return (rel, url, "FAIL")
    return (rel, url, os.path.getsize(dest))


def main():
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for res in pool.map(fetch, list(jobs())):
            results.append(res)
    bad = [r for r in results if r[2] == "FAIL"]
    print(f"downloaded {len(results) - len(bad)}/{len(results)} files")
    for rel, url, status in bad:
        print("FAILED", rel, url, status)


if __name__ == "__main__":
    main()
