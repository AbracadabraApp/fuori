import Foundation

/// Measuring what a learner waits for (Josh, 2026-12-08: "The times are blockers"; "We should be able to measure
/// everything we want to fix before trying to fix it"). Pure, so tests can check it. The server logs what it sees per
/// request; these are the two things only the phone knows: which requests belong to one turn, and the wait the learner
/// really had, from the mic closing to the first sound of the character's voice.
public enum TurnTrace {
    /// The id the app sends on every request of one learner turn (`x-fuori-turn`): the transcribe, the turn, the voice. The
    /// first 8 characters of the conversation's id (the server logs `conv` the same way), or "new" before the visit has one,
    /// then the turn's number: 0 for the character's opening, 1 for the learner's first line, and so on.
    public static func id(conversationId: String?, turn: Int) -> String {
        let conversation = conversationId.map { String($0.prefix(8)) }.flatMap { $0.isEmpty ? nil : $0 } ?? "new"
        return "\(conversation)-\(turn)"
    }

    /// What the phone measured for a turn
    public struct Wait: Equatable, Sendable {
        /// Milliseconds from the mic closing to the first sound of the character's voice
        public let ms: Int
        /// Whether the hosted voice (ElevenLabs) or the phone's own voice (AVSpeechSynthesizer) was the first sound
        public let voice: Voice
        public init(ms: Int, voice: Voice) { self.ms = ms; self.voice = voice }
    }

    public enum Voice: String, Sendable {
        case hosted, fallback
    }

    /// One turn's wait, on a monotonic clock the caller reads (`ProcessInfo.systemUptime`, never the date). `closed` starts
    /// it, `firstSound` ends it once; a turn that ends some other way (the reading of a "Say this" line, a leave) `cancel`s.
    public struct Meter: Equatable, Sendable {
        private var closedAt: TimeInterval?

        public init() {}

        public mutating func closed(at now: TimeInterval) { closedAt = now }

        public mutating func cancel() { closedAt = nil }

        /// The wait, the first time a sound starts after the mic closed; nil for any later sound of the same turn
        public mutating func firstSound(at now: TimeInterval, voice: Voice) -> Wait? {
            guard let closedAt else { return nil }
            self.closedAt = nil
            return Wait(ms: max(0, Int(((now - closedAt) * 1000).rounded())), voice: voice)
        }
    }
}
