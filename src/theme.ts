import {
  Button,
  Chip,
  createTheme,
  PasswordInput,
  SegmentedControl,
  Select,
  Switch,
  TextInput,
  type MantineColorsTuple,
} from '@mantine/core'

/** Shade 8 is the brand violet (--ds-brand in design/tokens.css). */
const brand: MantineColorsTuple = [
  '#efe9fd',
  '#e2d7fb',
  '#c6b0f5',
  '#a888ee',
  '#9066e5',
  '#8050de',
  '#7844da',
  '#7141d6',
  '#6d3fd1',
  '#4f2aa8',
]

const inputs = { defaultProps: { size: 'md' as const } }

/** One place for how Mantine components look, so screens do not restyle them. */
export const theme = createTheme({
  primaryColor: 'brand',
  primaryShade: 8,
  colors: { brand },
  defaultRadius: 12,
  fontFamily: 'var(--ds-font)',
  headings: { fontFamily: 'var(--ds-font)', fontWeight: '500' },
  cursorType: 'pointer',
  components: {
    // 44px: the smallest comfortable touch target
    Button: Button.extend({
      defaultProps: { size: 'md', radius: 999 },
      styles: { root: { minHeight: 44, fontWeight: 500 } },
    }),
    TextInput: TextInput.extend(inputs),
    PasswordInput: PasswordInput.extend(inputs),
    Select: Select.extend(inputs),
    SegmentedControl: SegmentedControl.extend({
      defaultProps: { size: 'md', fullWidth: true },
      styles: { label: { minHeight: 36 } },
    }),
    Switch: Switch.extend({ defaultProps: { size: 'md' } }),
    Chip: Chip.extend({ defaultProps: { size: 'md', variant: 'light' } }),
  },
})
