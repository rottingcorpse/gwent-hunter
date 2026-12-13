// Witcher 3 .sav reader — minimal port of rfvgyhn/W3SavegameEditor (MIT),
// via vishalgupta-git/GwentTracker. Works in the browser and in Node.
//
// File layout:
//   "SNFH" "FZLC" chunkCount:i32 headerSize:i32
//   chunkCount x { compressed:i32, decompressed:i32, endOffset:i32 }
//   ...LZ4 block chunks from headerSize onward.
// Decompressed body: "SAV3" ... string table ("NM"/"MANU") ... variable table
//   ... varTableOffset:i32 "SE". Gwent cards live in the "CR4GwintManager"
//   set as cardIndex/numCopies VL pairs ending at SBSelectedDeckIndex.
'use strict'

class SaveParseError extends Error {}

const ascii = (b, offset, length) => String.fromCharCode(...b.subarray(offset, offset + length))

function isSaveFile(head) {
  return head.length >= 8 && ascii(head, 0, 8) === 'SNFHFZLC'
}

function lz4DecodeBlock(src, dst, dstPos) {
  const start = dstPos
  let s = 0
  while (s < src.length) {
    const token = src[s++]
    let literals = token >> 4
    if (literals === 15) {
      let b
      do literals += (b = src[s++])
      while (b === 255)
    }
    dst.set(src.subarray(s, s + literals), dstPos)
    s += literals
    dstPos += literals
    if (s >= src.length) break

    const offset = src[s] | (src[s + 1] << 8)
    s += 2
    if (offset === 0 || offset > dstPos - start) throw new SaveParseError('Corrupt save data (bad LZ4 offset).')
    let length = token & 15
    if (length === 15) {
      let b
      do length += (b = src[s++])
      while (b === 255)
    }
    length += 4
    for (let m = dstPos - offset, end = dstPos + length; dstPos < end; ) dst[dstPos++] = dst[m++]
  }
  return dstPos - start
}

function decompress(file) {
  if (!isSaveFile(file)) throw new SaveParseError("That doesn't look like a Witcher 3 save file.")
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength)
  const chunkCount = view.getInt32(8, true)
  const headerSize = view.getInt32(12, true)
  if (chunkCount <= 0 || chunkCount > 10_000 || headerSize < 16 + chunkCount * 12 || headerSize > file.length)
    throw new SaveParseError('Corrupt save file header.')

  const chunks = []
  let total = headerSize
  for (let i = 0; i < chunkCount; i++) {
    const o = 16 + i * 12
    const chunk = { compressed: view.getInt32(o, true), decompressed: view.getInt32(o + 4, true) }
    if (chunk.compressed < 0 || chunk.decompressed < 0) throw new SaveParseError('Corrupt save file header.')
    chunks.push(chunk)
    total += chunk.decompressed
  }
  if (total > 256 * 1024 * 1024) throw new SaveParseError('Save file is unexpectedly large.')

  const out = new Uint8Array(total)
  let inPos = headerSize
  let outPos = headerSize
  for (const chunk of chunks) {
    if (inPos + chunk.compressed > file.length) throw new SaveParseError('Save file is truncated.')
    const written = lz4DecodeBlock(file.subarray(inPos, inPos + chunk.compressed), out, outPos)
    if (written !== chunk.decompressed) throw new SaveParseError('Corrupt save data (chunk size mismatch).')
    inPos += chunk.compressed
    outPos += chunk.decompressed
  }
  return out
}

/**
 * Cards (`{ "<index>": { count } }`) plus quest facts whose names start with
 * one of `factPrefixes` (only facts with a positive value). `facts` is null
 * when the facts block can't be read; cards still work then.
 */
