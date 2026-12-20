import { useCallback, useEffect, useState } from 'react'
import api, { errorMessage } from '../api/client'
import useCenterRooms from './useCenterRooms'

// Live snapshot of a center's queue (services, counters, now serving)
export default function useCenterQueue(centerId) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!centerId) return
    try {
      const { data: snapshot } = await api.get(`/queue/center/${centerId}`)
      setData(snapshot)
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [centerId])

  useEffect(() => {
    setLoading(true)
    refresh()
  }, [refresh])

  useCenterRooms(centerId ? [centerId] : [], refresh)

  return { data, error, loading, refresh }
}
