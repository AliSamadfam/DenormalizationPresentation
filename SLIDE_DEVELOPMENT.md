# Slide Development Guide

- Read and follow [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) and [ANIMATION_SYSTEM.md](./ANIMATION_SYSTEM.md).
- For routine slide work, edit only the target slide HTML, its CSS, and a short `PROJECT_STATUS.md` entry. All 28 slide files, metadata, chapter assignments, and stylesheet registrations already exist; do not modify `config.js` or `index.html`.
- Preserve the existing slide-root attributes and presentation-engine contracts. Use consecutive positive `data-step` values and let the engine manage visibility.
- Put progressive SVG content inside engine-managed HTML wrappers. SVG is allowed; choose the simplest suitable implementation.
- Reserve space for progressive content to prevent unintended layout shifts. Scope slide styles to that slide and use existing design tokens.
- Preserve Previous, R reset, refresh restoration, and reduced-motion behavior.
- Keep presentation content in English and use consistent e-commerce sample data, including Ali and Sahel.
- Label illustrative numbers clearly; never fabricate measured performance results.
- At 1366×768 and 1280×720, check readability, clipping, and actual internal element overlap.
- Verify only the target slide; do not repeat infrastructure regression tests. Confirm the active slide ID and step before browser assertions, use short browser actions and compact output, and retry failed checks at most once.
- Report unresolved issues rather than entering repeated repair loops. Do not refactor working modules or add unrequested features.
- Return a concise completion report and stop.
