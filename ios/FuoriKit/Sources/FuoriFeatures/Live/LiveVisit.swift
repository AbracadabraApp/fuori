import AVFoundation
import Foundation
import Observation
import FuoriAudio
import FuoriCore
import FuoriNetworking

/// Beginner 0 (Josh, 2026-12-28): a visit spoken by Gemini Live. The server mints a short-lived token that carries the character's prompt,
/// voice and the end_visit function (POST /v1/live); this connects to Live with it, sends the first message, streams the microphone and
/// plays what comes back. No turns, no printed line, no answers: the model decides when the learner has finished and when the visit is over
/// (it calls end_visit, or the learner leaves). Nothing is saved: no memory notes, no card (the build plan leaves them out).
@MainActor @Observable
public final class LiveVisit {
    public enum Phase: Equatable { case connecting, talking, finished, failed(String) }
    public enum Who: Sendable { case character, learner }
    /// `at` is when the line's first words arrived, sent with it so the saved turns keep their real times (2026-12-30)
    public struct Line: Equatable, Sendable { public let who: Who; public var text: String; public let at: Date }

    public private(set) var phase: Phase = .connecting
    /// What was said by both sides, as text, in order; read from the transcripts Live sends. Kept in memory, not saved
    public private(set) var transcript: [Line] = []
    public let city: City
    public let place: Place
    public let character: Character
    /// The language's speech code, for the cards' spoken lines
    public let speechLanguage: String
    /// Names the visit to the server, for its cards
    public let visitId = UUID().uuidString.lowercased()

