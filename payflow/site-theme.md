# PayFlow Design System - Theme Reference

## Overview
PayFlow uses a dark, modern fintech aesthetic called **"Obsidian Fintech"** - a distinctive design system that avoids generic AI-generated looks. The theme emphasizes depth, contrast, and visual interest through dark backgrounds, vibrant accents, and sophisticated effects.

---

## Color Palette

### Background Layers
```css
--color-bg-primary: #0a0a0f      /* Deepest background - main page */
--color-bg-secondary: #12121a    /* Card backgrounds, elevated surfaces */
--color-bg-tertiary: #1a1a24     /* Input backgrounds, hover states */
--color-bg-elevated: #22222e      /* Highest elevation level */
```

### Primary Accent - Electric Coral
```css
--color-accent: #ff6b4a          /* Primary CTA, links, highlights */
--color-accent-hover: #ff8266    /* Hover state */
--color-accent-muted: rgba(255, 107, 74, 0.15)  /* Background tints */
```

### Secondary Accent - Cyan
```css
--color-cyan: #00d4ff            /* Secondary highlights, info states */
--color-cyan-muted: rgba(0, 212, 255, 0.15)
```

### Semantic Colors
```css
--color-success: #00e676         /* Success states, paid status */
--color-success-muted: rgba(0, 230, 118, 0.15)

--color-warning: #ffab00         /* Pending, warnings */
--color-warning-muted: rgba(255, 171, 0, 0.15)

--color-error: #ff5252           /* Errors, cancelled status */
--color-error-muted: rgba(255, 82, 82, 0.15)
```

### Text Colors
```css
--color-text-primary: #ffffff    /* Main text, headings */
--color-text-secondary: #a0a0b0  /* Secondary text, descriptions */
--color-text-muted: #6b6b7b      /* Placeholders, hints, disabled */
```

### Borders
```css
--color-border: rgba(255, 255, 255, 0.08)      /* Default borders */
--color-border-hover: rgba(255, 255, 255, 0.15) /* Hover borders */
```

---

## Typography

### Font Families
- **Primary**: `'Outfit'` - Modern geometric sans-serif
  - Weights: 300, 400, 500, 600, 700, 800
  - Used for: All UI text, headings, body copy
  
- **Monospace**: `'JetBrains Mono'` - Technical font
  - Weights: 400, 500, 600
  - Used for: Addresses, transaction hashes, code

### Font Sizes
```css
/* Display sizes - for hero sections */
display-xl: 4.5rem (72px)   /* Main hero headlines */
display-lg: 3.5rem (56px)   /* Section headers */
display-md: 2.5rem (40px)   /* Page titles */
display-sm: 2rem (32px)     /* Subsection headers */

/* Standard sizes */
text-lg: 1.125rem (18px)    /* Large body text */
text-base: 1rem (16px)      /* Default body text */
text-sm: 0.875rem (14px)    /* Small text, captions */
text-xs: 0.75rem (12px)      /* Labels, badges */
```

### Typography Styles
- **Headings**: Bold (600-700), tight letter-spacing (-0.02em to -0.03em)
- **Body**: Regular (400), normal line-height (1.6)
- **Labels**: Uppercase, tracking-wide (0.05em), small size
- **Monospace**: Used for addresses, IDs, hashes

---

## Spacing & Layout

### Border Radius
```css
--radius-sm: 6px      /* Small elements */
--radius-md: 10px     /* Default (inputs, buttons) */
--radius-lg: 16px     /* Cards */
--radius-xl: 24px     /* Large cards, hero elements */
--radius-2xl: 32px    /* Extra large elements */
```

### Shadows
```css
--shadow-sm: 0 2px 8px rgba(0, 0, 0, 0.3)
--shadow-md: 0 4px 20px rgba(0, 0, 0, 0.4)
--shadow-lg: 0 8px 40px rgba(0, 0, 0, 0.5)

/* Glow effects */
--shadow-glow: 0 0 40px rgba(255, 107, 74, 0.2)      /* Accent glow */
--shadow-cyan-glow: 0 0 40px rgba(0, 212, 255, 0.2) /* Cyan glow */
--shadow-glow-lg: 0 0 60px rgba(255, 107, 74, 0.3)  /* Large accent glow */
```

### Spacing Scale
- Uses Tailwind spacing: `4px` base unit
- Common sizes: `p-4` (16px), `p-6` (24px), `p-8` (32px)
- Gap sizes: `gap-2` (8px), `gap-4` (16px), `gap-6` (24px)

---

## Component Styles

### Buttons

#### Primary Button
- **Background**: Gradient from `#ff6b4a` to `#ff8a65`
- **Text**: White
- **Hover**: Background shifts to `#ff8266`
- **Shadow**: `shadow-glow` on hover
- **Size variants**: `sm` (px-4 py-2), `md` (px-6 py-3), `lg` (px-8 py-4)
- **Border radius**: `rounded-xl` (12px)

