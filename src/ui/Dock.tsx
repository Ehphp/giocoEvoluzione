import { Badge } from './components'
import { playCue } from './feedback/feedback'
import { CollectionIcon, CreatureIcon, ForestIcon, LockIcon, ShopIcon } from './icons'

/**
 * Primary destination bar.
 *
 * A slot renders locked until its capability is enabled, so nothing moves when the shop ships.
 *
 * Icons only. The labels repeated what unmistakable glyphs already said and cost the dock a
 * whole line of height; they live on as the accessible name of each button, which is where a
 * screen reader looks for them anyway.
 */

export type DockTab = 'shop' | 'collection' | 'play' | 'profile'

export type DockCapabilities = {
    shop?: boolean
    collection?: boolean
    profile?: boolean
}

type DockItem = {
    id: DockTab
    label: string
    icon: React.JSX.Element
}

const DOCK_ITEMS: DockItem[] = [
    { id: 'shop', label: 'Negozio', icon: <ShopIcon /> },
    { id: 'collection', label: 'Collezione', icon: <CollectionIcon /> },
    { id: 'play', label: 'Bosco', icon: <ForestIcon /> },
    { id: 'profile', label: 'Creatura', icon: <CreatureIcon /> },
]

type DockProps = {
    /** The slot to light up, or `null` on a screen that is inside something rather than one of them. */
    active: DockTab | null
    capabilities: DockCapabilities
    onNavigate: (tab: DockTab) => void
    badges?: Partial<Record<DockTab, number>>
    /** Locks every destination except the active one. */
    locked?: boolean
}

export function Dock({ active, capabilities, onNavigate, badges, locked = false }: DockProps) {
    const activeIndex = active === null ? -1 : DOCK_ITEMS.findIndex((item) => item.id === active)

    return (
        <nav className="ev-dock" aria-label="Navigazione principale">
            <div
                className="ev-dock__bar"
                /* The pill is placed in CSS from these two: which slot it sits on, out of how many. */
                style={{
                    ['--ev-dock-slots' as string]: DOCK_ITEMS.length,
                    ['--ev-dock-active' as string]: Math.max(0, activeIndex),
                }}
            >
                {/* No pill where nothing is current: there is no slot for it to sit on. */}
                {activeIndex >= 0 ? <span className="ev-dock__pill" aria-hidden="true" /> : null}
                {DOCK_ITEMS.map((item) => {
                    const isActive = item.id === active
                    const isAvailable = item.id === 'play' ? true : Boolean(capabilities[item.id])
                    const isDisabled = isActive || !isAvailable || locked
                    const badge = badges?.[item.id]

                    return (
                        <button
                            key={item.id}
                            type="button"
                            className={`ev-dock__item ${isActive ? 'is-active' : ''}`}
                            aria-current={isActive ? 'page' : undefined}
                            aria-label={isAvailable ? item.label : `${item.label} — disponibile presto`}
                            disabled={isDisabled}
                            onClick={() => {
                                playCue('tap')
                                onNavigate(item.id)
                            }}
                        >
                            <span className="ev-dock__icon" aria-hidden="true">{item.icon}</span>
                            {badge ? <Badge className="ev-dock__badge">{badge}</Badge> : null}
                            {!isAvailable ? <span className="ev-dock__lock" aria-hidden="true"><LockIcon /></span> : null}
                        </button>
                    )
                })}
            </div>
        </nav>
    )
}
