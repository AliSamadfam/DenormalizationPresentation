# Denormalization: When and Why It's Useful

A 28-slide presentation website built with HTML, CSS, vanilla JavaScript modules, and SVG.

## Run locally

Open this folder with Visual Studio Code and start **Live Server** from `index.html`. The project has no external runtime dependencies and is structured to work offline.

## Structure

- `index.html` provides the application shell, slide stage, navigation, progress, overview, and fullscreen controls.
- `css/` contains the design tokens, shared slide components, layout, navigation, progress, overview, fullscreen, and animation styles.
- `js/` contains the presentation engine and separate navigation, progress, overview, fullscreen, persistence, and animation controllers.
- `slides/` contains the final introduction slide plus two structural test slide fragments. The remaining planned slides have not been created.
- `assets/` contains local directories for fonts, icons, images, and diagrams.

The presentation position is restored from local storage when available; the presentation still starts at the first slide and step zero when there is no valid saved position.

See [PROJECT_STATUS.md](./PROJECT_STATUS.md) for the audited implementation status and outstanding work.

See [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) for the visual tokens and guidance for building future slides.

See [ANIMATION_SYSTEM.md](./ANIMATION_SYSTEM.md) for opt-in slide and progressive-step animation guidance.
