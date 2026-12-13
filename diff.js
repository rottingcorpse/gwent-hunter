// Collection diff + route planning — port of vishalgupta-git/GwentTracker
// (MIT), itself derived from rfvgyhn/gwent-tracker (MIT). Pure logic, no DOM:
// usable in the browser and in Node tests.
'use strict'

/** Indices that can appear in a save outside the catalog proper: MY REWARDS
 * promo variants (the game counts cards by localization key, so 26/27 satisfy
 * their base card via PROMO_CHILDREN) and Roach (28), which the game's own
 * item definitions leave untagged, so it counts for nothing. */
const BONUS_CARDS = [26, 27, 28]

// MY REWARDS variants -> base card index (verified against the game's
// def_item_gwint.xml: gwint_card_gog_geralt/gog_ciri share the base locKeys).
const PROMO_CHILDREN = { 7: [26], 10: [27] }

/** Which expansions to include alongside the base game. */
const BASE_GAME = { hos: false, bw: false }
const ALL_CONTENT = { hos: true, bw: true }

/** Stable id for a row: every catalog index sharing deck + name. */
const groupKey = (c) => `${c.deck}/${c.name}`

/** Fact name prefixes the save reader should collect for missable cutoffs. */
function questFactPrefixes(catalog) {
  return [...new Set(catalog.missables.flatMap((m) => m.passedWhen.map((f) => f.replace(/\*$/, ''))))]
}

/** Whether a missable's cutoff has passed, given the save's facts. */
function cutoffPassed(group, facts) {
  if (!facts || group.passedWhen.length === 0) return null
  return group.passedWhen.some((rule) =>
    rule.endsWith('*') ? facts.some((f) => f.startsWith(rule.slice(0, -1))) : facts.includes(rule),
  )
}

/**
 * Diff a save's cards against the catalog.
 * @param catalog  {cards, missables} from app/data/catalog.json
 * @param owned    {"<index>": {count}} from parser.parseSaveData
 * @param scope    {hos, bw} DLC toggles
 * @param facts    quest facts from the save (or null = unknown)
 */
function diff(catalog, owned, scope = BASE_GAME, facts = null) {
  const inScope = (c) =>
    c.source === 'BaseGame' || (c.source === 'HeartsOfStone' ? scope.hos : scope.bw)
  const byIndex = new Map(catalog.cards.map((c) => [c.index, c]))
  const known = new Set(BONUS_CARDS)
  for (const c of catalog.cards) for (const i of [c.index, ...(c.aliases ?? [])]) known.add(i)
  const countAt = (i) => Math.max(owned[i]?.count ?? 0, 0)

  // Copies held per card, summed over its alias indices and clamped to
  // maxCopies (some saves over-report leaders). Summons mirror their parent
  // since the save never lists them.
  const savedOf = (c) => {
    const source = c.attachedTo != null ? (byIndex.get(c.attachedTo) ?? c) : c
    const indices = [source.index, ...(source.aliases ?? []), ...(PROMO_CHILDREN[source.index] ?? [])]
    const count = indices.reduce((n, i) => n + countAt(i), 0)
    return Math.min(count, c.maxCopies)
  }

  const groupMap = new Map()
  for (const card of catalog.cards) {
    if (!inScope(card)) continue
    const key = groupKey(card)
    let g = groupMap.get(key)
    if (!g) {
      g = {
        key,
        name: card.name,
        deck: card.deck,
        type: card.type,
        source: card.source,
        missable: false,
        achievement: false,
        flavor: card.flavor,
        cards: [],
        have: 0,
        total: 0,
        locations: [],
      }
      groupMap.set(key, g)
    }
    g.cards.push(card)
    g.missable ||= card.missable
    g.achievement ||= card.achievement
    g.have += savedOf(card)
    g.total += card.maxCopies
    g.locations = mergeLocations(g.locations, card.locations)
  }
  const groups = [...groupMap.values()]

  // Summary lists are achievement-scoped: every number on the overview
  // shares one scope ("Collect 'Em All"). Non-achievement cards (Roach,
  // extra leader variants, …) stay visible in the full collection tab.
  const achGroups = groups.filter((g) => g.achievement)
  const missing = achGroups.filter((g) => g.have === 0)
  const incomplete = achGroups.filter((g) => g.have > 0 && g.have < g.total)

  const missables = []
  for (const group of catalog.missables) {
    const cards = group.cardIds.map((id) => byIndex.get(id)).filter((c) => !!c && inScope(c))
    const lacking = cards.filter((c) => savedOf(c) === 0)
    if (lacking.length) missables.push({ group, missing: lacking, passed: cutoffPassed(group, facts) })
  }

  const unknownInSave = Object.entries(owned)
    .map(([k, raw]) => ({ index: Number(k), count: raw.count }))
    .filter(({ index, count }) => count > 0 && !known.has(index))
    .sort((a, b) => a.index - b.index)

  // "Collect 'Em All" uses the game's own rules: a card name counts once any
  // of its indices is owned; each leader counts on its own.
  const achOwned = achGroups.filter((g) => g.have > 0)

  return {
    groups,
    missing,
    incomplete,
    missables,
    unknownInSave,
    totals: {
      achievementOwned: achOwned.length,
      achievementTotal: achGroups.length,
      achMissing: achGroups.length - achOwned.length,
      copiesOwned: groups.reduce((n, g) => n + g.have, 0),
      copiesTotal: groups.reduce((n, g) => n + g.total, 0),
    },
  }
}

