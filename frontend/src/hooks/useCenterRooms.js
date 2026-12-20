import { useEffect, useRef } from 'react'
import { getSocket } from '../lib/socket'

// Join the live-update rooms of one or more centers, and call
// onUpdate (debounced) whenever one of their queues changes.
export default function useCenterRooms(centerIds, onUpdate) {
  const onUpdateRef = useRef(onUpdate)
  const key = [...new Set((centerIds || []).filter(Boolean).map(String))].sort().join(',')

  useEffect(() => {
    onUpdateRef.current = onUpdate
  }, [onUpdate])

  useEffect(() => {
    if (!key) return undefined
    const ids = key.split(',')
    const socket = getSocket()
    let timer = null

    const join = () => ids.forEach((id) => socket.emit('center:join', id))
    const handle = (payload) => {
      if (!ids.includes(String(payload?.centerId))) return
      clearTimeout(timer)
      timer = setTimeout(() => onUpdateRef.current?.(payload), 150)
    }

    if (socket.connected) join()
    socket.on('connect', join)
    socket.on('queue:updated', handle)

    return () => {
      clearTimeout(timer)
      socket.off('connect', join)
      socket.off('queue:updated', handle)
      ids.forEach((id) => socket.emit('center:leave', id))
    }
  }, [key])
}
