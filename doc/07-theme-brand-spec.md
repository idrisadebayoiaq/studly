# Theme and Brand Specification

## Brand

Name: STUDLY  
Positioning: academic productivity and student-life management  
Promise: **Academic life, organized.**

The default identity is Academic Blue. Replace the current butter/brown brand
without hard-coding new colors into screens.

## Theme model

Two independent settings:

- palette: `academicBlue`, `indigoStudy`, `emeraldGrowth`, `amberEnergy`,
  `roseCalm`
- mode: `light`, `dark`, `system`

Store both locally and in `user_settings`.

## Semantic token contract

All components consume tokens:

```text
colors.background
colors.surface
colors.surfaceElevated
colors.primary
colors.primaryHover
colors.primaryMuted
colors.text
colors.textSecondary
colors.textMuted
colors.border
colors.focus
colors.success
colors.warning
colors.error
colors.info
colors.overlay
colors.tabBar
colors.chart1..chart5
```

Also centralize:

- typography roles
- spacing
- radii
- shadows/elevation
- motion duration/easing
- touch targets
- breakpoints/content widths

## Theme 1 — Academic Blue / Focus (default)

Light:

- primary `#2563EB`
- secondary `#60A5FA`
- background `#F8FAFC`
- card `#FFFFFF`
- text `#0F172A`
- muted `#64748B`
- border `#E2E8F0`

Dark:

- primary `#3B82F6`
- secondary `#60A5FA`
- background `#0B1220`
- card `#111827`
- text `#F8FAFC`
- muted `#94A3B8`
- border `#1E293B`

## Additional palettes

Each uses the default neutral hierarchy unless contrast testing requires a
palette-specific adjustment:

- Indigo / Study: primary `#6366F1`
- Emerald / Growth: primary `#059669`
- Amber / Energy: primary `#D97706`
- Rose / Calm: primary `#E11D48`

For every palette derive tested values for:

- primary pressed/hover
- primary foreground
- muted selected surface
- focus ring
- chart accents

Do not generate arbitrary colors at runtime. Commit curated tokens.

## Semantic colors

Success, warning and error are not palette decoration. Keep their meaning and
contrast stable. Never use the theme primary as an error or success signal.

## Component requirements

Theme changes affect:

- Buttons
- Navigation and tabs
- Cards
- Inputs and focus
- Borders
- Progress and charts
- selected states
- empty states and illustrations

Do not make every card colorful. Use primary color for actions, selection and
small emphasis.

## Typography

Create roles such as:

- display
- screenTitle
- sectionTitle
- body
- bodyStrong
- label
- caption
- numericMetric

All roles scale with the user’s text-size setting and system accessibility.
Deprecate direct static `FontSize` use in screens.

## Implementation migration

1. Add palette/mode types and complete token objects.
2. Extend `ThemeContext` with selected palette.
3. Migrate reusable UI primitives first.
4. Add lint/search gate for hard-coded product colors.
5. Migrate screens by phase.
6. Remove legacy `butter`/`brown` compatibility tokens last.

## Brand assets

Direction:

- blue background
- recognizable white S
- restrained cap/book/page academic cue
- consistent app icon, splash, auth, web and marketing

Asset work requires store-safe adaptive icon, monochrome Android icon, iOS icon,
splash and favicon variants.

## Acceptance

- five palettes support light/dark/system
- contrast passes accessibility checks
- no screen requires palette-specific code
- semantic status colors remain clear
- typography scales without clipping
- charts remain distinguishable without relying only on color
