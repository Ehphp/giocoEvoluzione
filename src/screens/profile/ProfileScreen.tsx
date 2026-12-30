import type { PlayerCreatureRecord, ProfileRecord } from '../../lib/profile-api'
import { ASSETS, fallbackToDefaultCreatureImage } from '../../ui/assets'
import { AppShell, Button, Chip, Panel, ScreenHeader } from '../../ui/components'
import { DnaIcon } from '../../ui/icons'

import './ProfileScreen.css'

type ProfileScreenProps = {
    profile: ProfileRecord
    creature: PlayerCreatureRecord
    visualUrl?: string | null
    visualVersionNumber?: number | null
    visualTrait?: string | null
    onOpenEvolution?: () => void
}

export function ProfileScreen({
    profile,
    creature,
    visualUrl,
    visualVersionNumber,
    visualTrait,
    onOpenEvolution,
}: ProfileScreenProps) {
    return (
        <AppShell
            sceneryUrl={ASSETS.scenery.forest}
            sceneryFallbackUrl={ASSETS.scenery.fallback}
            docked
            scroll
        >
            <section className="profile-screen" aria-labelledby="profile-title">
                <ScreenHeader id="profile-title" eyebrow="Creatura attiva" title={profile.nickname} />

                <Panel className="profile-hero" compact>
                    <figure className="profile-hero__stage">
                        <span className="profile-hero__halo" aria-hidden="true" />
                        <img
                            src={visualUrl ?? ASSETS.creatures.default}
                            alt={`Versione attiva di ${creature.name ?? 'Creatura iniziale'}`}
                            onError={(event) => fallbackToDefaultCreatureImage(event.currentTarget)}
                        />
                    </figure>
                    <div className="profile-hero__copy">
                        <span className="ev-eyebrow">Creatura attuale</span>
                        <h2>{creature.name ?? 'Creatura iniziale'}</h2>
                        <div className="profile-hero__chips">
                            <Chip tone="info" icon={<DnaIcon />}>
                                {`v${visualVersionNumber ?? 1} · ${visualTrait ?? 'Forma base'}`}
                            </Chip>
                        </div>
                    </div>
                </Panel>

                {onOpenEvolution ? (
                    <div className="profile-actions">
                        <Button tone="evolve" block onClick={onOpenEvolution}>
                            <DnaIcon aria-hidden="true" />
                            Evolvi creatura
                        </Button>
                    </div>
                ) : null}

            </section>
        </AppShell>
    )
}