    private let api: APIClient
    /// The Studio's prompt (Settings → the tester rows): the session is started from this text, not the place's own prompt, and nothing
    /// about the conversation is sent to the server (no transcript, no cards, no memory). nil for a learner's visit
    private let studioPrompt: String?
    private var socket: URLSessionWebSocketTask?
    private var receiver: Task<Void, Never>?
    private let engine = AVAudioEngine()
    private let player = AVAudioPlayerNode()
    /// What Live sends: 24 kHz 16-bit mono PCM, played as 32-bit float
    private let playFormat = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 24_000, channels: 1, interleaved: false)!
    private var streamer: MicStreamer?
    private var closing = false
    private let startedAt = Date()
    /// end_visit was called; the visit ends once she has finished speaking
    private var endRequested = false
    private var turnDone = true
    private var scheduled = 0
    /// Bumped when playback is cut off (the learner spoke over her), so buffers from before it are not counted
    private var generation = 0
    /// What the app has seen, for the Debug panel's line: Live's events and what came of her audio (Beginner 0 is untested by ear)
    public private(set) var status = "starting"
    private var chunksIn = 0
    private var chunksPlayed = 0
    private var interruptions = 0
    private var messages = 0
    private var lastKeys = ""
    private var configChanges = 0
    private var audioInfo = ""
    private var configObserver: NSObjectProtocol?

    /// Called once the server has the visit saved, to ask it for a level up as after any visit
    private let onSaved: (@MainActor (String) -> Void)?
    /// The visit's ending, from the server: production's notes and count. Her turns so far (the opener is the first)
    private var ending: APIClient.LiveSession.Ending?
    private var herTurns = 0

    public init(city: City, place: Place, character: Character, speechLanguage: String, api: APIClient, studioPrompt: String? = nil, onSaved: (@MainActor (String) -> Void)? = nil) {
        self.onSaved = onSaved
        self.studioPrompt = studioPrompt
        self.speechLanguage = speechLanguage
        self.city = city
        self.place = place
        self.character = character
        self.api = api
    }

    // MARK: Start and end

    public func start() async {
        guard phase == .connecting, socket == nil else { return }
        guard await AudioSession.requestMicrophone() else {
            phase = .failed("The microphone is off for Fuori. Turn it on in Settings to talk.")
            return
        }
        do {
            let live: APIClient.LiveSession
            if let studioPrompt {
                live = try await api.studioLiveSession(cityId: city.id, placeId: place.id, prompt: studioPrompt)
            } else {
                live = try await api.liveSession(cityId: city.id, placeId: place.id)
            }
            ending = live.ending
            try configureAudio()
            try open(live)
        } catch {
            fail(error)
        }
    }

    /// Every way out (back button, swipe, the goodbye): stops the audio and closes the connection
    public func leave() {
        guard phase == .connecting || phase == .talking else { return }
        stop()
        phase = .finished
        sendTranscript()
    }

    /// The transcript goes to the server's log so it can be read (Josh, 2026-12-28), and, when she ended the visit, starts its cards there
    /// (2026-12-29); a failure is printed, not hidden
    private var transcriptSent: Task<Bool, Never>?

    private func sendTranscript() {
        guard studioPrompt == nil, !transcript.isEmpty else { return }
        let lines = transcript.map { (who: $0.who == .character ? "character" : "learner", text: $0.text, at: $0.at) }
        let (api, visitId, cityId, placeId) = (api, visitId, city.id, place.id)
        let (endedBy, seconds) = (endRequested ? "end_visit" : "left", Date().timeIntervalSince(startedAt))
        transcriptSent = Task { [onSaved] in
            do {
                try await api.sendLiveTranscript(visitId: visitId, cityId: cityId, placeId: placeId, endedBy: endedBy, seconds: seconds, lines: lines)
                onSaved?(visitId)
                return true
            } catch { print("Live: transcript not sent: \(error)"); return false }
        }
    }

    /// After each of her turns, what's been said so far goes to the server, which offers it to the card writers as /v1/turn does after every
    /// turn, so the cards are ready at the goodbye (2026-12-29). Nothing else happens on it; a failure is printed
    private func sendProgress() {
        guard studioPrompt == nil, transcript.contains(where: { $0.who == .learner }) else { return }
        let lines = transcript.map { (who: $0.who == .character ? "character" : "learner", text: $0.text, at: $0.at) }
        let (api, visitId, cityId, placeId, seconds) = (api, visitId, city.id, place.id, Date().timeIntervalSince(startedAt))
        Task {
            do { try await api.sendLiveTranscript(visitId: visitId, cityId: cityId, placeId: placeId, endedBy: "left", seconds: seconds, lines: lines, during: true) }
            catch { print("Live: progress not sent: \(error)") }
        }
    }

    /// Production's ending notes, after her 7th turn (Wind down) and the next (Close): put into her context without starting a turn, so
    /// her answer to the learner's next reply carries it (tested 2026-12-29: sent as text she ends unasked, sent while the learner speaks it
    /// cuts her reply off). If she hasn't ended the visit by the turn that answers the Close, the app ends it, as production's server does
    private func afterHerTurn() {
        herTurns += 1
        sendProgress()
        guard let ending, !endRequested else { return }
        if herTurns == ending.windDownAfter {
            send(["clientContent": ["turns": [["role": "user", "parts": [["text": ending.windDown]]]], "turnComplete": false]])
        } else if herTurns == ending.windDownAfter + 1 {
            send(["clientContent": ["turns": [["role": "user", "parts": [["text": ending.close]]]], "turnComplete": false]])
        } else if herTurns >= ending.windDownAfter + 2 {
            endRequested = true
            note("the app ended the visit")
        }
    }

    /// She ended the visit and the learner had spoken: the server is writing the cards
    public var wantsCards: Bool { endRequested && transcript.contains { $0.who == .learner } }

    /// The card for this visit if the server has one ready (it never waits), as after any visit: the learn card for a Beginner, the review for
    /// Intermediate and Advanced. nil on any failure; no card is no loss
    public func card() async -> APIClient.LearnCard? {
        guard let task = transcriptSent, await task.value else { return nil }
        do { return try await api.learnCard(conversationId: visitId) } catch {
            print("Live: card not fetched: \(error)")
            return nil
        }
    }

    public func cardClosed() { Task { try? await api.learnCardClosed(conversationId: visitId) } }

    public func corrections() async -> APIClient.ReviewCorrections? { try? await api.learnReviewCorrections(conversationId: visitId) }

    public func backgrounded() { leave() }

    private func note(_ text: String) {
        status = "\(text) · \(audioInfo) engine \(engine.isRunning ? "on" : "off") player \(player.isPlaying ? "on" : "off") cfg \(configChanges) · msgs \(messages) [\(lastKeys)] · in \(chunksIn) · played \(chunksPlayed) · cut \(interruptions)"
        print("Live: \(status)")
    }

    private func fail(_ error: Error) {
        guard !closing else { return }
        stop()
        // The Studio's tester is the one who has to fix it, so they get the server's own words and the request's code
        if studioPrompt != nil, let refused = error as? APIError {
            phase = .failed("\(refused.code.rawValue) (HTTP \(refused.status)): \(refused.message)\(refused.requestId.map { " [\($0)]" } ?? "")")
            return
        }
        phase = .failed("Couldn't start the visit. (\(error.localizedDescription))")
    }

    private func stop() {
        closing = true
        if let configObserver { NotificationCenter.default.removeObserver(configObserver) }
        configObserver = nil
        receiver?.cancel()
        socket?.cancel(with: .normalClosure, reason: nil)
        engine.inputNode.removeTap(onBus: 0)
        streamer = nil
        player.stop()
        engine.stop()
        AudioSession.deactivate()
    }

    // MARK: Audio

    private func configureAudio() throws {
        #if os(iOS)
        // Voice chat mode and the voice processor: it takes her voice out of the microphone, so the speaker doesn't make her cut herself off (the
        // 'cut' count in the Debug line was 5 to 7 a visit on the loud speaker without it). The first try with it played none of her audio, so the
        // engine's state and output format are shown in the Debug line, and the engine is restarted if iOS reconfigures its audio
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.defaultToSpeaker, .allowBluetoothHFP])
        try session.setActive(true)
        do {
            try engine.inputNode.setVoiceProcessingEnabled(true)
            audioInfo = "vp on"
        } catch {
            audioInfo = "vp failed"
        }
        #else
        try AudioSession.activate()
        _ = engine.inputNode
        #endif
        engine.attach(player)
        engine.connect(player, to: engine.mainMixerNode, format: playFormat)
        engine.prepare()
        try engine.start()
        let out = engine.outputNode.outputFormat(forBus: 0)
        audioInfo += " out \(Int(out.sampleRate))Hz \(out.channelCount)ch"
        configObserver = NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: .main) { [weak self] _ in
            Task { @MainActor in self?.audioConfigurationChanged() }
        }
    }

    /// iOS reconfigured the engine's audio (a route change, or the voice processor starting): the engine stops, so it is started again and her audio carries on
    private func audioConfigurationChanged() {
        guard !closing else { return }
        configChanges += 1
        if !engine.isRunning {
            engine.prepare()
            try? engine.start()
        }
        if !player.isPlaying, scheduled > 0 { player.play() }
        note("audio reconfigured")
    }

    private func startMic(task: URLSessionWebSocketTask) {
        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0,
              let streamer = MicStreamer(inputFormat: format, send: { pcm in
                  let message: [String: Any] = ["realtimeInput": ["audio": ["data": pcm.base64EncodedString(), "mimeType": "audio/pcm;rate=16000"]]]
                  guard let data = try? JSONSerialization.data(withJSONObject: message), let text = String(data: data, encoding: .utf8) else { return }
                  task.send(.string(text)) { _ in }
              })
        else {
            fail(LiveError.noMicrophone)
            return
        }
        self.streamer = streamer
        // Installed from the streamer, not here: the tap runs on the audio thread, and a closure written in this main-actor class traps there
        streamer.install(on: input, format: format)
    }

    private func play(_ pcm: Data) {
        let frames = pcm.count / 2
        guard frames > 0, let buffer = AVAudioPCMBuffer(pcmFormat: playFormat, frameCapacity: AVAudioFrameCount(frames)),
              let out = buffer.floatChannelData?[0] else { return }
        buffer.frameLength = AVAudioFrameCount(frames)
        pcm.withUnsafeBytes { raw in
            for i in 0..<frames {
                out[i] = Float(Int16(littleEndian: raw.loadUnaligned(fromByteOffset: i * 2, as: Int16.self))) / 32768
            }
        }
        scheduled += 1
        chunksIn += 1
        turnDone = false
        let gen = generation
        player.scheduleBuffer(buffer, completionCallbackType: .dataPlayedBack) { [weak self] _ in
            Task { @MainActor in self?.played(generation: gen) }
        }
        if !engine.isRunning { engine.prepare(); try? engine.start() }
        if !player.isPlaying { player.play() }
    }

    private func played(generation gen: Int) {
        guard gen == generation else { return }
        scheduled = max(0, scheduled - 1)
        chunksPlayed += 1
        endIfDone()
    }

    /// The learner spoke over her: what she had queued is dropped
    private func flushPlayback() {
        generation += 1
        interruptions += 1
        scheduled = 0
        player.stop()
        note("she was cut off")
    }

    private func endIfDone() {
        guard endRequested, turnDone, scheduled == 0 else { return }
        leave()
    }

    // MARK: The connection

    private func open(_ live: APIClient.LiveSession) throws {
        guard let url = URL(string: "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=\(live.token)") else {
            throw LiveError.badAddress
        }
        let task = URLSession.shared.webSocketTask(with: url)
        task.resume()
        socket = task
        // The token holds the prompt, the voice and the function; the phone names only the model
        send(["setup": ["model": live.model]])
        receiver = Task { [weak self] in await self?.receive(task, firstTurn: live.firstTurn) }
    }

    private func send(_ object: [String: Any]) {
        guard let socket, let data = try? JSONSerialization.data(withJSONObject: object), let text = String(data: data, encoding: .utf8) else { return }
        socket.send(.string(text)) { [weak self] error in
            if let error { Task { @MainActor in self?.fail(error) } }
        }
    }

    private func receive(_ task: URLSessionWebSocketTask, firstTurn: String) async {
        while !Task.isCancelled {
            do {
                let message = try await task.receive()
                let data: Data
                switch message {
                case .string(let s): data = Data(s.utf8)
                case .data(let d): data = d
                @unknown default: continue
                }
                guard let json = try JSONSerialization.jsonObject(with: data) as? [String: Any] else { continue }
                handle(json, task: task, firstTurn: firstTurn)
            } catch {
                if !closing { note("socket ended: \(error.localizedDescription) \(task.closeCode.rawValue) \(task.closeReason.flatMap { String(data: $0, encoding: .utf8) } ?? "")"); fail(error) }
                return
            }
        }
    }

    private func handle(_ json: [String: Any], task: URLSessionWebSocketTask, firstTurn: String) {
        messages += 1
        var keys = json.keys.sorted()
        if let content = json["serverContent"] as? [String: Any] { keys += content.keys.sorted().map { "sc." + $0 } }
        lastKeys = keys.joined(separator: ",")
        if json["setupComplete"] == nil { note("message") }
        if json["setupComplete"] != nil {
            phase = .talking
            note("connected, first message sent")
            send(["realtimeInput": ["text": firstTurn]])
            // The microphone is open from the start: Live decides when each of us is speaking
            startMic(task: task)
            return
        }
        if let content = json["serverContent"] as? [String: Any] {
            if (content["interrupted"] as? Bool) == true { flushPlayback() }
            if let turn = content["modelTurn"] as? [String: Any], let parts = turn["parts"] as? [[String: Any]] {
                for part in parts {
                    if let inline = part["inlineData"] as? [String: Any], let b64 = inline["data"] as? String, let pcm = Data(base64Encoded: b64) { play(pcm) }
                }
            }
            if let t = (content["outputTranscription"] as? [String: Any])?["text"] as? String { append(.character, t) }
            if let t = (content["inputTranscription"] as? [String: Any])?["text"] as? String { append(.learner, t) }
            if (content["turnComplete"] as? Bool) == true {
                turnDone = true
                note("her turn complete")
                afterHerTurn()
                endIfDone()
            }
        }
        if json["goAway"] != nil { note("Live says goodbye soon") }
        if let call = json["toolCall"] as? [String: Any], let calls = call["functionCalls"] as? [[String: Any]] {
            var responses: [[String: Any]] = []
            for c in calls {
                guard let name = c["name"] as? String else { continue }
                responses.append(["id": c["id"] as? String ?? "", "name": name, "response": ["result": "ok"]])
                if name == "end_visit" { endRequested = true }
            }
            send(["toolResponse": ["functionResponses": responses]])
            note("end_visit called")
            endIfDone()
        }
    }

    private func append(_ who: Who, _ text: String) {
        if let last = transcript.last, last.who == who {
            transcript[transcript.count - 1].text += text
        } else {
            transcript.append(Line(who: who, text: text, at: Date()))
        }
    }
}

