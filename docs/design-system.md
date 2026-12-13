# Design system

Live reference in the app: `#/design` (administrator only, linked from Settings).

## Where things live

| What                                                             | File                        |
| ---------------------------------------------------------------- | --------------------------- |
| Tokens (colour, shape, type, motion)                             | `src/design/tokens.css`     |
| Fonts (Geist, OFL; Latin and Cyrillic)                           | `src/design/fonts.css`      |
| Own building blocks (`.card`, `.btn`, `.group`, `.hero-surface`) | `src/design/components.css` |
| Landing page (signed-out visitors)                               | `src/design/landing.css`    |
| Signed-in frame, home, sessions, glass                           | `src/design/app.css`        |
| Mantine theme                                                    | `src/theme.ts`              |
| Tailwind theme (shadcn components)                               | `src/tailwind.css`          |

## Rules

- **Light theme only.** Warm neutral canvas, white surfaces, near-black ink.
- **One look for everyone:** violet on a near-white page; glass on the sidebar, tab bar and flashcard, solid white under lists and text.
- **One accent:** `--ds-brand`. Green and red mean right and wrong. The four practice modes
  keep their own icon colours.
- **Surfaces** are separated by a hairline, not a drop shadow. Cards: `--ds-radius-card`.
- **Actions are pills.** One filled action per screen; the rest light or default.
- **`.hero-surface`** (brand gradient, white pill) marks the single most important block of a screen.
- **Headings** are medium or semibold with tight tracking; body text 17px, never below 14px.
- **Accessibility:** text at least 4.5:1, targets at least 44px, visible focus, respect reduced motion.
- **New UI:** use a Mantine component or an existing class before writing CSS; take values from tokens.

The visual direction was inspired by contemporary product sites (Featurebase among them). No code,
text, logos or images of other companies are used.
