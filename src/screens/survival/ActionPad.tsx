import type { ComponentType, KeyboardEvent as ReactKeyboardEvent, SVGProps } from 'react'

import type { SurvivalHud } from '../../survival/hud'
import { pressDodge, pressStrike, type RunInput } from '../../survival/run-input'
import { IconButton } from '../../ui/components'
import { BiteIcon, ChargeIcon, DodgeIcon, SprintIcon } from '../../ui/icons'

import './ActionPad.css'

type ActionPadProps = {
    hud: SurvivalHud
    input: RunInput
}

type PadButtonProps = {
    label: string
    icon: ComponentType<SVGProps<SVGSVGElement>>
    isReady: boolean
    isPressed?: boolean
    isPrimary?: boolean
    onPress: () => void
}

/**
 * Fires on touch down, not on release: a tenth of a second is the difference between a dodge and a
 * bite. The keyboard path stays, for whoever tabs to it.
 */
function PadButton({ label, icon: Icon, isReady, isPressed, isPrimary = false, onPress }: PadButtonProps) {
    function handleKeyDown(event: ReactKeyboardEvent) {
        if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return
        event.preventDefault()
        onPress()
    }

    return (
        <div className={`survival-pad__slot ${isPrimary ? 'survival-pad__slot--primary' : ''}`}>
            <IconButton
                label={label}
                size="xl"
                variant={isPrimary ? 'cream' : 'glass'}
                cue={null}
                aria-disabled={!isReady}
                aria-pressed={isPressed}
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

export function ActionPad({ hud, input }: ActionPadProps) {
    const isGrazer = hud.species === 'GRAZER'

    return (
        <div className="survival-pad" role="group" aria-label="Azioni">
            {hud.hasDodge ? <PadButton label="Schiva" icon={DodgeIcon} isReady={hud.canDodge} onPress={() => pressDodge(input)} /> : null}
            <PadButton
                label="Scatto"
                icon={SprintIcon}
                isReady={hud.canSprint}
                isPressed={hud.isSprinting}
                onPress={() => { input.isSprintLatched = !input.isSprintLatched }}
            />
            <PadButton
                isPrimary
                label={isGrazer ? 'Carica' : 'Mordi'}
                icon={isGrazer ? ChargeIcon : BiteIcon}
                isReady={hud.canStrike}
                onPress={() => pressStrike(input)}
            />
        </div>
    )
}
