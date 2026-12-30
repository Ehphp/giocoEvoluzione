import { useEffect, useState } from 'react'

/** Whether the phone says it has a network. */
export function useIsOnline(): boolean {
    const [isOnline, setIsOnline] = useState(window.navigator.onLine)

    useEffect(() => {
        const update = () => setIsOnline(window.navigator.onLine)

        window.addEventListener('online', update)
        window.addEventListener('offline', update)

        return () => {
            window.removeEventListener('online', update)
            window.removeEventListener('offline', update)
        }
    }, [])

    return isOnline
}
