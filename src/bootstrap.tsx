import React from 'react'
import ReactDOM from 'react-dom/client'
import { getMFEBus } from '@avdgabriel/mfe-bus'
import App from './App'
import { TaskManager } from './TaskManager'
import { connectToHost, isFramed } from './frame/hostBridge'
import '@avdgabriel/styleguide/tokens.css' // the host provides these when mounted
import './index.css'

const rootEl = document.getElementById('root')
const frameMode = new URLSearchParams(location.search).get('frame') === '1'

if (rootEl && frameMode && isFramed()) {
  // Shown by the website in a sandboxed frame (security-wiki-gate T07). Its /api/tasks calls are
  // made by the website with the signed-in session; this frame never sees a token.
  document.body.classList.add('mfe-frame')
  const root = ReactDOM.createRoot(rootEl)
  connectToHost({
    bus: getMFEBus(),
    onProps: (props) =>
      root.render(
        <div style={{ height: 760 }}>
          <TaskManager {...props} />
        </div>,
      ),
  })
} else if (rootEl) {
  const root = ReactDOM.createRoot(rootEl)
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}
