import { ThemeProvider } from "next-themes"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { HashRouter } from "react-router"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AppDataProvider } from "@/data/store"
import App from "./App.tsx"
import "./index.css"

// HashRouter so routes keep working when Electron loads the built files from disk.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <TooltipProvider>
        <AppDataProvider>
          <HashRouter>
            <App />
          </HashRouter>
          <Toaster position="bottom-right" />
        </AppDataProvider>
      </TooltipProvider>
    </ThemeProvider>
  </StrictMode>
)
