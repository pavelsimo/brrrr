// Close to the former four-color average of 6.375. Balances, prices and
// purchased upgrade levels are stored in the same units as before.
export const ringCredits = 6

export const outfits = {
  Classic: { price: 0, shell: 0xeddcc4, accent: 0xff640d },
  Wings: { price: 0, shell: 0x3784ff, accent: 0x37faff },
  Kitty: { price: 10, shell: 0xff5d96, accent: 0xffd0ee },
  Bolts: { price: 140, shell: 0x883bff, accent: 0x22f3ff },
  Crown: { price: 420, shell: 0xffb311, accent: 0xff2464 },
  Sprout: { price: 1500, shell: 0x9de849, accent: 0x00c38f },
  Turbo: { price: 3000, shell: 0xf23929, accent: 0x73edff },
  Orbit: { price: 5000, shell: 0x843dfe, accent: 0xffb62a },
  Ronin: { price: 7500, shell: 0x301c46, accent: 0xfa2137 },
  Glacier: { price: 10000, shell: 0x9eefff, accent: 0x376aff },
  Kraken: { price: 12500, shell: 0xeb3c97, accent: 0x9c46ff },
  Inferno: { price: 16000, shell: 0x9b1037, accent: 0xff6817 },
  Eclipse: { price: 20000, shell: 0x201c42, accent: 0xffb312 },
  Phoenix: { price: 26000, shell: 0xff5622, accent: 0xffde41 },
  Zenith: { price: 35000, shell: 0xffedac, accent: 0x1af4ce },
}
export type Outfit = keyof typeof outfits
export type Crew = 'you' | 'friends'
export const styles = Object.keys(outfits) as Outfit[]
// Stops run from the nozzle to the tail. Adaptive keeps the race's signal colors.
export const trails = {
  Adaptive: { price: 0, colors: [0xffe26b, 0xff9034, 0xe94e18] },
  Coolant: { price: 60, colors: [0x95ffff, 0x00ceff, 0x2545ff] },
  Voltage: { price: 180, colors: [0xe8ff4b, 0x61ff30, 0x00efa9] },
  Plasma: { price: 360, colors: [0xff94ef, 0xff168c, 0xa723ff] },
  Ultraviolet: { price: 750, colors: [0x6abaff, 0x7750ff, 0xe247ff] },
  Spectrum: { price: 1200, colors: [0xff406a, 0xffb226, 0xabff3b, 0x32ecff, 0x873cff] },
}
export type Trail = keyof typeof trails
export const trailNames = Object.keys(trails) as Trail[]
export const prices = { magnet: [30, 110, 250], bonus: [45, 140, 320] }
export type Upgrade = keyof typeof prices

export class Wallet {
  balance = 0
  magnet = 0
  bonus = 0
  owned: Outfit[] = ['Classic', 'Wings']
  you: Outfit = 'Classic'
  friends: Outfit = 'Classic'
  trail: Trail = 'Adaptive'
  ownedTrails: Trail[] = ['Adaptive']
  earn(amount: number) {
    const gain = amount + this.bonus
    this.balance = Math.min(Number.MAX_SAFE_INTEGER, this.balance + gain)
    return gain
  }
  upgrade(key: Upgrade) {
    const cost = prices[key][this[key]]
    if (cost === undefined || this.balance < cost) return false
    this.balance -= cost
    this[key]++
    return true
  }
  private unlock<T extends string>(owned: T[], item: T, cost: number) {
    if (!owned.includes(item)) {
      if (this.balance < cost) return false
      this.balance -= cost
      owned.push(item)
    }
    return true
  }
  equip(who: Crew, style: Outfit) {
    if (!this.unlock(this.owned, style, outfits[style].price)) return false
    this[who] = style
    return true
  }
  equipTrail(trail: Trail) {
    if (!this.unlock(this.ownedTrails, trail, trails[trail].price)) return false
    this.trail = trail
    return true
  }
  static load(raw: string | null) {
    const wallet = new Wallet()
    if (!raw) return wallet
    let data
    try {
      data = JSON.parse(raw)
    } catch {
      return wallet
    }
    if (!data) return wallet
    if (Number.isSafeInteger(data.balance) && data.balance >= 0) wallet.balance = data.balance
    for (const key of ['magnet', 'bonus'] as const) {
      const level = data[key]
      if (Number.isInteger(level) && level >= 0 && level <= prices[key].length) wallet[key] = level
    }
    if (Array.isArray(data.owned))
      wallet.owned = styles.filter((s) => !outfits[s].price || data.owned.includes(s))
    for (const who of ['you', 'friends'] as const)
      if (wallet.owned.includes(data[who])) wallet[who] = data[who]
    if (Array.isArray(data.ownedTrails))
      wallet.ownedTrails = trailNames.filter((t) => !trails[t].price || data.ownedTrails.includes(t))
    if (wallet.ownedTrails.includes(data.trail)) wallet.trail = data.trail
    return wallet
  }
}
