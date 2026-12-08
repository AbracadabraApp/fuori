import Foundation
import FuoriCore

/// The turn the learner is in, for the server's logs (docs/benchmarks.md → Reading the logs). The conversation sets it as
/// each turn begins; `APIClient` adds its headers to every request, so the turn's transcribe, turn and voice requests carry
/// one id, and the next turn's request carries what the phone measured for this one. Headers only: nothing here changes
/// what any request does.
public final class TurnContext: @unchecked Sendable {
    public static let turnHeader = "x-fuori-turn"
    public static let lastWaitHeader = "x-fuori-last-wait"
    public static let lastVoiceHeader = "x-fuori-last-voice"

    private let lock = NSLock()
    private var turnId: String?
    private var lastWait: TurnTrace.Wait?

    public init() {}

    /// A turn begins: its requests carry `id` from now on
    public func begin(_ id: String) { lock.withLock { turnId = id } }

    /// The wait measured for the turn that just played, sent on the next turn's request
    public func measured(_ wait: TurnTrace.Wait) { lock.withLock { lastWait = wait } }

    /// The visit is over or left: nothing more to attach
    public func end() { lock.withLock { turnId = nil; lastWait = nil } }

    /// The headers for a request to `path`: the turn's id on all of them; the last wait only on the turn route
    public func headers(forPath path: String) -> [String: String] {
        lock.withLock {
            var out: [String: String] = [:]
            if let turnId { out[Self.turnHeader] = turnId }
            if path == "v1/turn", let lastWait {
                out[Self.lastWaitHeader] = String(lastWait.ms)
                out[Self.lastVoiceHeader] = lastWait.voice.rawValue
            }
            return out
        }
    }
}
