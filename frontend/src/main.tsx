import {
  CheckCircleIcon,
  InfoIcon,
  SpinnerIcon,
  WarningIcon,
  XCircleIcon,
} from '@phosphor-icons/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { Toaster } from 'sonner'
import App from './App.tsx'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* daisyUI's light and dark themes, set as data-theme on <html>. */}
    <ThemeProvider
      attribute="data-theme"
      themes={['light', 'dark']}
      defaultTheme="dark"
      enableSystem
    >
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
        {/* sonner for the toast() calls, drawn as daisyUI alerts. */}
        <Toaster
          icons={{
            success: <CheckCircleIcon className="size-5" />,
            info: <InfoIcon className="size-5" />,
            warning: <WarningIcon className="size-5" />,
            error: <XCircleIcon className="size-5" />,
            loading: <SpinnerIcon className="size-5 animate-spin" />,
          }}
          toastOptions={{
            unstyled: true,
            classNames: {
              toast: 'alert w-full shadow-lg',
              success: 'alert-success',
              error: 'alert-error',
              warning: 'alert-warning',
              info: 'alert-info',
            },
          }}
        />
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
)
