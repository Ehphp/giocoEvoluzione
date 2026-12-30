import { useEffect, useState, type ComponentType, type SVGProps } from 'react'

import { SEASON_IDS, seasonAt } from '../../../shared/survival/seasons.ts'
import type { SeasonId } from '../../../shared/survival/types.ts'
import { Panel } from '../../ui/components'
import { AutumnIcon, SpringIcon, SummerIcon, WinterIcon } from '../../ui/icons'
import { SEASON_COPY, describeTimeLeft } from '../../ui/season-copy'

import './SeasonNotice.css'

type SeasonNoticeProps = { readTime: () => number }

const LOOK_AGAIN_MS = 1000
const ICONS: Readonly<Record<SeasonId, ComponentType<SVGProps<SVGSVGElement>>>> = {
    SPRING: SpringIcon, SUMMER: SummerIcon, AUTUMN: AutumnIcon, WINTER: WinterIcon,
}

/** The season in the forest and how long it lasts: worth knowing before choosing who to be. */
export function SeasonNotice({ readTime }: SeasonNoticeProps) {
    const [time, setTime] = useState(readTime)
    const { season, secondsLeft } = seasonAt(time)
    const next = SEASON_IDS[(SEASON_IDS.indexOf(season) + 1) % SEASON_IDS.length]!
    const { name, effect } = SEASON_COPY[season]
    const Icon = ICONS[season]

    useEffect(() => {
        const timer = window.setInterval(() => setTime(readTime()), LOOK_AGAIN_MS)

        return () => window.clearInterval(timer)
    }, [readTime])

    return (
        <Panel compact className="season-notice">
            <Icon aria-hidden="true" />
            <div>
                <h2>{name} <small>{describeTimeLeft(secondsLeft)}, poi {SEASON_COPY[next].name.toLowerCase()}</small></h2>
                <p>{effect}</p>
            </div>
        </Panel>
    )
}
