import { useState } from 'react'

const KEY = 'lunchapp_currentUser'

export function useIdentity() {
  const [currentUser, setCurrentUserState] = useState<string>(
    () => localStorage.getItem(KEY) ?? ''
  )

  function setCurrentUser(name: string) {
    if (name) {
      localStorage.setItem(KEY, name)
    } else {
      localStorage.removeItem(KEY)
    }
    setCurrentUserState(name)
  }

  return { currentUser, setCurrentUser }
}
