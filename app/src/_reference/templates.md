# Astryx template reference notes

Checked 2026-12-01 with `@astryxdesign/cli@0.7.17` (`template --list --type page`
lists 58 page templates). All seven templates named in the rebuild spec EXIST.
There is no template literally called "Order Detail" (already known); the closest
detail template is `detail-page`.

## Verified (id — what it is — components it leans on)

- `shell-side-nav` — App frame, single collapsible/resizable left rail with
  grouped nav + search, wrapping main content. Vertical nav only, no top bar.
  Components: AppShell, SideNav, SideNavHeading, SideNavSection, SideNavItem,
  Layout, LayoutContent, LayoutFooter, Card, Divider, Stack, MoreMenu, NavIcon,
  StatusDot. → Model for the desktop app shell (our shell currently uses plain
  HTML nav + CSS; screen agents may swap in AppShell/SideNav).
- `dashboard-comparison` — Comparison-heavy analytics behind a persistent
  filter bar: metric tiles with inline sparkline + period-over-period deltas,
  segmented breakdowns below. Components: Layout, LayoutHeader, LayoutContent,
  Grid, MetricCard, Card, AreaChart/BarChart/LineChart, Table, Selector, Badge,
  ProgressBar. → Model for web Dashboard (stat tiles + next-due list).
- `table-filter` — Flat row collection with progressive filtering: token bar
  escalating to query syntax, saved views, column/grouping options, resizable
  detail pane. Components: Table, PowerSearch, Token, Selector, MultiSelector,
  ComplexSelector, TabList, EmptyState, BottomSheet, Dialog. → Model for web
  Customers list (search + filter + detail pane).
- `login-split` — Credential form on one half of a two-pane split, full-bleed
  media on the other. Same fields as the card variant. Components: Center,
  Grid, Section, Card, TextInput, Button, Divider, EmptyState. → Model for web
  Login (split layout on desktop; card on phone).
- `checkout-wizard` — Multi-step wizard (cart → order → payment) with running
  summary that recalculates as answers change; validates every forward path.
  Components: Stepper, Step, FormLayout, Card, RadioList, NumberInput,
  TextInput, Banner, Collapsible. → Model for the Collect flow if it ever
  becomes multi-step (select customer → amount → receipt).
- `payment-form` — Long sectioned form beside a sticky recalculating summary,
  ending on a terminal confirm of the total. Sections: contact, address,
  delivery choice, card details. Components: Layout, Section, Grid, TextInput,
  NumberInput, Selector, RadioList, CheckboxInput, Banner. → Model for the
  Collect installment form (form + plan summary side by side).
- `detail-page` — Single-record detail in two columns: summary header with
  status + actions, repeating line-item list, totals block, chronological
  activity timeline in the rail. Components: PageHeader, Layout, Card, List,
  MetadataList, ProgressBar, TabList, Badge, Avatar. → Model for Customer
  detail (header + 12-installment grid + totals + guarantor metadata).

## Also useful (seen in the full list, not inspected in detail)

- `login` (basic centered login), `login-card`, `login-sso`
- `dashboard`, `dashboard-scorecard`, `dashboard-alert-rail`
- `table`, `table-page`, `table-collapsible`, `table-grouped`
- `settings`, `settings-sidebar`, `settings-dialog`
- `form-wizard`, `form-wizard-dialog`, `form-two-column`, `contact-form`
- `product-detail`, `work-item-detail`, `course-detail`
- `shell-nav`, `shell-top-nav`, `messaging-shell`

## How templates are used here

Templates are content-only patterns, not drop-in code: we do NOT copy whole
template source. Screens in `src/screens/` follow the skeletons above using
`@astryxdesign/core` components (Button, TextInput, Card, Heading, Text,
Badge, VStack, HStack) under the neutral theme with the green accent override
(see `src/theme.ts`).
