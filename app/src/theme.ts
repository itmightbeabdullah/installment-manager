/**
 * Astryx theme: neutral theme with the brand accent override (#0B7A4B).
 * Light/dark are [light, dark] token tuples; <Theme mode="light"|"dark">
 * (see App.tsx) picks the side. The Theme provider also needs the built
 * theme CSS — imported in src/index.css.
 */
import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

export const brandTheme = defineTheme({
  name: 'installment-manager',
  extends: neutralTheme,
  tokens: {
    '--color-accent': ['#0B7A4B', '#34C77B'],
  },
});
