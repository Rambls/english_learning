import './layers.css' // must stay first
import '@mantine/core/styles/baseline.layer.css'
import '@mantine/core/styles/default-css-variables.layer.css'
import '@mantine/core/styles/global.layer.css'
import '@mantine/core/styles/UnstyledButton.layer.css'
import '@mantine/core/styles/Paper.layer.css'
import '@mantine/core/styles/Popover.layer.css'
import '@mantine/core/styles/CloseButton.layer.css'
import '@mantine/core/styles/Loader.layer.css'
import '@mantine/core/styles/VisuallyHidden.layer.css'
import '@mantine/core/styles/FloatingIndicator.layer.css'
import '@mantine/core/styles/ScrollArea.layer.css'
import '@mantine/core/styles/Combobox.layer.css'
import '@mantine/core/styles/Input.layer.css'
import '@mantine/core/styles/InlineInput.layer.css'
import '@mantine/core/styles/ActionIcon.layer.css'
import '@mantine/core/styles/Button.layer.css'
import '@mantine/core/styles/PasswordInput.layer.css'
import '@mantine/core/styles/SegmentedControl.layer.css'
import '@mantine/core/styles/Switch.layer.css'
import '@mantine/core/styles/Chip.layer.css'
import '@mantine/core/styles/Badge.layer.css'
import '@mantine/core/styles/Alert.layer.css'
import '@mantine/core/styles/Divider.layer.css'
import './tailwind.css'
import './i18n' // must be imported before any component that uses translations
import { StrictMode } from 'react'
import { MantineProvider } from '@mantine/core'
import { theme } from './theme'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { AppProvider } from './store'
import { CloudProvider } from './cloud/CloudProvider'
import AuthGate from './components/AuthGate'
import ErrorBoundary from './components/ErrorBoundary'
import App from './App'
import { startTelegram } from './lib/telegram'
import './design/fonts.css'
import './styles.css'
import './design/tokens.css'
import './design/components.css'
import './design/landing.css'
import './design/app.css'

const root = document.getElementById('root')
if (!root) throw new Error('#root element not found')

const app = createRoot(root)

// inside Telegram the launch data has to be read before the router takes over the address
void startTelegram().then(() => {
  app.render(
    <StrictMode>
      <MantineProvider theme={theme} forceColorScheme="light">
        <ErrorBoundary>
          {/* words are loaded from the database before anything else is mounted */}
          <AuthGate>
            <HashRouter>
              <AppProvider>
                <CloudProvider>
                  <App />
                </CloudProvider>
              </AppProvider>
            </HashRouter>
          </AuthGate>
        </ErrorBoundary>
      </MantineProvider>
    </StrictMode>,
  )
})
