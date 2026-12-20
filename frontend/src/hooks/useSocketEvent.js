import { useEffect, useRef } from 'react'
import { getSocket } from '../lib/socket'

// Subscribe to a Socket.IO event for the lifetime of a component
export default function useSocketEvent(event, handler) {
  const handlerRef = useRef(handler)

  useEffect(() => {
    handlerRef.current = handler
  }, [handler])

  useEffect(() => {
    const socket = getSocket()
    const listener = (payload) => handlerRef.current?.(payload)
    socket.on(event, listener)
    return () => {
      socket.off(event, listener)
    }
  }, [event])
}
