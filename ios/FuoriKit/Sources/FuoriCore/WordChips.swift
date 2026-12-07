import Foundation

/// Word chips (Beginner, behind the hidden "Word chips" switch): a noun, verb, adjective or adverb of the line pops over
/// the portrait as the voice reaches it, then fades. Pure, so tests can feed it real lines (FuoriCoreTests →
/// WordChipsTests). The server sends each chip as the word as written in the line (`text`), its dictionary form (`word`)
/// and a short English (`en`); this finds where each one lands in the line, says which is due at a point of the voice,
/// and decides what the chip prints.
public enum WordChips {
    /// One chip placed in the line
    public struct Placement: Equatable, Sendable {
        /// The character offset in the line where the word ends: the chip pops once that much of the line has been spoken
        public let after: Int
        /// The big line: the dictionary form
        public let word: String
        /// The small line under it: the English, led by the form used when that isn't the dictionary form ("preparo · I prepare")
        public let detail: String
        /// How long it stays before it fades: a bit longer when there are two forms to take in
        public let hold: Double
        public init(after: Int, word: String, detail: String, hold: Double) {
            self.after = after; self.word = word; self.detail = detail; self.hold = hold
        }
    }

    /// Seconds a chip holds before fading, with one form on it and with the form used beside the dictionary form
    public static let holdSame = 1.5
    public static let holdForm = 2.0
    /// Seconds a chip takes to fade out
    public static let fade = 0.7

    /// The chips found in `line`, in line order. Each is found as written (ignoring case and accents), the search going on
    /// from where the last one ended; one that isn't in the line, or has no word or English, is left out, so a reply that
    /// bent a word shows no chip rather than a wrong one. Two chips never share a place.
    public static func placements(in line: String, chips: [(text: String, word: String, en: String)]) -> [Placement] {
        var out: [Placement] = []
        var from = line.startIndex
        for c in chips {
            let text = c.text.trimmingCharacters(in: .whitespacesAndNewlines)
            let word = c.word.trimmingCharacters(in: .whitespacesAndNewlines)
            let en = c.en.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !text.isEmpty, !word.isEmpty, !en.isEmpty else { continue }
            let range = line.range(of: text, options: [.caseInsensitive, .diacriticInsensitive], range: from..<line.endIndex)
                ?? line.range(of: text, options: [.caseInsensitive, .diacriticInsensitive])
            guard let range else { continue }
            let after = line.distance(from: line.startIndex, to: range.upperBound)
            guard !out.contains(where: { $0.after == after }) else { continue }
            let same = isSameWord(text, word)
            out.append(Placement(after: after, word: word, detail: same ? en : "\(text) · \(en)", hold: same ? holdSame : holdForm))
            from = max(from, range.upperBound)
        }
        return out.sorted { $0.after < $1.after }
    }

    /// The word as heard is the dictionary form, with or without its article: equal ignoring case and accents, or the form
    /// ends in the word after a space or an apostrophe ("il cornetto" / "cornetto", "l'amico" / "amico"). No article list, so it
    /// holds in any language.
    public static func isSameWord(_ text: String, _ word: String) -> Bool {
        let opts: String.CompareOptions = [.caseInsensitive, .diacriticInsensitive]
        if text.compare(word, options: opts) == .orderedSame { return true }
        guard let r = word.range(of: text, options: opts.union(.backwards)), r.upperBound == word.endIndex, r.lowerBound > word.startIndex else { return false }
        let before = word[word.index(before: r.lowerBound)]
        return before == " " || before == "'" || before == "\u{2019}"
    }

    /// The next chip to show when `shown` characters of the line have been spoken: the latest placement the voice has
    /// reached that hasn't been shown yet (an earlier one the voice has passed is skipped, never shown late). nil when
    /// none is due. `shown` nil means the whole line is out. `fired` holds the `after` offsets already shown or passed.
    public static func due(_ placements: [Placement], shown: Int?, fired: Set<Int>) -> Placement? {
        let reached = placements.filter { p in !fired.contains(p.after) && (shown.map { p.after <= $0 } ?? true) }
        return reached.last
    }

    /// Everything the voice has reached at `shown`, whether shown or not: marked fired after a chip pops, or when the chips
    /// arrive with the rest of a reply whose first sentence is already out (a word of that sentence is not shown late)
    public static func reached(_ placements: [Placement], shown: Int?) -> Set<Int> {
        Set(placements.filter { p in shown.map { p.after <= $0 } ?? true }.map(\.after))
    }
}
