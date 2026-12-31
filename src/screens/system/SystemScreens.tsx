import type { ReactNode } from 'react'

import { ASSETS, srcSetFor } from '../../ui/assets'
import { AppShell, Notice, Panel, Spinner } from '../../ui/components'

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

/** Covers whatever is not ready to be seen: the player meets a finished picture, never its first draft. */
export function LoadingScreen({ title, description }: { title: string; description: string }) {
    return (
        <AppShell sceneryUrl={SCENERY} sceneryFallbackUrl={ASSETS.scenery.fallback}>
            <CenteredCard role="status" aria-live="polite" aria-busy="true">
                <span className="ev-eyebrow">Un momento</span>
                <h1>{title}</h1>
                <p className="system-card__copy">{description}</p>
                <Spinner />
            </CenteredCard>
        </AppShell>
    )
}

/** Shown while the session, the profile and the portrait of the creature are being restored. */
export function BootScreen() {
    return <LoadingScreen title="Preparazione in corso" description="Sto ritrovando il tuo profilo e la tua creatura." />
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
