import { createContext, useContext, useState, useLayoutEffect } from 'react'

const ThemeContext = createContext(null)

function getSavedTheme() {
  try {
    const saved = localStorage.getItem('darkMode')
    if (saved !== null) return JSON.parse(saved) === true
  } catch {
    try {
      localStorage.removeItem('darkMode')
    } catch {
      return window.matchMedia('(prefers-color-scheme: dark)').matches
    }
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function ThemeProvider({ children }) {
  const [darkMode, setDarkMode] = useState(getSavedTheme)

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light'
    try {
      localStorage.setItem('darkMode', JSON.stringify(darkMode))
    } catch {
      // The selected theme still applies when browser storage is unavailable.
    }
  }, [darkMode])

  const toggleDarkMode = () => setDarkMode((prev) => !prev)

  return (
    <ThemeContext.Provider value={{ darkMode, toggleDarkMode }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)