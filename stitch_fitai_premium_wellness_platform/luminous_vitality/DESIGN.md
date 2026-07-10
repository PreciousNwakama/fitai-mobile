---
name: Luminous Vitality
colors:
  surface: '#f8f9ff'
  surface-dim: '#d0dbed'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e6eeff'
  surface-container-high: '#dee9fc'
  surface-container-highest: '#d9e3f6'
  on-surface: '#121c2a'
  on-surface-variant: '#3c4a46'
  inverse-surface: '#27313f'
  inverse-on-surface: '#eaf1ff'
  outline: '#6b7a76'
  outline-variant: '#bacac5'
  surface-tint: '#006b5f'
  primary: '#006b5f'
  on-primary: '#ffffff'
  primary-container: '#2dd4bf'
  on-primary-container: '#00574d'
  inverse-primary: '#3cddc7'
  secondary: '#0058be'
  on-secondary: '#ffffff'
  secondary-container: '#2170e4'
  on-secondary-container: '#fefcff'
  tertiary: '#a43073'
  on-tertiary: '#ffffff'
  tertiary-container: '#ffa2ce'
  on-tertiary-container: '#8d1c60'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#62fae3'
  primary-fixed-dim: '#3cddc7'
  on-primary-fixed: '#00201c'
  on-primary-fixed-variant: '#005047'
  secondary-fixed: '#d8e2ff'
  secondary-fixed-dim: '#adc6ff'
  on-secondary-fixed: '#001a42'
  on-secondary-fixed-variant: '#004395'
  tertiary-fixed: '#ffd8e7'
  tertiary-fixed-dim: '#ffafd3'
  on-tertiary-fixed: '#3d0026'
  on-tertiary-fixed-variant: '#85145a'
  background: '#f8f9ff'
  on-background: '#121c2a'
  surface-variant: '#d9e3f6'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-sm:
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
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  container-padding: 20px
  stack-gap: 12px
---

## Brand & Style

The design system is engineered for the high-end wellness-tech landscape of 2026. It embodies an "Intelligent Vitality" persona—sophisticated, proactive, and calm. The target audience consists of health-conscious individuals who value precision and data but seek a restorative rather than overwhelming digital experience.

The visual style is a hybrid of **Minimalism** and **Soft-Tactile Modernism**. It prioritizes high-quality whitespace and intentional depth to reduce cognitive load while maintaining a premium, "lifestyle" feel. The emotional response should be one of quiet confidence and energized clarity.

## Colors

The palette leverages a "Nature-Tech" spectrum. The **Primary Fresh Green** (#2DD4BF) is used for action-oriented elements and movement-related data. The **Secondary Soft Blue** (#3B82F6) represents AI intelligence, insights, and recovery metrics.

**Neutral Logic:**
- **Background:** A warm off-white (#FAFAF9) to prevent eye strain and feel more organic than pure white.
- **Surface:** Pure white (#FFFFFF) is reserved for cards and elevated containers to create a clear visual hierarchy.
- **Text:** Deep Charcoal (#1F2937) for high legibility without the harshness of true black.
- **Accents:** Coral/Orange (#FB923C) is utilized sparingly for high-energy notifications and critical health warnings.

## Typography

The typography system uses **Inter** for its exceptional legibility and systematic weights. The hierarchy is designed to highlight data points while keeping descriptive text secondary.

- **Display & Headlines:** Utilize tighter letter spacing and heavier weights to create a "grounded" feel for high-level summaries.
- **Body Text:** Uses a standard weight with generous line height to ensure readability during physical activity.
- **Labels:** Small labels use a medium weight and slight tracking to remain distinct even at small scales, particularly in data-heavy charts.

## Layout & Spacing

This design system employs a **4px baseline grid** to ensure mathematical harmony across all components. 

- **Mobile Viewport:** Utilizes a fluid layout with a fixed horizontal margin of 20px. 
- **Vertical Rhythm:** A standard stack gap of 12px is used between related items in a list, while 24px is used between major content sections.
- **Safe Areas:** Adheres strictly to device safe-areas for navigation and status bars to ensure the premium "full-bleed" look remains functional.

## Elevation & Depth

To achieve the "Soft Depth" requirement, the design system avoids heavy, dark shadows. Instead, it uses **Ambient Tonal Shadows**.

- **Shadow Character:** Shadows are extremely diffused (Blur: 20-40px) with low opacity (4-8%). They are tinted slightly with the primary or secondary colors to create a sense of glowing atmosphere rather than physical weight.
- **Tonal Layering:** 
  - Level 0: Background (#FAFAF9)
  - Level 1: Primary Cards (#FFFFFF) with subtle shadow.
  - Level 2: Interactive elements or modals, using a slightly higher shadow elevation and a very thin 1px inside border (10% opacity) to define edges.

## Shapes

The shape language is "Organic Geometric." While the structural grid is rigid, the corners are generous to evoke a sense of friendliness and safety.

- **Standard Containers:** Use a 16px radius (`rounded-lg`) to balance modern tech aesthetics with softness.
- **Interactive Elements:** Buttons and input fields mirror the container radius or slightly exceed it for a tactile, "pressable" feel.
- **Progress Rings:** Use rounded caps on all stroke paths to maintain the soft visual language across data visualizations.

## Components

### Buttons
- **Primary:** Solid Fresh Green with white text. High-contrast, 16px corner radius.
- **Secondary:** Transparent background with a 1.5px Soft Blue border and Soft Blue text.
- **Ghost:** No background or border; Deep Charcoal text with 50% opacity.

### Modern Cards
Cards are the primary container. They must have a white background, 16px radius, and an ambient shadow. Data-rich cards should feature a subtle gradient header (Primary to Secondary at 5% opacity) to categorize information.

### Bottom Navigation
A fixed 4-tab bar with a backdrop blur (Glassmorphism). Active states are indicated by a 4px "pill" indicator above the icon and a color shift to Primary Green.

### Data Visualization
- **Progress Rings:** Large, thick strokes with rounded ends. Use gradients (e.g., Soft Blue to Fresh Green) to show transition from "AI Insight" to "Physical Action."
- **Charts:** Use "Soft Blue" for historical data and "Fresh Green" for projected/goal data. Line charts should be smoothed (Catmull-Rom) rather than jagged.

### Input Fields
Soft gray background (#F3F4F6) with no border in resting state. On focus, the background turns white with a 2px Primary Green border and a soft glow.