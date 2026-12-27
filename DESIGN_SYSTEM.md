# Presentation Design System

Shared visual rules for the denormalization presentation. The implementation uses local CSS and system fonts only; no font files, icon packages, or remote assets are required.

## Color palette

All core palette values and derived UI tints live in `css/theme.css`.

| Token | Value | Intended use |
|---|---|---|
| `--color-background` | `#0B1120` | Application canvas |
| `--color-surface` | `#111827` | Header, footer, slide surfaces |
| `--color-surface-elevated` | `#1E293B` | Cards, controls, raised panels |
| `--color-border` | `#334155` | Subtle separators and outlines |
| `--color-accent` | `#22D3EE` | Primary highlights, active state, progress |
| `--color-accent-secondary` | `#A78BFA` | Secondary concepts and comparisons |
| `--color-text` | `#F1F5F9` | Headings and primary text |
| `--color-text-secondary` | `#CBD5E1` | Body text |
| `--color-muted` | `#94A3B8` | Metadata and supporting labels |
| `--color-success` | `#34D399` | Positive/valid information |
| `--color-warning` | `#FBBF24` | Caution and callout emphasis |
| `--color-danger` | `#F87171` | Errors and negative states |

Use cyan as the primary accent. Use purple sparingly to separate a secondary concept or side of a comparison. Semantic colors should only indicate their semantic meaning.

## Typography

Font stacks use locally available system fonts:

- Main: `--font-family-base` — Inter when installed, then system UI, Apple/Segoe UI fallbacks.
- Code: `--font-family-code` — JetBrains Mono or Fira Code when installed, then Consolas/monospace.

Responsive scale tokens:

| Token | Desktop reference |
|---|---:|
| `--font-size-hero` | 72px |
| `--font-size-slide-title` | 48px |
| `--font-size-section` | 32px |
| `--font-size-body` | 24px |
| `--font-size-secondary` | 20px |
| `--font-size-code` | 20px |
| `--font-size-diagram` | 18px |
| `--font-size-meta` | 14–16px |

The `clamp()`-based tokens scale down on smaller viewports. Use headings for hierarchy rather than reducing body text below readable sizes.

## Spacing and shape

Use the shared spacing scale: `--space-1` (4px), `--space-2` (8px), `--space-3` (12px), `--space-4` (16px), `--space-5` (24px), `--space-6` (32px), `--space-7` (48px), and `--space-8` (64px). Prefer these tokens and layout-level `clamp()` values over one-off spacing.

Use `--radius-sm`, `--radius-md`, and `--radius-lg` for controls, cards, and large containers. Use `--border-width` for quiet borders and `--border-width-strong` for an active/highlighted edge. `--focus-ring` is the shared visible keyboard-focus treatment.

## Layout guidelines

- The application has a compact header, a dominant stage, a progress/chapter region, and a compact footer.
- Landscape slides use a centered 16:9 composition, constrained by stage height, viewport width, and `--content-max-width`.
- Keep slide content inside the stage; long technical examples and diagrams may scroll internally.
- At narrow widths, stack content columns and let chapter/progress controls scroll horizontally rather than compressing their labels.
- Keep overview content internally scrollable. It uses a responsive card grid and becomes full-screen on narrow viewports.
- Avoid page-level scrolling at standard presentation resolutions. On small/mobile screens, vertical document scrolling is acceptable when necessary to preserve readable content and controls.
- Do not assume a particular slide count; progress segments and overview cards are produced from configured metadata.

## Shared slide components

`css/components.css` is loaded by `index.html`. The available classes are:

| Class | Purpose |
|---|---|
| `.slide` | Centered slide surface and 16:9 landscape composition |
| `.slide-heading` | Primary slide title |
| `.slide-subtitle` | Chapter label or short supporting line |
| `.content-section` | Responsive collection of slide content |
| `.information-card` | Neutral content card |
| `.highlight-card` | Primary cyan-emphasis card |
| `.comparison-panel`, `.comparison-panel--primary` | Neutral or cyan comparison panel |
| `.badge`, `.badge--accent`, `.badge--secondary` | Compact labels |
| `.callout`, `.callout--success`, `.callout--danger` | Semantic callout |
| `.metric-display`, `.metric-display__value`, `.metric-display__label` | Large metric and caption |
| `.before-after`, `.before-after__before`, `.before-after__after` | Two-sided comparison |
| `.two-column`, `.three-column` | Responsive content grids |
| `.diagram-container` | Scrollable, themed SVG container |

Use these as styling primitives, not as a requirement to fill every slide with cards. Keep each slide focused, give primary content room, and avoid decorative elements that do not convey information.

## Database table conventions

Use semantic `<table>` markup with `.database-table`. Put the table identifier in a `<caption>` or a `.database-table__name` element; use `.column-name` for identifiers and `.data-type` for types. Mark keys with `.key-badge` plus `.key-badge--primary` or `.key-badge--foreign`. Mark an important row with `.is-highlighted` or `data-highlighted="true"`. Keep row and column content concise enough for projection; provide a scrollable wrapper for wide schemas.

## SQL code conventions

Use `<pre class="sql-code"><code>…</code></pre>` to preserve whitespace. Add `.sql-code--numbered` to the `<pre>` and `.sql-code__line` to each line wrapper when line numbers help discussion. Optional token classes are `.sql-keyword`, `.sql-identifier`, `.sql-string`, `.sql-number`, and `.sql-comment`. Syntax colors are intentionally CSS-only; no highlighter or JavaScript is needed.

## SVG diagram conventions

Wrap diagrams in `.diagram-container`. SVGs inherit `--diagram-node-fill`, `--diagram-node-stroke`, `--diagram-connection`, `--diagram-arrowhead`, `--diagram-label`, and `--diagram-highlight` from their local stylesheet context. Use `.diagram-node`, `.diagram-connection`, `.diagram-arrowhead`, `.diagram-label`, and `.diagram-relationship--highlighted` where useful. Keep labels large enough for projection and use shape, line style, or text in addition to color to distinguish relationships.

## Future slide development

1. Add metadata (`id`, `title`, `chapter`, `src`) to `js/config.js`; the engine's metadata contract is unchanged.
2. Create one independent HTML fragment under `slides/` with one root carrying `data-slide-root`, matching `data-slide-id` and chapter metadata.
3. Use a slide heading and one or more focused content sections. Apply `data-step` only to content that should be progressively revealed; keep step values positive and consecutive.
4. Prefer shared components and existing tokens. Add a slide-specific stylesheet under `css/slides/` only when shared primitives are insufficient.
5. Link slide-specific stylesheets explicitly from `index.html`; the engine fetches HTML fragments only and does not discover their CSS or scripts.
6. Keep all assets local, avoid external fonts/CDNs/dependencies, and validate keyboard access, text contrast, responsive fit, and reduced-motion behavior.

Slide 01 is the final introduction slide and demonstrates a scoped two-column composition with a custom inline SVG schema diagram. Slides 02 and 03 remain structural test slides that demonstrate the shared title, subtitle, information-card, and highlight-card styles.