function parseSaveData(file, factPrefixes = []) {
  const data = decompress(file)
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const headerSize = new DataView(file.buffer, file.byteOffset).getInt32(12, true)
  const check = (ok, what) => {
    if (!ok) throw new SaveParseError(`Unsupported save format (${what}).`)
  }
  const inBounds = (o, n = 1) => o >= 0 && o + n <= data.length

  check(ascii(data, headerSize, 4) === 'SAV3', 'missing SAV3 header')
  check(ascii(data, data.length - 2, 2) === 'SE', 'missing footer')

  // String table: every variable and type name, referenced by 1-based index.
  const varTable = view.getInt32(data.length - 6, true)
  check(inBounds(varTable - 10, 4) && inBounds(varTable, 4), 'bad table offset')
  const nm = view.getInt32(varTable - 10, true)
  check(inBounds(nm, 14) && ascii(data, nm, 2) === 'NM' && ascii(data, nm + 2, 4) === 'MANU', 'bad string table')
  let p = nm + 6
  const nameCount = view.getInt32(p, true)
  p += 8
  check(nameCount > 0 && nameCount < 1_000_000, 'bad string table')
  const names = []
  for (let i = 0; i < nameCount; i++) {
    const len = data[p++]
    check(inBounds(p, len), 'bad string table')
    names.push(ascii(data, p, len))
    p += len
  }
  const nameAt = (o) => names[view.getInt16(o, true) - 1]

  // Variable table, sorted by offset so a set's children follow it.
  const entryCount = view.getInt32(varTable, true)
  check(entryCount > 0 && inBounds(varTable + 4, entryCount * 8), 'bad variable table')
  const entries = []
  for (let i = 0; i < entryCount; i++) {
    const o = varTable + 4 + i * 8
    entries.push({ offset: view.getInt32(o, true), size: view.getInt32(o + 4, true) })
  }
  entries.sort((a, b) => a.offset - b.offset)

  const gwint = entries.findIndex(
    (e) => inBounds(e.offset, 4) && ascii(data, e.offset, 2) === 'BS' && nameAt(e.offset + 2) === 'CR4GwintManager',
  )
  if (gwint < 0) throw new SaveParseError('No Gwent data found in this save.')

  const end = entries[gwint].offset + entries[gwint].size
  const cards = {}
  let pendingIndex = null
  for (let i = gwint + 1; i < entries.length && entries[i].offset < end; i++) {
    const o = entries[i].offset
    if (!inBounds(o, 10) || ascii(data, o, 2) !== 'VL') continue
    const name = nameAt(o + 2)
    if (name === 'SBSelectedDeckIndex') break
    if (names[view.getInt16(o + 4, true) - 1] !== 'Int32') continue
    const value = view.getInt32(o + 6, true)
    if (name === 'cardIndex') pendingIndex = value
    else if (name === 'numCopies' && pendingIndex !== null) {
      const prev = cards[pendingIndex]?.count ?? 0
      cards[pendingIndex] = { count: prev + value }
      pendingIndex = null
    }
  }
  if (Object.keys(cards).length === 0) throw new SaveParseError('No Gwent cards found in this save.')

  const factsAt = entries.findIndex(
    (e) => inBounds(e.offset, 4) && ascii(data, e.offset, 2) === 'BS' && nameAt(e.offset + 2) === 'facts',
  )
  const stream = factsAt >= 0 ? entries[factsAt + 1] : undefined
  let facts = null
  try {
    if (stream && factPrefixes.length) facts = readFacts(data, view, stream, factPrefixes)
  } catch {
    // Quest status is a bonus; a facts layout we don't know never blocks the cards.
  }
  return { cards, facts }
}

/**
 * The facts database is one SS stream: "SXAP" + 3 ints, "SBDF", a count,
 * then per fact a length-prefixed name, two u16 counts and 10-byte entries
 * (value i16, time f32, expiry f32), ending in "EBDF". Any surprise -> null.
 */
function readFacts(data, view, stream, prefixes) {
  const end = stream.offset + stream.size
  let p = stream.offset + 6
  if (end > data.length || ascii(data, p, 4) !== 'SXAP' || ascii(data, p + 16, 4) !== 'SBDF') return null
  p += 20
  const count = view.getInt32(p, true)
  p += 4
  if (count < 0 || count > 1_000_000) return null
  const found = []
  for (let i = 0; i < count; i++) {
    if (p >= end) return null
    let b = data[p++]
    let len = b & 0x3f
    for (let shift = 6, more = b & 0x40; more; shift += 7) {
      b = data[p++]
      len |= (b & 0x7f) << shift
      more = b & 0x80
    }
    if (len === 0 || len > 512 || p + len + 4 > end) return null
    const name = ascii(data, p, len)
    p += len
    const n = view.getUint16(p + 2, true)
    p += 4
    if (p + n * 10 > end) return null
    let sum = 0
    for (let j = 0; j < n; j++) sum += view.getInt16(p + j * 10, true)
    p += n * 10
    if (sum > 0 && prefixes.some((pre) => name.startsWith(pre))) found.push(name)
  }
  return ascii(data, p, 4) === 'EBDF' ? found.sort() : null
}