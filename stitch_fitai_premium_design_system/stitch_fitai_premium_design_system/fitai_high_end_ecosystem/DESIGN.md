---
name: FitAI High-End Ecosystem
colors:
  surface: '#14121b'
  surface-dim: '#14121b'
  surface-bright: '#3b3842'
  surface-container-lowest: '#0f0d16'
  surface-container-low: '#1d1a24'
  surface-container: '#211e28'
  surface-container-high: '#2b2832'
  surface-container-highest: '#36333d'
  on-surface: '#e7e0ee'
  on-surface-variant: '#cbc3d7'
  inverse-surface: '#e7e0ee'
  inverse-on-surface: '#322f39'
  outline: '#948ea1'
  outline-variant: '#494455'
  surface-tint: '#cebdff'
  primary: '#cebdff'
  on-primary: '#380094'
  primary-container: '#6c3ce1'
  on-primary-container: '#e2d6ff'
  inverse-primary: '#6a39de'
  secondary: '#ffb3b0'
  on-secondary: '#68000f'
  secondary-container: '#901822'
  on-secondary-container: '#ff9e9b'
  tertiary: '#47d6ff'
  on-tertiary: '#003543'
  tertiary-container: '#006a82'
  on-tertiary-container: '#a4e6ff'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#e8ddff'
  primary-fixed-dim: '#cebdff'
  on-primary-fixed: '#21005e'
  on-primary-fixed-variant: '#5110c6'
  secondary-fixed: '#ffdad8'
  secondary-fixed-dim: '#ffb3b0'
  on-secondary-fixed: '#410006'
  on-secondary-fixed-variant: '#8c1520'
  tertiary-fixed: '#b6ebff'
  tertiary-fixed-dim: '#47d6ff'
  on-tertiary-fixed: '#001f28'
  on-tertiary-fixed-variant: '#004e60'
  background: '#14121b'
  on-background: '#e7e0ee'
  surface-variant: '#36333d'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 34px
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-caps:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 8px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 16px
  margin-mobile: 20px
  margin-desktop: 48px
---

## Brand & Style
The design system is a premium, immersive fitness environment inspired by the spatial depth of visionOS and the refined utility of iOS 18. It targets high-performance individuals who seek a sophisticated, AI-driven health partner. 

The visual style is **Spatial Glassmorphism**, characterized by high-translucency layers, vibrant accent glows, and 3D depth. The UI feels less like a flat screen and more like a collection of light-emitting objects floating in a deep space vacuum. The emotional response is one of focus, technological advancement, and luxury.

## Colors
The palette is rooted in a **Deep Space** (#0A0A1A) foundation, allowing vibrant, high-energy gradients to act as light sources within the UI.

- **Electric Purple** is the primary driver for AI interactions and brand presence.
- **Coral** serves as the secondary energy color, used for high-urgency metrics (e.g., heart rate, peak intensity).
- **Mint/Blue** and **Emerald** function as health indicators and "safe" progress markers (e.g., hydration, completed goals).
- **Glass Surfaces** utilize `rgba(255, 255, 255, 0.05)` for the fill and a more luminous `rgba(255, 255, 255, 0.12)` for borders to simulate light catching on the edge of a physical lens.

## Typography
The design system utilizes **Inter** for its neutral, geometric precision, ensuring maximum legibility against complex glass backgrounds.

Headlines should be bold and tightly tracked to command attention. For large data displays (like "Kcal burned"), use the `display-lg` style with a subtle gradient mask applied to the text. Use the `label-caps` style for small metadata and secondary category headers to provide a clear hierarchy without occupying significant vertical space.

## Layout & Spacing
This design system follows a strict **8px linear grid** to maintain harmony across mobile and spatial interfaces. 

- **Mobile:** Uses a fluid single-column layout with 20px side margins. Elements are grouped into glass "pods" that stretch to the margin edges.
- **Spatial/Tablet:** Uses a multi-pane layout. The main content floats in a central glass vessel (max-width: 1200px), while supplementary AI stats appear in secondary "ornaments" floating to the side.
- **Rhythm:** Vertical stack spacing should primarily use `lg` (24px) between distinct modules and `sm` (8px) between related elements within a card.

## Elevation & Depth
Depth is not communicated through traditional drop shadows but through **optical thickness and luminosity**.

1.  **Level 0 (Background):** Pure #0A0A1A.
2.  **Level 1 (Main Surface):** Glass blur (20px) with 5% white fill. Used for primary cards.
3.  **Level 2 (Active Elements):** Glass blur (30px) with 10% white fill and a vibrant inner-glow.
4.  **Level 3 (AI/Modals):** Floating elements with a "Drop Shadow" that is actually a diffuse color-tinted glow (e.g., #6C3CE1 at 20% opacity with a 40px blur).

Always use a 1px solid border at 12% white opacity to define the edges of glass surfaces, ensuring they don't blend into each other.

## Shapes
The shape language is modern and "comfortably organic." 

- **Cards:** Use a standard 24px corner radius (`rounded-lg` in this system) to create a friendly, approachable high-end feel.
- **Buttons:** All primary actions utilize a 30px radius or "Pill" shape to distinguish them from the containers they sit in.
- **AI Orbs:** Use perfect circles (50% radius) to represent the fluid, non-static nature of artificial intelligence.

## Components
### Buttons
Primary buttons use the **Electric Purple** gradient with a 3D lift effect. The "lift" is achieved by adding a 1px top highlight and a 2px bottom "shadow" that is a darker shade of the primary color. On press, the button should shrink by 3% using the specified spring animation.

### Glass Dock (Navigation)
A floating bottom bar (85px height) with a 30px backdrop blur. It should not touch the screen edges, instead floating 16px above the bottom safe area with a width of approximately 92%.

### Floating AI Orb
A circular glass element that pulsates using a CSS animation between a 10px and 25px outer glow of **Electric Purple** and **Coral**. This is the trigger for the FitAI voice/chat interface.

### Progress Rings
Utilize 4px to 8px stroke widths. The background of the ring should be `rgba(255,255,255,0.05)` and the active progress should be a gradient stroke (e.g., Emerald to Mint). Use rounded line-caps for a softer finish.

### Input Fields
Inputs are semi-transparent glass wells with a 1px border. On focus, the border transitions from 12% white to 100% Electric Purple.

### Animation Specs
All UI transitions (cards appearing, modal slides, button clicks) must use the **Spring System**:
- **Damping:** 12
- **Stiffness:** 120
This ensures the interface feels "physical" and responsive rather than mechanical.