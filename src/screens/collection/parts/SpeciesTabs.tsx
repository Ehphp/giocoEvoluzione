type SpeciesTabsProps = {
    species: ReadonlyArray<Readonly<{ id: string; name: string; isActive: boolean }>>
    selectedId: string
    onSelect: (id: string) => void
}

export function SpeciesTabs({ species, selectedId, onSelect }: SpeciesTabsProps) {
    return (
        <div className="species-tabs" role="tablist" aria-label="Scegli una specie">
            {species.map(({ id, name, isActive }) => (
                <button key={id} type="button" className="species-tabs__tab" role="tab" aria-selected={id === selectedId} onClick={() => onSelect(id)}>
                    <span className="ev-truncate" title={name}>{name}</span>
                    {isActive ? <small>In gioco</small> : null}
                </button>
            ))}
        </div>
    )
}
