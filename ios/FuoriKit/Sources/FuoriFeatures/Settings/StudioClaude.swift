import Foundation
import Observation
import FuoriAudio
import FuoriCore
import FuoriNetworking

/// A Studio conversation with Claude, by voice (Josh, 2026-12-31: "Studio has a place to pick model but Claude isn't enabled", "I'd like to see
/// the difference"). The same prompt window and person as a Live conversation, on the pieces a production visit uses: the recorder, speech to
/// text (/v1/transcribe), Claude's line (/v1/studio/turn, from the prompt as written) and the person's own voice (/v1/speak).
///
/// Claude can't listen while it speaks, so it goes a turn at a time: she speaks, the microphone opens, and the tester presses Send when they
/// have said their line. Nothing is saved; the conversation lives here until the next one starts.
@MainActor
@Observable
final class StudioClaude {
    enum Phase: Equatable {
        case idle
        /// Waiting for Claude's line
        case thinking
        /// Her line is being fetched as speech and played
        case speaking
        /// The microphone is open for the tester's line
        case listening
        /// The recording is being turned into text
        case sending
        case finished
        case failed(String)
    }

    private(set) var phase: Phase = .idle
    /// What was said, as the Studio shows and copies it (the opening line the app sends for the tester is left out, as in a Live visit)
    private(set) var transcript: [LiveVisit.Line] = []
    /// The step it is on or the last thing that went wrong, for the screen and for Copy
    private(set) var status = "not started"
    /// The model that wrote her lines, as the server names it
    private(set) var model = "Claude"

    let character: Character
    private let city: City
    private let place: Place
    private let prompt: String
    private let api: APIClient
    private let recorder = Recorder()
    private let voice = Voice()
    /// The whole conversation as Claude reads it: it starts with the line the app sends to open a visit
    private var lines: [APIClient.StudioLine] = [.init(who: "learner", text: StudioClaude.firstTurn)]
    /// Goes up when the conversation is left, so a reply that arrives afterwards is dropped
    private var generation = 0

    /// What the app sends to open a Live visit (lib/live-session.ts → LIVE_FIRST_TURN), so both models start from the same line
    static let firstTurn = "Someone approaches."
    /// A little under natural speed, as an Intermediate visit is spoken; a Beginner's 0.7 would make the comparison with Live about pace
    private static let speed = 0.9

    var talking: Bool {
        switch phase {
        case .thinking, .speaking, .listening, .sending: true
        case .idle, .finished, .failed: false
        }
    }

    init(city: City, place: Place, character: Character, prompt: String, api: APIClient) {
        self.city = city
        self.place = place
        self.character = character
        self.prompt = prompt
        self.api = api
    }

    /// Asks for the microphone, then her first line
    func start() async {
        guard phase == .idle else { return }
        phase = .thinking
        status = "asking for the microphone"
        guard await AudioSession.requestMicrophone() else {
            fail("The microphone is off for this app (Settings → Privacy → Microphone).")
            return
        }
        do { try AudioSession.activate() } catch {
            fail("The audio session did not start: \(error.localizedDescription)")
            return
        }
        await herTurn()
    }

    /// The tester has said their line: the recording becomes text, and Claude answers
    func send() async {
        guard phase == .listening else { return }
        let mine = generation
        phase = .sending
        status = "turning your line into text"
        guard let url = recorder.stop("studio send") else {
            fail("Nothing was recorded (the microphone had stopped: \(recorder.lastStop?.reason ?? "unknown")).")
            return
        }
        defer { try? FileManager.default.removeItem(at: url) }
        do {
            let audio = try Data(contentsOf: url)
            let heard = try await api.transcribe(audio: audio, mode: .turn).trimmingCharacters(in: .whitespacesAndNewlines)
            guard mine == generation else { return }
            guard !heard.isEmpty else {
                // Nothing understood: the microphone opens again for the same turn
                listen(note: "nothing was heard; say it again")
                return
            }
            lines.append(.init(who: "learner", text: heard))
            transcript.append(.init(who: .learner, text: heard, at: Date()))
            await herTurn()
        } catch {
            guard mine == generation else { return }
            fail(Self.describe(error, step: "speech to text"))
        }
    }