enum LiveError: LocalizedError {
    case badAddress, noMicrophone
    var errorDescription: String? {
        switch self {
        case .badAddress: "bad address"
        case .noMicrophone: "no microphone"
        }
    }
}

/// The microphone as Live wants it: 16 kHz 16-bit mono, sent in pieces of about 100 ms. Runs on the audio thread
private final class MicStreamer: @unchecked Sendable {
    private let converter: AVAudioConverter
    private let target = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16_000, channels: 1, interleaved: true)!
    private var pending = Data()
    private let send: @Sendable (Data) -> Void

    init?(inputFormat: AVAudioFormat, send: @escaping @Sendable (Data) -> Void) {
        guard let converter = AVAudioConverter(from: inputFormat, to: target) else { return nil }
        self.converter = converter
        self.send = send
    }

    func install(on input: AVAudioInputNode, format: AVAudioFormat) {
        input.installTap(onBus: 0, bufferSize: 2048, format: format) { [self] buffer, _ in feed(buffer) }
    }

    func feed(_ buffer: AVAudioPCMBuffer) {
        let capacity = AVAudioFrameCount(Double(buffer.frameLength) * target.sampleRate / buffer.format.sampleRate) + 16
        guard let out = AVAudioPCMBuffer(pcmFormat: target, frameCapacity: capacity) else { return }
        var supplied = false
        var error: NSError?
        converter.convert(to: out, error: &error) { _, status in
            if supplied { status.pointee = .noDataNow; return nil }
            supplied = true
            status.pointee = .haveData
            return buffer
        }
        guard error == nil, out.frameLength > 0, let samples = out.int16ChannelData else { return }
        pending.append(Data(bytes: samples[0], count: Int(out.frameLength) * 2))
        if pending.count >= 3_200 {
            send(pending)
            pending.removeAll(keepingCapacity: true)
        }
    }
}
