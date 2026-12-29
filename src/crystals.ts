export const gems = [
  { name: 'Azure', color: 0x47caff, value: 2 },
  { name: 'Jade', color: 0x36ffac, value: 5 },
  { name: 'Violet', color: 0xcd78ff, value: 10 },
  { name: 'Gold', color: 0xffbf43, value: 20 },
]
// Stable across retries, with a rarer gold crystal in each set of eight.
const pattern = [0, 1, 2, 0, 1, 0, 3, 1]
export const crystalTier = (index: number) => pattern[index % pattern.length]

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
export const prices = { magnet: [30, 110, 250], bonus: [45, 140, 320] }
export type Upgrade = keyof typeof prices

export class Wallet {
  balance = 0
  magnet = 0
  bonus = 0
  owned: Outfit[] = ['Classic', 'Wings']
  you: Outfit = 'Classic'
  friends: Outfit = 'Classic'
  earn(tier: number) {
    const gain = gems[tier].value + this.bonus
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
  equip(who: Crew, style: Outfit) {
    if (!this.owned.includes(style)) {
      const cost = outfits[style].price
      if (this.balance < cost) return false
      this.balance -= cost
      this.owned.push(style)
    }
    this[who] = style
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
    return wallet
  }
}
