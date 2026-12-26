// Codeur arithmétique binaire adaptatif : chaque bit coûte d'autant moins qu'il était prévisible dans son contexte.
// `Codeur` écrit, `Decodeur` relit, avec les mêmes méthodes : un modèle (serre.mjs) s'écrit une seule fois pour les deux sens.
// En lecture, la valeur passée est ignorée et la valeur lue est rendue. Calculs entiers seulement : même résultat dans tous les navigateurs.
const PLACES = 1 << 20, HAUT = 2 ** 24, PLEIN = 2 ** 32

class Contextes {
  /** Chances du bit 1 dans chaque contexte, sur 65 536 : moyenne d'une mémoire courte et d'une longue. */
  vite = new Uint16Array(PLACES).fill(32768); lent = new Uint16Array(PLACES).fill(32768); pris = 0
  etendue = PLEIN - 1
  /** Réserve `n` contextes ; rend le premier. */
  place(n) { const p = this.pris; this.pris += n; if (this.pris > PLACES) throw new Error('trop de contextes'); return p }
  /** Entier de 0 à 2^n - 1, bits de poids fort d'abord : 2^n contextes. */
  arbre(c, n, v) { let q = 1; for (let k = n - 1; k >= 0; k--) q = q * 2 + this.bit(c + q, v >>> k & 1); return q - (1 << n) }
  /** Entier positif sans borne : sa longueur, puis ses bits, dont les trois premiers sont prévus. NATUREL contextes. */
  naturel(c, v) {
    const u = v + 1, n = 31 - Math.clz32(u); let k = 0, q = 1
    while (this.bit(c + k, +(k < n))) k++
    for (let j = k - 1; j >= 0; j--) q = q * 2 + (k - j <= 3 ? this.bit(c + 32 + 8 * k + q, u >>> j & 1) : this.bit(c + 31, u >>> j & 1))
    return q - 1
  }
  /** Entier relatif, petit de préférence. NATUREL contextes. */
  relatif(c, v) { const z = this.naturel(c, v < 0 ? -2 * v - 1 : 2 * v); return z & 1 ? -(z + 1) / 2 : z / 2 }
}
export const NATUREL = 32 + 8 * 32

export class Codeur extends Contextes {
  ecrit = true; octets = []; bas = 0; garde = 0; attente = 1
  bit(i, x) {
    const { vite, lent } = this, m = (this.etendue >>> 12) * (vite[i] + lent[i] >>> 5)
    if (x) { this.etendue = m; vite[i] += 65535 - vite[i] >> 4; lent[i] += 65535 - lent[i] >> 6 } else { this.bas += m; this.etendue -= m; vite[i] -= vite[i] >> 4; lent[i] -= lent[i] >> 6 }
    while (this.etendue < HAUT) { this.etendue *= 256; this.sortir() }
    return x
  }
  /** Écrit l'octet de tête, une fois sûr qu'aucune retenue ne le changera. */
  sortir() {
    const retenue = +(this.bas >= PLEIN), b = this.bas % PLEIN
    if (retenue || b < 0xff000000) { for (let o = this.garde; this.attente; this.attente--, o = 255) this.octets.push(o + retenue & 255); this.garde = Math.floor(b / HAUT) }
    this.attente++; this.bas = b % HAUT * 256
  }
  finir() { for (let k = 0; k < 5; k++) this.sortir(); return Uint8Array.from(this.octets) }
}

export class Decodeur extends Contextes {
  ecrit = false; o = 1; code = 0
  constructor(octets) { super(); this.octets = octets; for (let k = 0; k < 4; k++) this.code = this.code * 256 + octets[this.o++] }
  bit(i) {
    const { vite, lent } = this, m = (this.etendue >>> 12) * (vite[i] + lent[i] >>> 5); let x
    if (this.code < m) { x = 1; this.etendue = m; vite[i] += 65535 - vite[i] >> 4; lent[i] += 65535 - lent[i] >> 6 } else { x = 0; this.code -= m; this.etendue -= m; vite[i] -= vite[i] >> 4; lent[i] -= lent[i] >> 6 }
    while (this.etendue < HAUT) { this.etendue *= 256; this.code = this.code * 256 + (this.octets[this.o++] ?? 0) }
    return x
  }
}
