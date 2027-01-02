# UI guidelines

These are the starting visual guidelines for the prototype. Keep the theme centralized in named tokens so color and font choices can be changed without rewriting individual screens. The palette aims to feel calm and legible for everyday planning, with a warm canvas and a clear, focused accent.

## Theme tokens

Use semantic tokens in components (such as `surface`, `text-muted`, or `action`), not raw color values. The values below are the initial light theme proposal.

| Token | Value | Use |
| --- | --- | --- |
| `canvas` | `#F4EFE6` | App background |
| `surface` | `#EAE2D3` | Elevated surface: cards, and modals |
| `surface-low` | `#EFE8DC` | Low surface. Menus, columns, and secondary panels |
| `surface-sunken` | `#FAF7F2` | Inputs and wells, making them look crisp, clean, and ready for typing. |
| `text` | `#262320` | Primary text |
| `text-muted` | `#6E685F` | Supporting text and metadata |
| `border` | `#DDD3C2` | Dividers, outlines, and control borders |
| `action` | `#b45d28` | Primary buttons, links, selected navigation |
| `action-hover` | `#984918` | Hover and pressed action states |
| `action-soft` | `#e9dbd3` | Selected or highlighted backgrounds |
| `focus` | `#176b60` | Keyboard focus ring and high-attention accents |
| `danger` | `#A13D3D` | Destructive actions and errors |
| `success` | `#28704C` | Positive confirmation |
| `warning` | `#865600` | Caution and approaching deadlines |

Status colors should communicate state consistently and must not replace status labels. Use text or icons as well as color. Item types and categories should not each acquire fixed colors by default; use neutral labels unless a later usability need justifies a type-specific scheme. Keep `action` for interaction, not as a universal highlight.

## Typography

- `font-ui`: `Inter, ui-sans-serif, system-ui, sans-serif` for controls, body text, and dense item lists.
- `font-display`: `Cetro, ui-sans-serif, system-ui, sans-serif` for headings too; use weight and size for hierarchy rather than adding a decorative face.
- `font-mono`: `ui-monospace, SFMono-Regular, monospace` only for technical identifiers or code.
- Base body size: `1rem` with line height around `1.5`. Metadata can be smaller, but keep it comfortably readable and avoid using size alone to deemphasize important content.
- Keep a small type scale: `0.75rem`, `0.875rem`, `1rem`, `1.25rem`, `1.5rem`, and `2rem`. Use a limited set of weights (regular, medium, semibold).

The font family is a replaceable token. Start with the system stack to avoid a network font dependency; if a bundled font is chosen later, update the token in one place.

## Interface feel

- Prefer generous spacing, clear grouping, and restrained borders over heavy shadows or dense decoration.
- Use the accent for primary actions and current context; keep most surfaces neutral so work content stays prominent.
- Make keyboard focus visible with a distinct outline. Do not remove browser focus indicators without providing an equivalent.
- Preserve readable contrast for text, controls, and status indicators. Never rely on color alone to explain an item's type or workflow status.
- Keep type and workflow status visually and behaviorally distinct, in line with the product model.

## Implementation note

Define these tokens once through the Tailwind theme/CSS variables. Components should refer to semantic token names rather than embed hex values, so a future palette or dark theme can be introduced centrally. Dark theme values are intentionally not specified yet.