    /// Every way out: the microphone and her voice stop, and what was said stays on the screen
    func leave() {
        guard talking else { return }
        generation += 1
        recorder.stop("studio leave")
        voice.stop()
        AudioSession.deactivate()
        phase = .finished
        status = "stopped"
    }

    private func herTurn() async {
        let mine = generation
        phase = .thinking
        status = "waiting for Claude"
        let asked = Date()
        let text: String
        do {
            let reply = try await api.studioTurn(cityId: city.id, placeId: place.id, prompt: prompt, lines: lines)
            guard mine == generation else { return }
            text = reply.text
            model = reply.model
        } catch {
            guard mine == generation else { return }
            fail(Self.describe(error, step: "Claude"))
            return
        }
        let wrote = Date().timeIntervalSince(asked)
        lines.append(.init(who: "character", text: text))
        transcript.append(.init(who: .character, text: text, at: Date()))
        phase = .speaking
        status = String(format: "Claude answered in %.1f s; fetching her voice", wrote)
        var note = String(format: "Claude %.1f s", wrote)
        do {
            // /v1/speak takes a line of limited length; a long one is spoken in pieces at sentence ends
            for piece in Self.pieces(of: text) {
                let fetching = Date()
                let audio = try await api.speak(text: piece, characterId: character.id, speed: Self.speed)
                guard mine == generation else { return }
                note += String(format: " · voice %.1f s", Date().timeIntervalSince(fetching))
                status = note
                try await voice.play(audio)
                guard mine == generation else { return }
            }
        } catch {
            guard mine == generation else { return }
            // Her line is on the screen; the conversation goes on without the sound of it
            note += " · NOT SPOKEN: \(Self.describe(error, step: "her voice"))"
        }
        listen(note: note)
    }

    private func listen(note: String) {
        do {
            try recorder.start { _, _ in }
            phase = .listening
            status = "\(note) · microphone open: say your line, then Send"
        } catch {
            fail("The microphone did not open: \(error.localizedDescription)")
        }
    }

    private func fail(_ message: String) {
        generation += 1
        recorder.stop("studio failed")
        voice.stop()
        AudioSession.deactivate()
        phase = .failed(message)
        status = "failed"
    }

    /// The server's own words, code, status and request id for a refusal, or the phone's description, with the step it happened in
    nonisolated static func describe(_ error: Error, step: String) -> String {
        if let refused = error as? APIError {
            return "\(step): \(refused.code.rawValue) (HTTP \(refused.status)): \(refused.message)\(refused.requestId.map { " [\($0)]" } ?? "")"
        }
        return "\(step): \(error.localizedDescription)"
    }

    /// The line in pieces of at most `limit` characters, broken after a sentence where it can be (/v1/speak refuses longer text)
    nonisolated static func pieces(of text: String, limit: Int = 900) -> [String] {
        var out: [String] = []
        var current = ""
        var sentence = ""
        func close() {
            let s = sentence.trimmingCharacters(in: .whitespacesAndNewlines)
            sentence = ""
            guard !s.isEmpty else { return }
            if current.isEmpty {
                current = s
            } else if current.count + 1 + s.count <= limit {
                current += " " + s
            } else {
                out.append(current)
                current = s
            }
            // One sentence longer than the limit is cut where it is
            while current.count > limit {
                out.append(String(current.prefix(limit)))
                current = String(current.dropFirst(limit))
            }
        }
        for ch in text {
            sentence.append(ch)
            if ch == "." || ch == "?" || ch == "!" || ch == "\n" { close() }
        }
        close()
        if !current.isEmpty { out.append(current) }
        return out
    }
}
