'use client'
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  createElement,
} from 'react'
type Theme = 'dark' | 'light'
interface ThemeContextValue {
  theme: Theme
  toggleTheme: () => void
}
const ThemeContext = createContext<ThemeContextValue | null>(null)
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('dark')

  useLayoutEffect(() => {
    const saved = document.documentElement.dataset.theme
    if (saved === 'light' || saved === 'dark') {
      setTheme(saved)
    }
  }, [])

  const toggleTheme = () => {
    const root = document.documentElement
    const nextTheme: Theme = root.dataset.theme === 'light' ? 'dark' : 'light'
    root.dataset.theme = nextTheme
    setTheme(nextTheme)
    try {
      localStorage.setItem('klyro-theme', nextTheme)
    } catch {
      // The preference still applies to this tab when browser storage is unavailable.
    }
  }

  return createElement(
    ThemeContext.Provider,
    { value: { theme, toggleTheme } },
    children
  )
}
export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider')
  return ctx
}