#### Secondary Button
- **Background**: `bg-bg-tertiary`
- **Border**: `border-border`
- **Text**: `text-text-primary`
- **Hover**: `bg-bg-elevated`, `border-border-hover`

#### Ghost Button
- **Background**: Transparent
- **Text**: `text-text-secondary`
- **Hover**: `bg-bg-tertiary`, `text-text-primary`

#### Success Button
- **Background**: `bg-success` (#00e676)
- **Text**: `text-bg-primary` (dark text on green)
- **Hover**: `opacity-90`
- **Usage**: Positive actions like "Mark as Paid"

#### Danger Button
- **Background**: `bg-error-muted`
- **Text**: `text-error`
- **Hover**: `bg-error`, `text-white`
- **Usage**: Destructive actions like delete

### Cards

#### Variants
- **Default**: `bg-bg-secondary`, `border-border`
- **Elevated**: `bg-bg-tertiary`, `shadow-md`
- **Glass**: Glassmorphism effect with backdrop blur
- **Accent**: `bg-accent-muted`, `border-accent/20`

#### Padding Options
- `none`: No padding
- `sm`: `p-4` (16px)
- `md`: `p-6` (24px) - Default
- `lg`: `p-8` (32px)

#### Hover Effect
- Cards can have `hover` prop: `hover:border-border-hover`, `hover:-translate-y-1`, `hover:shadow-lg`

### Inputs

#### Base Style
- **Background**: `bg-bg-tertiary`
- **Border**: `border-border`
- **Text**: `text-text-primary`
- **Placeholder**: `text-text-muted`
- **Padding**: `px-4 py-3.5` (14px vertical, 16px horizontal)
- **Border radius**: `rounded-xl` (12px)

#### States
- **Hover**: `border-border-hover`
- **Focus**: `border-accent`, `ring-2 ring-accent/20`
- **Error**: `border-error`, `ring-error/20`
- **Disabled**: `opacity-50`, `cursor-not-allowed`

#### Label Style
- **Font**: `text-xs` (12px)
- **Weight**: `font-medium` (500)
- **Color**: `text-text-secondary`
- **Transform**: `uppercase`
- **Tracking**: `tracking-wide` (0.05em)
- **Margin**: `mb-2` (8px)

### Status Badges

#### Base Style
- **Padding**: `px-3 py-1`
- **Font**: `text-xs`, `uppercase`, `tracking-wide`
- **Border radius**: `rounded-full`

#### Status Colors
- **Pending**: `bg-warning-muted`, `text-warning`
- **Success/Paid**: `bg-success-muted`, `text-success`
- **Error/Cancelled**: `bg-error-muted`, `text-error`
- **Expired**: `bg-bg-elevated`, `text-text-muted`
- **Withdrawn**: `bg-cyan-muted`, `text-cyan`

#### Indicator Dot
- Small pulsing dot (`w-1.5 h-1.5 rounded-full`) with matching color

---

## Visual Effects

### Glassmorphism
```css
.glass {
  background: rgba(18, 18, 26, 0.8);
  backdrop-filter: blur(20px);
  border: 1px solid var(--color-border);
}
```

### Background Patterns

#### Grid Pattern
```css
.bg-grid {
  background-image: 
    linear-gradient(rgba(255, 255, 255, 0.02) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.02) 1px, transparent 1px);
  background-size: 60px 60px;
}
```

#### Dots Pattern
```css
.bg-dots {
  background-image: radial-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px);
  background-size: 24px 24px;
}
```

### Gradient Text
```css
.gradient-text {
  background: linear-gradient(135deg, var(--color-accent) 0%, var(--color-cyan) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
```

### Background Orbs
- Large blurred circles for atmospheric backgrounds
- **Accent orb**: `background: var(--color-accent)`, `filter: blur(80px)`, `opacity: 0.4`
- **Cyan orb**: `background: var(--color-cyan)`, same blur/opacity
- Used in hero sections, payment pages

---

## Animations

### Fade In
```css
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}
```
- Duration: `0.4s`
- Easing: `ease-out`
- Usage: Page elements, cards

### Fade In Up
```css
@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(30px); }
  to { opacity: 1; transform: translateY(0); }
}
```
- Duration: `0.6s`
- Usage: Hero sections, major elements

### Pulse Glow
```css
@keyframes pulse-glow {
  0%, 100% { box-shadow: 0 0 20px rgba(255, 107, 74, 0.3); }
  50% { box-shadow: 0 0 40px rgba(255, 107, 74, 0.5); }
}
```
- Duration: `2s`
- Usage: CTA buttons, important elements

### Float
```css
@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}
```
- Duration: `4s`
- Usage: Decorative elements

### Shimmer (Loading)
```css
@keyframes shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}
```
- Usage: Skeleton loaders, loading states

### Stagger Delays
- `.delay-100` through `.delay-500` (100ms increments)
- Used for sequential animations in lists/grids

---

## Component Patterns

### Icon Containers
- **Size**: `w-10 h-10` or `w-12 h-12` (40px or 48px)
- **Background**: Color-muted variant (e.g., `bg-accent-muted`)
- **Border radius**: `rounded-xl` (12px)
- **Icon color**: Matching semantic color
- **Hover**: `group-hover:scale-110` for interactive cards

### Section Headers
```tsx
<div className="flex items-center gap-3 mb-6">
  <div className="w-10 h-10 rounded-xl bg-accent-muted flex items-center justify-center">
    <Icon className="w-5 h-5 text-accent" />
  </div>
  <div>
    <h2 className="text-lg font-semibold text-text-primary">Title</h2>
    <p className="text-sm text-text-muted">Subtitle</p>
  </div>
</div>
```

### Stat Cards
- Icon container on left (colored background)
- Stat value: `text-2xl font-bold text-text-primary`
- Label: `text-xs uppercase tracking-wide text-text-muted`
- Hover: Icon scales up, card elevates slightly

### Empty States
- Large icon container: `w-16 h-16` or `w-20 h-20`
- Background: `bg-bg-tertiary`
- Icon: `text-text-muted`
- Message: `text-text-secondary`
- CTA: Primary button

---

## Design Principles

### 1. Depth Through Layers
- Use multiple background layers (primary → secondary → tertiary → elevated)
- Cards should feel elevated, not flat

### 2. Color Hierarchy
- **Accent (Coral)**: Primary actions, CTAs, important highlights
- **Cyan**: Secondary actions, info states, technical elements
- **Semantic colors**: Status indicators, feedback

### 3. Contrast for Readability
- Text on dark backgrounds: Always use `text-text-primary` or `text-text-secondary`
- Never use muted colors for important text
- Borders provide subtle separation without harsh lines

### 4. Motion & Feedback
- All interactive elements should have hover states
- Transitions: `transition-all duration-200` or `duration-300`
- Loading states: Use shimmer animation
- Success/error: Use color-coded feedback with icons

### 5. Consistency
- Always use the same spacing scale
- Consistent border radius per element type
- Uniform icon sizes within contexts
- Standardized padding for similar components

### 6. Accessibility
- Focus states: `ring-2 ring-accent/20` with `ring-offset-2`
- Color contrast: Ensure WCAG AA compliance
- Interactive elements: Minimum 44x44px touch targets

---

## Usage Examples

### Creating a New Page Section
```tsx
<section className="relative py-24 bg-bg-secondary">
  {/* Background effects */}
  <div className="orb orb-accent w-[400px] h-[400px] -top-40 right-0 opacity-20" />
  
  <div className="container mx-auto px-6">
    <div className="max-w-3xl mx-auto text-center mb-16">
      <h2 className="text-display-md font-bold text-text-primary mb-4">
        Section Title
      </h2>
      <p className="text-lg text-text-secondary">
        Section description
      </p>
    </div>
    
    {/* Content */}
  </div>
</section>
```

### Creating a Feature Card
```tsx
<Card hover className="group">
  <div className="w-14 h-14 rounded-xl bg-accent-muted flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
    <Icon className="w-7 h-7 text-accent" />
  </div>
  <h3 className="text-xl font-semibold text-text-primary mb-3">Title</h3>
  <p className="text-text-secondary leading-relaxed">Description</p>
</Card>
```

### Creating a Form Input
```tsx
<Input
  label="Field Label"
  placeholder="Placeholder text"
  value={value}
  onChange={(e) => setValue(e.target.value)}
  leftIcon={<Icon className="w-5 h-5" />}
  hint="Helpful hint text"
/>
```

---

## Tailwind Config Reference

### Custom Colors (use in className)
- `bg-bg-primary`, `bg-bg-secondary`, `bg-bg-tertiary`, `bg-bg-elevated`
- `text-text-primary`, `text-text-secondary`, `text-text-muted`
- `border-border`, `border-border-hover`
- `bg-accent`, `text-accent`, `bg-accent-muted`
- `bg-cyan`, `text-cyan`, `bg-cyan-muted`
- `bg-success`, `text-success`, `bg-success-muted`
- `bg-warning`, `text-warning`, `bg-warning-muted`
- `bg-error`, `text-error`, `bg-error-muted`

### Custom Utilities
- `gradient-text` - Gradient text effect
- `glass` - Glassmorphism effect
- `bg-grid` - Grid pattern background
- `bg-dots` - Dots pattern background
- `glow-accent` - Accent glow shadow
- `glow-cyan` - Cyan glow shadow

---

## Notes

- **Dark theme only**: This design system is built for dark backgrounds
- **No light mode**: Currently no light theme variant
- **Cardano-focused**: Design emphasizes crypto/fintech aesthetic
- **Mobile-first**: All components are responsive
- **Performance**: Animations use GPU-accelerated properties (transform, opacity)

---

## Version
**v1.0** - Initial theme implementation
**Date**: 2025-01-XX
**Designer**: PayFlow Team

