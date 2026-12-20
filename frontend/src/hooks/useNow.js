import { useEffect, useState } from 'react'

// Current time, updated every `interval` ms (for clocks and "called 3 min ago")
export default function useNow(interval = 30000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), interval)
    return () => clearInterval(id)
  }, [interval])
  return now
}
