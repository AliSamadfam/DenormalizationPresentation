# Shared Animation System

The presentation uses CSS motion coordinated by `AnimationController` in `js/animations.js`. The engine remains the only source of slide, step, and `hidden` state. The animation controller listens to engine lifecycle `CustomEvent`s and only manages temporary animation classes; it does not navigate, change steps, or toggle `hidden`.

Animation is optional. Only slide changes and step elements explicitly marked in slide markup are animated. The persistent application header, footer, progress, and overview navigation are not animated.

## Available animations

Apply the matching `data-animation` value to an element with `data-step`:

| `data-animation` | CSS class | Motion |
|---|---|---|
| `fade-in` | `.animate-fade-in` | Opacity 0 to 1 |
| `slide-up` | `.animate-slide-up` | Short upward movement with fade |
| `slide-down` | `.animate-slide-down` | Short downward movement with fade |
| `slide-left` | `.animate-slide-left` | Short leftward movement with fade |
| `slide-right` | `.animate-slide-right` | Short rightward movement with fade |
| `scale-in` | `.animate-scale-in` | Subtle scale and fade |
| `draw-line` | `.animate-draw-line` | SVG stroke draw |
| `highlight` | `.animate-highlight` | Brief, restrained emphasis |

For slide entrance, the controller applies `.animate-slide-enter` to the loaded slide root when `presentation:slidechange` fires. The entrance uses a short fade and small vertical offset.

The CSS classes only animate while `.is-animating` is present. The controller adds/removes that state in response to engine events; merely adding an `animate-*` class does not start motion by itself.

## Progressive steps and stagger

The controller animates only elements in a newly revealed forward step. Backward step changes do not animate hidden content. Navigating to another slide cancels the previous slide's active effects. Restored positions are applied before the animation controller subscribes, so restored steps appear in their engine-defined visibility without replaying step reveals.

To animate individual elements:

```html
<p data-step="1" data-animation="fade-in">First point</p>
<p data-step="1" data-animation="slide-up">Second point</p>
```

To stagger several elements in one step, mark their shared container:

```html
<section data-animation="stagger">
  <article data-step="1" data-animation="fade-in">First item</article>
  <article data-step="1" data-animation="slide-up">Second item</article>
</section>
```

The controller applies each item's requested animation (or `slide-up` by default) and adds the stagger offset to its normal delay. Keep step attributes on the elements managed by the engine so the existing hidden/unhidden behavior remains authoritative.

## Duration, easing, and delay overrides

Shared tokens in `css/theme.css`:

- `--animation-duration-fast`: `150ms`
- `--animation-duration-standard`: `300ms`
- `--animation-duration-slow`: `500ms`
- `--animation-duration-diagram`: `800ms`
- `--animation-stagger-delay`: `80ms`
- `--animation-easing-standard` and `--animation-easing-emphasized`

All animated elements accept `--animation-duration`, `--animation-delay`, and `--animation-easing`. Define overrides on the slide root or the individual element; inherited custom properties allow a slide to set one consistent motion profile:

```css
[data-slide-id="12"] {
  --animation-duration: var(--animation-duration-slow);
  --animation-delay: 40ms;
  --animation-easing: var(--animation-easing-emphasized);
}
```

For a diagram-specific override, scope the duration to its SVG or diagram wrapper:

```css
.my-data-flow {
  --animation-duration: var(--animation-duration-diagram);
}
```

## SVG conventions

Use semantic SVG paths/lines and apply the `draw-line` animation only when a progressive step reveals them. Set `pathLength="1"` so the normalized dash values work consistently:

```html
<svg viewBox="0 0 400 120" role="img" aria-label="Data flow">
  <path
    d="M 20 60 H 360"
    pathLength="1"
    fill="none"
    stroke="currentColor"
    data-step="1"
    data-animation="draw-line"
  />
</svg>
```

Use `diagram-container` and the diagram color tokens described in `DESIGN_SYSTEM.md`. Pair color with clear labels, shapes, or line styles. There are no external libraries or runtime-generated diagrams.

## Navigation and lifecycle behavior

- On a successful slide change, the new slide root receives a subtle entrance effect.
- On a forward step change within the same slide, only that step's opted-in elements animate.
- On a backward step change, the engine hides later steps; no new animation runs.
- Resetting with R uses the same engine step event path; the engine hides later steps and the controller cancels any in-flight effects.
- On direct navigation, stale active animations are cancelled before the new slide entrance.
- On localStorage restoration, the engine restores the position before the animation controller initializes, so restored progressive content is not replayed.
- A cancelled or completed animation never alters `hidden` or presentation state.

The controller is idempotent and removes its event listeners and transient classes in `destroy()`. With `prefers-reduced-motion: reduce`, it starts no new animations; an animation already in progress is shortened to a negligible duration by CSS.
