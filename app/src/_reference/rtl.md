# RTL notes

- Language switch sets `document.documentElement.lang` and `.dir`
  (`en` → `ltr`, `ur` → `rtl`) — see `src/i18n/index.tsx`.
- All app CSS in `src/index.css` uses CSS logical properties only
  (`margin-inline`, `padding-inline`, `inset-inline-start`, `border-inline-end`,
  `text-align: start`). No physical `left`/`right` margin or padding is used
  for layout, so flipping `dir` mirrors the layout.
- Astryx components: the built core stylesheet (`@astryxdesign/core/dist/astryx.css`)
  was grepped: 338 uses of logical properties (`margin-inline`, `padding-inline`,
  `inset-inline-start/end`, …), zero `margin-left` / `padding-left`, and the only
  `left:` matches are border-radius token names (`--_card-radius-top-left`),
  not positioning. Astryx layout primitives (Stack, Layout, SideNav) are
  flexbox + logical properties, so the components used here (Button, TextInput,
  Card, Heading, Text, Badge, VStack, HStack) mirror correctly under `dir="rtl"`.
  Known watch-outs for screen agents: any hand-written `text-align: left`,
  `float`, or absolute `left:` positioning will NOT mirror — use the logical
  equivalents. The Urdu font is Noto Nastaliq Urdu (taller line-height);
  inputs and buttons get extra block padding under `[dir="rtl"]`.
- This subagent has no live browser, so the RTL login screen was NOT visually
  verified in a browser. What was verified: the build passes, `dir` is set
  from language on boot and on every language change, and the CSS contains no
  physical left/right layout properties. A visual RTL pass in a real browser
  (login screen + Customers table + bottom tabs) is still owed to the screen
  agents / parent.