function sourceKind(l) {
  switch (l.type) {
    case 'Buy from Trader':
      return 'buy'
    case 'Win from NPC':
      return 'win'
    case 'Gwent Quest':
    case 'Secondary Quest':
      return 'quest'
    default:
      return 'other'
  }
}

const SOURCE_KIND_LABEL = {
  buy: 'Buy',
  win: 'Win',
  quest: 'Quest',
  other: 'Other',
}

/** Human-readable one-liner for a location. */
function describeLocation(l) {
  const who = l.npc ?? l.quest
  const where = [l.area, l.territory, l.region].filter(Boolean).join(', ')
  return [l.type, who, where].filter(Boolean).join(' — ')
}

function mergeLocations(a, b) {
  const seen = new Set(a.map(describeLocation))
  return [...a, ...b.filter((l) => !seen.has(describeLocation(l)))]
}

// Starter decks and summons aren't places you can go.
const SKIP = new Set(['Base Deck', 'Summon'])

/**
 * Groups needed cards by region, then by who to visit. Regions and stops with
 * the most cards come first, so the top of the list is the most efficient trip.
 */
function planRoute(groups) {
  const regions = new Map()
  const random = []

  for (const g of groups) {
    let placed = false
    for (const l of g.locations) {
      if (SKIP.has(l.type) || !l.region) continue
      placed = true
      const who = l.npc ?? l.quest ?? l.type
      const place = [l.area, l.territory].filter(Boolean).join(', ')
      const key = `${l.region}/${who}/${place}`
      let stops = regions.get(l.region)
      if (!stops) regions.set(l.region, (stops = new Map()))
      let stop = stops.get(key)
      if (!stop) {
        stop = {
          key,
          who: stopName(l, who),
          place,
          region: l.region,
          loc: l,          // first source location — the UI translates its fields
          kinds: [],
          cards: [],
        }
        stops.set(key, stop)
      }
      const kind = sourceKind(l)
      if (!stop.kinds.includes(kind)) stop.kinds.push(kind)
      if (!stop.cards.includes(g)) stop.cards.push(g)
    }
    if (!placed && g.locations.some((l) => l.note)) random.push(g)
  }

  const byCount = (a, b) => b.cards.length - a.cards.length
  return {
    regions: [...regions]
      .map(([region, stops]) => {
        const list = [...stops.values()].sort((a, b) => byCount(a, b) || a.who.localeCompare(b.who))
        for (const s of list)
          s.cards.sort((a, b) => Number(b.missable) - Number(a.missable) || a.name.localeCompare(b.name))
        return { region, stops: list, cardCount: new Set(list.flatMap((s) => s.cards)).size }
      })
      .sort((a, b) => b.cardCount - a.cardCount || a.region.localeCompare(b.region)),
    random,
  }
}

// Quest givers read better with the quest: "Thaler (Gwent: Playing Thaler)".
function stopName(l, who) {
  return l.npc && l.quest ? `${l.npc} (${l.quest})` : who
}