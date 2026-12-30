import Foundation

/// Where each gloss of a line goes: right after its word (Josh, 2026-12-03, docs/ideas/ideas.md → Glossing new words in her
/// bubble: inline, typed with the word, the voice saying only the language). Pure, so tests can feed it real lines.
public enum GlossRuns {
    public struct Insertion: Equatable, Sendable {
        /// The character offset in the line where the word ends: the gloss goes there, and shows once that much of the line has been spoken
        public let after: Int
        public let en: String
        public init(after: Int, en: String) { self.after = after; self.en = en }
    }

    /// The insertions for `glosses` in `line`, in line order. Each gloss is found as written (ignoring case and accents), the
    /// search going on from where the last one ended; one that isn't in the line, or has no English, is left out, so a reply
    /// that bent a word shows no gloss rather than a wrong one
    public static func insertions(in line: String, glosses: [(text: String, en: String)]) -> [Insertion] {
        var out: [Insertion] = []
        var from = line.startIndex
        for g in glosses {
            let en = g.en.trimmingCharacters(in: .whitespacesAndNewlines)
            let text = g.text.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !en.isEmpty, !text.isEmpty else { continue }
            let range = line.range(of: text, options: [.caseInsensitive, .diacriticInsensitive], range: from..<line.endIndex)
                ?? line.range(of: text, options: [.caseInsensitive, .diacriticInsensitive])
            guard let range else { continue }
            let after = line.distance(from: line.startIndex, to: range.upperBound)
            guard !out.contains(where: { $0.after == after }) else { continue }
            out.append(Insertion(after: after, en: en))
            from = max(from, range.upperBound)
        }
        return out.sorted { $0.after < $1.after }
    }
}
