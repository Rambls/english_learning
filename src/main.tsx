import './i18n' // must be imported before any component that uses translations
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { AppProvider } from './store'
import { CloudProvider } from './cloud/CloudProvider'
import ErrorBoundary from './components/ErrorBoundary'
import App from './App'
import './styles.css'

const root = document.getElementById('root')
if (!root) throw new Error('#root element not found')

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <HashRouter>
        <AppProvider>
          <CloudProvider>
            <App />
          </CloudProvider>
        </AppProvider>
      </HashRouter>
    </ErrorBoundary>
  </StrictMode>,
)
