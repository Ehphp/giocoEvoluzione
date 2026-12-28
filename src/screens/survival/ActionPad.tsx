import type { ComponentType, KeyboardEvent as ReactKeyboardEvent, SVGProps } from 'react'

import type { SurvivalHud } from '../../survival/hud'
import { pressDodge, pressStrike, type RunInput } from '../../survival/run-input'
import { IconButton } from '../../ui/components'
import { BiteIcon, ChargeIcon, DodgeIcon } from '../../ui/icons'

import './ActionPad.css'

type ActionPadProps = {
    hud: SurvivalHud
    input: RunInput
}

type PadButtonProps = {
    label: string
    icon: ComponentType<SVGProps<SVGSVGElement>>
    isReady: boolean
    /** Pressing it now would hit someone. */
    isArmed?: boolean
    isPrimary?: boolean
    onPress: () => void
}

/**
 * Fires on touch down, not on release: a tenth of a second is the difference between a dodge and a
 * bite. The keyboard path stays, for whoever tabs to it.
 */
function PadButton({ label, icon: Icon, isReady, isArmed = false, isPrimary = false, onPress }: PadButtonProps) {
    function handleKeyDown(event: ReactKeyboardEvent) {
        if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return
        event.preventDefault()
        onPress()
    }

    return (
        <div className="survival-pad__slot" data-armed={isArmed || undefined}>
            <IconButton
                label={label}
                size={isPrimary ? '2xl' : 'xl'}
                variant={isPrimary ? 'cream' : 'glass'}
                cue={null}
                aria-disabled={!isReady}
                onPointerDown={onPress}
                onKeyDown={handleKeyDown}
                onContextMenu={(event) => event.preventDefault()}
            >
                <Icon aria-hidden="true" />
            </IconButton>
            <span aria-hidden="true">{label}</span>
        </div>
    )
}

/** Two buttons at most: running belongs to the other thumb. */
export function ActionPad({ hud, input }: ActionPadProps) {
    const isGrazer = hud.species === 'GRAZER'

    return (
        <div className="survival-pad" role="group" aria-label="Azioni">
            {hud.hasDodge ? <PadButton label="Schiva" icon={DodgeIcon} isReady={hud.canDodge} onPress={() => pressDodge(input)} /> : null}
            <PadButton
                isPrimary
                label={isGrazer ? 'Carica' : 'Mordi'}
                icon={isGrazer ? ChargeIcon : BiteIcon}
                isReady={hud.canStrike}
                isArmed={hud.canStrike && hud.hasTarget}
                onPress={() => pressStrike(input)}
            />
        </div>
    )
}
