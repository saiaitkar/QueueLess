// Sound, speech and browser notifications for "your token was called".
// Browsers only allow sound after the user has interacted with the page.

let audioContext = null

export function playChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    audioContext = audioContext || new Ctx()
    if (audioContext.state === 'suspended') audioContext.resume()

    const notes = [880, 1174.7]
    notes.forEach((freq, i) => {
      const osc = audioContext.createOscillator()
      const gain = audioContext.createGain()
      const start = audioContext.currentTime + i * 0.22
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5)
      osc.connect(gain).connect(audioContext.destination)
      osc.start(start)
      osc.stop(start + 0.55)
    })
  } catch {
    // Sound is a nice-to-have
  }
}

export function speak(text) {
  try {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-IN'
    utterance.rate = 0.95
    window.speechSynthesis.speak(utterance)
  } catch {
    // Speech is a nice-to-have
  }
}

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window
}

export async function requestNotificationPermission() {
  if (!notificationsSupported()) return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

export function showBrowserNotification(title, body) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return
  try {
    new Notification(title, { body, tag: 'queueless-call', icon: '/favicon.svg' })
  } catch {
    // Some mobile browsers only allow notifications from a service worker
  }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200])
}
