const NUMBER = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 })

/** "45 cm · 9 kg", "1,4 m · 120 kg". */
export function describeSize(heightM: number, massKg: number): string {
    const height = heightM < 1 ? `${Math.round(heightM * 100)} cm` : `${NUMBER.format(heightM)} m`

    return `${height} · ${massKg < 10 ? NUMBER.format(massKg) : Math.round(massKg)} kg`
}
