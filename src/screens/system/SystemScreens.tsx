import type { ReactNode } from 'react'

import { ASSETS, srcSetFor } from '../../ui/assets'
import { AppShell, Notice, Panel } from '../../ui/components'

import './SystemScreens.css'

const SCENERY = ASSETS.scenery.forest

function CenteredCard({ children, ...rest }: { children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div className="system-screen">
            <img
                className="system-screen__logo"
                src={ASSETS.branding.logo}
                srcSet={srcSetFor(ASSETS.branding.logo)}
                sizes="min(66vw, 230px)"
                alt="Evori"
            />
            <Panel className="system-card" {...rest}>{children}</Panel>
        </div>
    )
}

/** Shown while the session and profile are being restored. */
export function BootScreen() {
    return (
        <AppShell sceneryUrl={SCENERY} sceneryFallbackUrl={ASSETS.scenery.fallback}>
            <CenteredCard role="status" aria-live="polite" aria-busy="true">
                <span className="ev-eyebrow">Un momento</span>
                <h1>Preparazione in corso</h1>
                <p className="system-card__copy">Sto ritrovando il tuo profilo e la tua creatura.</p>
                <span className="system-card__spinner" aria-hidden="true" />
            </CenteredCard>
        </AppShell>
    )
}

/** Shown when the Supabase environment variables are missing. */
export function MissingConfigScreen() {
    return (
        <AppShell sceneryUrl={SCENERY} sceneryFallbackUrl={ASSETS.scenery.fallback} scroll>
            <CenteredCard>
                <span className="ev-eyebrow">Evori</span>
                <h1>Configurazione mancante</h1>
                <p className="system-card__copy">
                    L’app è pronta, ma ha bisogno di Supabase per salvare creature e progressi.
                </p>
                <Notice tone="warning">
                    Imposta <strong>VITE_SUPABASE_URL</strong> e <strong>VITE_SUPABASE_ANON_KEY</strong> e applica lo schema SQL.
                </Notice>
            </CenteredCard>
        </AppShell>
    )
}
