import Foundation
import FuoriCore
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Where the token lives between launches (the app uses the Keychain)
public protocol TokenStore: Sendable {
    func load() -> String?
    func save(_ token: String)
}

/// The server's /v1 API (docs/12-native-app.md). Signs in on first use and
/// sends the device token with every call. Never holds API keys: Claude,
/// Whisper and the voices are called by the server.
public actor APIClient {
    public let baseURL: URL
    private let tokens: TokenStore
    private let session: URLSession
    private var token: String?
    /// The learner's current turn, as headers on every request (TurnContext.swift)
    public nonisolated let turnContext = TurnContext()

    public init(baseURL: URL, tokens: TokenStore, session: URLSession = .shared) {
        self.baseURL = baseURL
        self.tokens = tokens
        self.session = session
        self.token = tokens.load()
    }

    /// GET /v1/content: no sign-in needed
    public func content() async throws -> Content {
        try await send(request("v1/content", timeout: Self.loadTimeout), signedIn: false)
    }

    /// The cinema shuffler's shelves (Josh, 2026-11-06, experimental); no sign-in, like content
    public func cinema() async throws -> CinemaShelves {
        try await send(request("v1/cinema", timeout: Self.loadTimeout), signedIn: false)
    }

    /// Loading a country (content, then the learner) gives up after this, so a
    /// stalled connection shows "Can't reach the server" with Try Again rather
    /// than a spinner for a minute (URLSession's default)
    static let loadTimeout: TimeInterval = 20

    public struct Me: Codable, Sendable {
        public let learnerId: String
        public let country: String
        public let visits: [String: Int]
        /// beginner, intermediate or advanced; nil until the greeter has placed them
        public let level: String?
        /// false: show onboarding. nil from servers before 2026-10-17 (no onboarding)
        public let onboarded: Bool?
        /// Whether the server saves how characters address the learner
        /// (LEARNER_ADDRESS); nil from servers before 2026-10-22, meaning off
        public let addressOn: Bool?
        /// "f" or "m" once they've chosen; nil until then
        public let addressedAs: String?
        /// false: show the welcome conversation (lib/welcome.ts); nil from servers before 2026-11-02
        public let welcomed: Bool?
    }

    /// GET /v1/me: the learner and their visit counts per place
    public func me() async throws -> Me {
        try await send(request("v1/me", timeout: Self.loadTimeout), signedIn: true)
    }

    /// What the welcome placed them at (POST /v1/onboarding/welcomed)
    public struct Welcomed: Codable, Sendable, Equatable {
        /// beginner or intermediate
        public let level: String
        public let startStep: Int
        public let name: String?
    }

    /// The welcome's last button: the server reads the answers, places them and marks the welcome done
    public func welcomed(conversationId: String) async throws -> Welcomed {
        struct Body: Encodable { let conversationId: String }
        return try await send(post("v1/onboarding/welcomed", json: Body(conversationId: conversationId)), signedIn: true)
    }

    // MARK: - Lessons

    /// Which part of a lesson a turn belongs to (lib/lesson.ts)
    public struct LessonTurn: Codable, Sendable, Equatable {
        public let stepId: String
        /// teach, practice or review
        public let part: String
        public let scene: Int?
        public let practiceIds: [String]?
        public init(stepId: String, part: String, scene: Int? = nil, practiceIds: [String]? = nil) {
            self.stepId = stepId; self.part = part; self.scene = scene; self.practiceIds = practiceIds
        }
    }

    /// Where a lesson's parts happen (POST /v1/lesson/start): Magda, then the practice scenes
    public struct LessonPlan: Codable, Sendable, Equatable {
        public struct Scene: Codable, Sendable, Equatable {
            public let city: City
            public let place: Place
            public let characterId: String
        }
        public let stepId: String
        public let title: String
        public let magda: Scene
        public let practice: [Scene]
        /// An Intermediate lesson, in the speaking mode: no answers to say back,
        /// the Intermediate end-of-turn wait (servers from 2026-11-03)
        public let speaking: Bool?
        /// A cultural lesson: one part, the teller's story, at `magda`'s scene (servers from 2026-11-04)
        public let story: Bool?
    }

    public func lessonStart(stepId: String) async throws -> LessonPlan {
        struct Body: Encodable { let stepId: String }
        return try await send(post("v1/lesson/start", json: Body(stepId: stepId)), signedIn: true)
    }

    // MARK: - Conversation

    public struct TurnReply: Codable, Sendable, Equatable {
        /// What the character says, in the language being learned
        public let line: String
        public let en: String
        /// The recorded conversation; nil when the server couldn't record it
        public let conversationId: String?
        public let promptVersion: String
        /// The welcome's last turn (lib/welcome.ts): the button replaces the mic. Nil otherwise
        public let done: Bool?
        /// The learner's next turn uses two reply buttons (/v1/replies)
        /// instead of the mic: new learners, first turns of their first
        /// conversations. Nil from a server older than that
        public let replies: Bool?
        /// How the buttons are used (lib/scaffold.ts): "tap", "read" (tap,
        /// then read it aloud) or "choose" (only one fits; choose, then read
        /// it aloud). Nil when `replies` isn't true, or from an older server
        public let stage: String?
        /// Beginner level dialogue (lib/beginner.ts): the turn in parts.
        /// `line` is all of them in order, which is what the voice says;
        /// nil for other levels and from older servers
        public var parts: [TurnPart]? = nil
        /// The welcome's opening (lib/welcome.ts): the answers are buttons to
        /// tap (masculine or feminine) and the mic stays closed. Nil otherwise
        public var tapAnswers: Bool? = nil
        /// The welcome after the tap: the end button shows beside the mic, so
        /// they can go any time. Nil otherwise
        public var canEnd: Bool? = nil
        /// A one-line Beginner 2 reply: the question that ends it, with its
        /// English; the app prints only this of the turn (Josh, 2026-11-11).
        /// Nil for other turns and from older servers
        public var question: IntroSentence? = nil
        /// This turn as the server played it, for the debug panel
        /// (Settings → Developer). Nil from servers before 2026-11-15
        public var debug: TurnDebug? = nil
        /// What played the turn, when the hidden App Tree switch asked for it: "tree" or "production".
        /// Nil when the switch is off, and from a server that doesn't know the switch
        public var engine: String? = nil
        /// Intermediate 13 (server 2026-12-03c): words of the line the learner couldn't get from English or from earlier in the
        /// visit, each with a short English; the bubble draws each after its word as the word is spoken. Nil otherwise, and from older servers
        public var glosses: [Gloss]? = nil
        /// Beginner word chips (the hidden "Word chips" switch sends `x-fuori-chips: 1`): the words of the line to pop over the
        /// portrait as the voice reaches them. Nil otherwise, and from older servers
        public var chips: [Chip]? = nil
    }

    /// A word of the line to pop over the portrait: `text` as written in the line, `word` its dictionary form (a noun with its
    /// article, a verb in the infinitive), `en` a short English that follows the form used in the line ("I prepare")
    public struct Chip: Codable, Sendable, Equatable, Hashable {
        public let text: String
        public let word: String
        public let en: String
        public init(text: String, word: String, en: String) { self.text = text; self.word = word; self.en = en }
    }

    /// A word or phrase of the line as written in it, with its English (docs/ideas/ideas.md → Glossing new words in her bubble)
    public struct Gloss: Codable, Sendable, Equatable, Hashable {
        public let text: String
        public let en: String
        public init(text: String, en: String) { self.text = text; self.en = en }
    }

    /// The App Tree switch is accurate or it's an error (Josh, 2026-11-30): with the switch on, an ordinary visit's
    /// turn that App Tree didn't play stops the visit instead of playing production unannounced. The welcome and
    /// lessons aren't App Tree's, so they play as they are
    public static func engineMismatch(_ reply: TurnReply, treeOn: Bool, ordinaryVisit: Bool) -> APIError? {
        guard treeOn, ordinaryVisit, reply.engine != "tree" else { return nil }
        let why = reply.engine == nil
            ? "App Tree is on, but the server doesn't have it."
            : "App Tree is on, but it plays only Beginner visits."
        return APIError(code: .badRequest, message: "\(why) Turn it off in Settings to play this visit.", retryable: false)
    }

    /// What the debug panel shows about a turn: the level and step it was
    /// played at, the turn type, where the visit is, and the mix
    public struct TurnDebug: Codable, Sendable, Equatable {
        public struct LevelUpCount: Codable, Sendable, Equatable {
            public let counted: Int
            public let after: Int
        }
        public let level: String
        public var step: Int? = nil
        public var setup: String? = nil
        public var shape: String? = nil
        public let turn: Int
        public var closeAt: Int? = nil
        /// The language's share of this line's words and of the visit's so far, 0 to 100
        public var share: Int? = nil
        public var visitShare: Int? = nil
        public var help: Bool? = nil
        /// On a visit's first turn only: visits counted toward the level-up offer
        public var levelUp: LevelUpCount? = nil
    }

    /// A sentence with its English: the question that ends a Beginner turn (`TurnReply.question`). Named for the
    /// intro, which used it first and was removed (the server 2026-11-15, the app after it)
    public struct IntroSentence: Codable, Sendable, Equatable, Hashable {
        public let text: String
        public let en: String
        public init(text: String, en: String) { self.text = text; self.en = en }
    }

    /// A part of a Beginner turn: English heard (not shown), or a word, the
    /// question or an answer to say back, in the language, with its English
    public struct TurnPart: Codable, Sendable, Equatable, Hashable {
        public let kind: String
        public let text: String
        public let en: String
        /// What she says in English right after it (natural, may be empty);
        /// nil from servers before 2026-10-25j
        public var gloss: String? = nil
        public var isEnglish: Bool { kind == "english" }
        public var isAnswer: Bool { kind == "answer" }
    }

    /// POST /v1/turn. Without a conversation id: the character's opening line.
    /// With one: the learner's line and the reply. The server works out the
    /// character from the ids and keeps the transcript.
    /// `speed`: what the app will ask /v1/speak for, so the server can start
    /// the voice at that speed as soon as the line is written
    public func turn(cityId: String, placeId: String, tripTo: String? = nil, conversationId: String? = nil, learnerSaid: String? = nil, speed: Double? = nil) async throws -> TurnReply {
        struct Body: Encodable { let cityId: String; let placeId: String; let tripTo: String?; let conversationId: String?; let learnerSaid: String?; let speed: Double? }
        return try await send(post("v1/turn", json: Body(cityId: cityId, placeId: placeId, tripTo: tripTo, conversationId: conversationId, learnerSaid: learnerSaid, speed: speed)), signedIn: true)
    }

    /// POST /v1/turn, streamed: `onFirst` gets the line's first sentence as
    /// soon as it's written (exactly as the line starts; its voice is already
    /// being made), while the rest is still being written; then the whole
    /// reply comes back as from `turn`. A line of one sentence, or a server
    /// that doesn't stream, gives no `onFirst`.
    /// `onFirst` also gets the first parts of a Beginner turn (nil otherwise),
    /// so they show as bubbles while they're said
    /// `welcome`: this conversation is the welcome (lib/welcome.ts); `micOff`: the mic was refused, she says once where to turn it on; `lesson`: a lesson's turn (lib/lesson.ts)
    public func turnStreamed(cityId: String, placeId: String, tripTo: String? = nil, conversationId: String? = nil, learnerSaid: String? = nil, speed: Double? = nil, welcome: Bool? = nil, micOff: Bool? = nil, lesson: LessonTurn? = nil, onFirst: @escaping @Sendable (String, [TurnPart]?) -> Void) async throws -> TurnReply {
        struct Body: Encodable { let cityId: String; let placeId: String; let tripTo: String?; let conversationId: String?; let learnerSaid: String?; let speed: Double?; let welcome: Bool?; let micOff: Bool?; let lesson: LessonTurn? }
        var req = try post("v1/turn", json: Body(cityId: cityId, placeId: placeId, tripTo: tripTo, conversationId: conversationId, learnerSaid: learnerSaid, speed: speed, welcome: welcome, micOff: micOff, lesson: lesson))
        req.setValue("application/x-ndjson", forHTTPHeaderField: "Accept")
        req.setValue("Bearer \(try await ensureToken())", forHTTPHeaderField: "Authorization")
        let requestId = ErrorCode.make()
        req.setValue(requestId, forHTTPHeaderField: "x-fuori-id")
        let (bytes, response) = try await session.bytes(for: req)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            var data = Data()
            for try await byte in bytes { data.append(byte) }
            var error = APIError.from(data: data, status: status)
            error.requestId = requestId
            if error.code == .unauthorized { token = nil }
            throw error
        }
        for try await line in bytes.lines {
            switch try TurnStreamEvent.parse(line) {
            case .first(let first, let parts): onFirst(first, parts)
            case .reply(let reply):
                if var error = Self.engineMismatch(reply, treeOn: Self.treeAsked(UserDefaults.standard), ordinaryVisit: welcome != true && lesson == nil) {
                    error.requestId = requestId
                    throw error
                }
                return reply
            case .error(var error):
                error.requestId = requestId
                throw error
            case nil: continue
            }
        }
        var error = APIError(code: .serverError, message: "The reply stopped before it finished", retryable: true, status: status)
        error.requestId = requestId
        throw error
    }

    /// One line of a streamed /v1/turn
    public enum TurnStreamEvent: Equatable, Sendable {
        case first(String, [TurnPart]?)
        case reply(TurnReply)
        case error(APIError)

        /// nil for a blank line or one this build doesn't know. A server that
        /// doesn't stream answers with the reply itself, read as `.reply`.
        public static func parse(_ line: String) throws -> TurnStreamEvent? {
            let data = Data(line.utf8)
            guard !line.trimmingCharacters(in: .whitespaces).isEmpty else { return nil }
            struct Event: Decodable { let first: String?; let parts: [TurnPart]?; let reply: TurnReply?; let error: APIError?; let status: Int? }
            let event = try JSONDecoder().decode(Event.self, from: data)
            if let first = event.first { return .first(first, event.parts) }
            if let reply = event.reply { return .reply(reply) }
            if var error = event.error {
                error.status = event.status ?? 0
                return .error(error)
            }
            if let reply = try? JSONDecoder().decode(TurnReply.self, from: data) { return .reply(reply) }
            return nil
        }
    }

    /// One of the two reply buttons while scaffolding: a whole line in the
    /// language being learned, and its English
    public struct ReplyOption: Codable, Sendable, Equatable, Hashable {
        public let line: String
        public let en: String
    }

    public struct Replies: Codable, Sendable, Equatable {
        /// The chunk both replies are built on ("Vorrei…")
        public let frame: String
        public let replies: [ReplyOption]
        /// Choose stage: which reply fits (the other answers something else)
        public let fits: Int?
        public let promptVersion: String
    }

    /// POST /v1/replies: two replies to the character's last line, for the
    /// reply buttons (docs/beginner-scaffolding.md). The server reads the
    /// conversation; the character must have spoken last. `stage` "choose"
    /// writes one reply that fits and one that doesn't.
    public func replies(cityId: String, placeId: String, tripTo: String? = nil, conversationId: String, stage: String? = nil) async throws -> Replies {
        struct Body: Encodable { let cityId: String; let placeId: String; let tripTo: String?; let conversationId: String; let stage: String? }
        return try await send(post("v1/replies", json: Body(cityId: cityId, placeId: placeId, tripTo: tripTo, conversationId: conversationId, stage: stage)), signedIn: true)
    }

    /// The Learn page for a conversation so far (docs/learn.md → The page)
    public struct LearnPage: Codable, Sendable, Equatable {
        public struct Correction: Codable, Sendable, Equatable, Hashable {
            /// What the learner said (only the part that changes)
            public let said: String
            /// One plain line in English
            public let why: String
            /// The same part said right, in the language only; the character says it
            public let right: String
        }
        public struct Thing: Codable, Sendable, Equatable, Hashable {
            public let word: String
            public let en: String
            /// Empty unless the plural is what was said
            public let plural: String
        }
        public struct Doing: Codable, Sendable, Equatable, Hashable {
            public let infinitive: String
            public let en: String
            /// The form used in the conversation, empty when it's the infinitive
            public let form: String
        }
        public struct Words: Codable, Sendable, Equatable {
            public let things: [Thing]
            public let doing: [Doing]
        }
        public let corrections: [Correction]
        public let words: Words
        public let goodToKnow: String
        public let promptVersion: String
    }

    /// The level up (lib/level-up.ts): after N conversations at the learner's
    /// step the game offers the next one; the character's last line as said,
    /// and the same line at the next step
    public struct LevelUp: Codable, Sendable, Equatable, Identifiable {
        public struct Person: Codable, Sendable, Equatable { public let id: String; public let name: String; public let role: String }
        public struct Line: Codable, Sendable, Equatable { public let line: String; public let en: String }
        public let step: Int
        public let nextStep: Int
        public let character: Person
        public let place: String
        public let city: String
        public let now: Line
        public let next: Line
        /// Who asks on the page (B42): the welcome's character; nil from a server before it
        public struct Asker: Codable, Sendable, Equatable { public let id: String; public let name: String }
        public let asker: Asker?
        /// The bar of steps: how many, the learner's, and the one a yes leads to
        public struct Bar: Codable, Sendable, Equatable { public let total: Int; public let now: Int; public let next: Int }
        public let bar: Bar?
        public var id: String { "\(character.id)-\(step)" }
    }

    /// GET /v1/level-up?conversationId=…: the offer when it's due after this
    /// conversation, with the screen's words; nil otherwise
    public func levelUp(conversationId: String) async throws -> (offer: LevelUp, words: LevelUpWords)? {
        struct Reply: Decodable { let due: Bool; let offer: LevelUp?; let words: LevelUpWords? }
        // The id as a query item, not written into the path: see `address`
        let r: Reply = try await send(request("v1/level-up", query: [URLQueryItem(name: "conversationId", value: conversationId), URLQueryItem(name: "lite", value: "1")]), signedIn: true)
        guard r.due, let offer = r.offer, let words = r.words else { return nil }
        return (offer, words)
    }

    /// POST /v1/rate: a turn rated from the debug panel ("good", "bad" or
    /// "bug"), with an optional note and what the panel showed for it
    public func rate(conversationId: String, turn: Int, rating: String, note: String?, context: [String: String]) async throws {
        struct Body: Encodable { let conversationId: String; let turn: Int; let rating: String; let note: String?; let context: [String: String] }
        struct Reply: Decodable { let ok: Bool }
        let _: Reply = try await send(post("v1/rate", json: Body(conversationId: conversationId, turn: turn, rating: rating, note: note, context: context)), signedIn: true)
    }

    /// What POST /v1/live gives for a visit spoken by Gemini Live: a short-lived token that carries the character's prompt, voice and
    /// the end_visit function, the model to name when connecting, and the first message to send (Beginner 0, 2026-12-28)
    public struct LiveSession: Decodable, Sendable {
        public let token: String
        public let model: String
        public let expiresAt: String
        public let firstTurn: String
        public let characterId: String
        /// The visit's ending (2026-12-29): production's Wind down and Close notes and its count; nil from servers before it
        public let ending: Ending?
        public struct Ending: Decodable, Sendable {
            public let windDownAfter: Int
            public let windDown: String
            public let close: String
        }
    }

    /// POST /v1/live: the token for a Live visit with the character at this place. The Gemini key stays on the server
    public func liveSession(cityId: String, placeId: String) async throws -> LiveSession {
        struct Body: Encodable { let cityId: String; let placeId: String }
        return try await send(post("v1/live", json: Body(cityId: cityId, placeId: placeId)), signedIn: true)
    }

    /// POST /v1/studio/prompt: the prompt the person at this place starts with in the Studio (Settings → the tester rows). The server answers
    /// only learners it names (STUDIO_LEARNERS); anyone else gets not_found
    public func studioPrompt(cityId: String, placeId: String) async throws -> String {
        struct Body: Encodable { let cityId: String; let placeId: String }
        struct Reply: Decodable { let prompt: String }
        let reply: Reply = try await send(post("v1/studio/prompt", json: Body(cityId: cityId, placeId: placeId)), signedIn: true)
        return reply.prompt
    }

    /// POST /v1/studio/live: a Live session whose prompt is this text, with the voice of the person at this place. No ending notes, and
    /// nothing is saved
    public func studioLiveSession(cityId: String, placeId: String, prompt: String) async throws -> LiveSession {
        struct Body: Encodable { let cityId: String; let placeId: String; let prompt: String }
        return try await send(post("v1/studio/live", json: Body(cityId: cityId, placeId: placeId, prompt: prompt)), signedIn: true)
    }

    /// One side's line in a Studio conversation with Claude
    public struct StudioLine: Encodable, Sendable, Equatable {
        /// "learner" or "character"
        public let who: String
        public let text: String
        public init(who: String, text: String) {
            self.who = who
            self.text = text
        }
    }

    /// Claude's line in a Studio conversation, and the model that wrote it
    public struct StudioReply: Decodable, Sendable {
        public let text: String
        public let model: String
    }

    /// POST /v1/studio/turn: Claude's next line as the person at this place, from this prompt and the conversation so far (which starts and
    /// ends on the tester's line). Nothing is saved
    public func studioTurn(cityId: String, placeId: String, prompt: String, lines: [StudioLine]) async throws -> StudioReply {
        struct Body: Encodable { let cityId: String; let placeId: String; let prompt: String; let lines: [StudioLine] }
        return try await send(post("v1/studio/turn", json: Body(cityId: cityId, placeId: placeId, prompt: prompt, lines: lines)), signedIn: true)
    }

    /// POST /v1/live/transcript: a Live visit's transcript. `during` after each of her turns (the server offers it to the card writers, as /v1/turn
    /// does after every turn); once, without it, when the visit ends (the server saves the visit, its memory and its record, 2026-12-29)
    public func sendLiveTranscript(visitId: String, cityId: String, placeId: String, endedBy: String, seconds: Double, lines: [(who: String, text: String, at: Date)], during: Bool = false) async throws {
        struct Line: Encodable { let who: String; let text: String; let at: String }
        // Fractional seconds, so two lines in the same second keep their order
        let stamp = ISO8601DateFormatter()
        stamp.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        struct Body: Encodable { let visitId: String; let cityId: String; let placeId: String; let endedBy: String; let seconds: Double; let lines: [Line]; let during: Bool? }
        struct Reply: Decodable { let ok: Bool }
        let body = Body(visitId: visitId, cityId: cityId, placeId: placeId, endedBy: endedBy, seconds: seconds, lines: lines.map { Line(who: $0.who, text: $0.text, at: stamp.string(from: $0.at)) }, during: during ? true : nil)
        let _: Reply = try await send(post("v1/live/transcript", json: body), signedIn: true)
    }

    /// POST /v1/level-up: the learner's answer, yes or not yet; the level
    /// after it (a yes at the top of Beginner moves to Intermediate, at
    /// Intermediate to Advanced: D34, D35), nil from servers before 2026-11-14
    @discardableResult
    public func answerLevelUp(yes: Bool) async throws -> String? {
        struct Body: Encodable { let answer: String }
        struct Reply: Decodable { let step: Int; let level: String? }
        let r: Reply = try await send(post("v1/level-up", json: Body(answer: yes ? "yes" : "not-yet")), signedIn: true)
        return r.level
    }

    /// POST /v1/learn: the Learn page for this conversation so far. The server
    /// reads the conversation; the learner must have said something.
    public func learn(cityId: String, placeId: String, tripTo: String? = nil, conversationId: String) async throws -> LearnPage {
        struct Body: Encodable { let cityId: String; let placeId: String; let tripTo: String?; let conversationId: String }
        return try await send(post("v1/learn", json: Body(cityId: cityId, placeId: placeId, tripTo: tripTo, conversationId: conversationId)), signedIn: true)
    }

    /// The card on the sheet after a visit's goodbye (Learn 2.0, docs/learn-sheet-2-design.md): one
    /// shape for every kind, a headline, lines in the language with the English under each, and an
    /// optional plain line. `kind` is a free word the app never switches on.
    public struct LearnCard: Codable, Sendable, Equatable, Identifiable {
        public struct Row: Codable, Sendable, Equatable {
            public let text: String
            public let en: String
            public init(text: String, en: String) { self.text = text; self.en = en }
        }
        public let id: String
        public let kind: String
        public let headline: String
        /// A word in the language finishing the headline ("A small word: allora"), tagged with its language
        public let term: String?
        public let rows: [Row]
        public let note: String?
        /// The review card (kind "review", Intermediate and Advanced; docs/learn.md): What worked, each with
        /// the learner's own words when there are some
        public struct Worked: Codable, Sendable, Equatable {
            public let text: String
            public let quote: String?
            public init(text: String, quote: String? = nil) { self.text = text; self.quote = quote }
        }
        /// The review card's To work on: the grammar point, and the right form in the language
        public struct Work: Codable, Sendable, Equatable {
            public let problem: String
            public let example: String
            public init(problem: String, example: String) { self.problem = problem; self.example = example }
        }
        public let worked: [Worked]?
        public let work: [Work]?
        /// Beginners: one line the learner said, drawn over the card's block (the server's learn-said.md): the
        /// sheet's headline, the need the line met, one sentence on the words that do it, the line and its English
        public struct Said: Codable, Sendable, Equatable {
            public let talk: String
            public let need: String
            public let rule: String
            public let text: String
            public let en: String
            public init(talk: String, need: String, rule: String, text: String, en: String) {
                self.talk = talk; self.need = need; self.rule = rule; self.text = text; self.en = en
            }
        }
        public let said: Said?
        public var isReview: Bool { kind == "review" }
        public init(id: String, kind: String, headline: String, term: String? = nil, rows: [Row], note: String? = nil, worked: [Worked]? = nil, work: [Work]? = nil, said: Said? = nil) {
            self.id = id; self.kind = kind; self.headline = headline; self.term = term; self.rows = rows; self.note = note
            self.worked = worked; self.work = work; self.said = said
        }
    }

    /// The review card's corrections, written when the learner taps Show corrections: under each To work on
    /// line, the character's question, the learner's line as pieces (as said, struck, put in), and a note
    public struct ReviewCorrections: Codable, Sendable, Equatable {
        public struct Seg: Codable, Sendable, Equatable {
            public let text: String
            /// "same", "del" or "ins"
            public let kind: String
            public init(text: String, kind: String) { self.text = text; self.kind = kind }
        }
        public struct Fix: Codable, Sendable, Equatable {
            public let question: String
            public let segs: [Seg]
            public let note: String
            public init(question: String, segs: [Seg], note: String) { self.question = question; self.segs = segs; self.note = note }
        }
        public struct Group: Codable, Sendable, Equatable {
            public let problem: String
            public let fixes: [Fix]
            public init(problem: String, fixes: [Fix]) { self.problem = problem; self.fixes = fixes }
        }
        public let groups: [Group]
        public init(groups: [Group]) { self.groups = groups }
    }

    /// GET /v1/learn/card?conversation=…: the card for this visit if it's ready, nil when there's none
    /// (the server never waits on it)
    /// `review: false` asks for the Beginner card only (a Live visit asks for both, one after the other)
    public func learnCard(conversationId: String, review: Bool = true) async throws -> LearnCard? {
        // review=1: this build can draw the review card (older builds get none at Intermediate and Advanced)
        var items = [URLQueryItem(name: "conversation", value: conversationId)]
        if review { items.append(URLQueryItem(name: "review", value: "1")) }
        let data = try await sendData(request("v1/learn/card", query: items), signedIn: true)
        return data.isEmpty ? nil : try JSONDecoder().decode(LearnCard.self, from: data)
    }

    /// POST /v1/learn/card { conversationId, corrections: true }: the review card's corrections, written on this
    /// first ask (a few seconds); nil when there are none
    public func learnReviewCorrections(conversationId: String) async throws -> ReviewCorrections? {
        struct Body: Encodable { let conversationId: String; let corrections: Bool }
        let data = try await sendData(post("v1/learn/card", json: Body(conversationId: conversationId, corrections: true)), signedIn: true)
        return data.isEmpty ? nil : try JSONDecoder().decode(ReviewCorrections.self, from: data)
    }

    /// POST /v1/learn/card: the learner closed the sheet
    public func learnCardClosed(conversationId: String) async throws {
        struct Body: Encodable { let conversationId: String }
        _ = try await sendData(post("v1/learn/card", json: Body(conversationId: conversationId)), signedIn: true)
    }

    /// target: the language being learned; en: English; any: Whisper detects
    /// it (onboarding answers can be either)
    /// target: the learned language; en: English; any: either, detected
    /// (onboarding); turn: a conversation turn, the learned language or
    /// English for "How do I say it" (`language` is "en" or the learned code)
    public enum TranscribeMode: String, Sendable { case target, en, any, turn }

    /// What speech to text heard, and in which language (as Whisper names it)
    public struct Heard: Codable, Sendable, Equatable {
        public let text: String
        public let language: String?
        /// Mode "turn", heard as English: the same recording heard as the
        /// learned language (Whisper sometimes translates instead of
        /// transcribing). Nil otherwise, and from older servers
        public var learned: String? = nil

        /// Without the spaces Whisper leaves around the text, keeping every
        /// field (rebuilding it by hand once dropped `learned`, so say it never
        /// saw the learned-language version: 2026-10-24)
        func trimmed() -> Heard {
            Heard(text: text.trimmingCharacters(in: .whitespacesAndNewlines), language: language, learned: learned?.trimmingCharacters(in: .whitespacesAndNewlines))
        }
    }

    /// POST /v1/transcribe: the recording (m4a) to text. Empty when nothing was understood.
    public func transcribe(audio: Data, filename: String = "speech.m4a", mimeType: String = "audio/mp4", mode: TranscribeMode = .target) async throws -> String {
        try await transcribeHeard(audio: audio, filename: filename, mimeType: mimeType, mode: mode).text
    }

    /// POST /v1/transcribe, with the language it heard
    public func transcribeHeard(audio: Data, filename: String = "speech.m4a", mimeType: String = "audio/mp4", mode: TranscribeMode = .target) async throws -> Heard {
        let boundary = "fuori-\(UUID().uuidString)"
        var body = Data()
        func field(_ name: String, _ value: String) {
            body.append(Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"\(name)\"\r\n\r\n\(value)\r\n".utf8))
        }
        field("mode", mode.rawValue)
        body.append(Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"audio\"; filename=\"\(filename)\"\r\nContent-Type: \(mimeType)\r\n\r\n".utf8))
        body.append(audio)
        body.append(Data("\r\n--\(boundary)--\r\n".utf8))
        var req = request("v1/transcribe")
        // Fail soon rather than at the system's 60 s: a stalled transcription
        // froze every flashcard (and the turn) meanwhile (scan, 2026-10-29)
        req.timeoutInterval = Self.transcribeTimeout
        req.httpMethod = "POST"
        req.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")
        req.httpBody = body
        let result: Heard = try await send(req, signedIn: true)
        return result.trimmed()
    }

    // MARK: - Onboarding (docs/onboarding-design.md)

    public struct OnboardingLine: Codable, Sendable, Equatable {
        public let line: String
        public let en: String
    }

    public struct SendOff: Codable, Sendable, Equatable {
        public let line: String
        public let en: String
        public let level: String
    }

    public struct HeardName: Codable, Sendable, Equatable {
        /// Just the name ("My name is Josh" → "Josh"); nil when none was given
        public let name: String?
    }

    /// How do I say it: the line in the language to read out loud, and its English
    public struct SayItLine: Codable, Sendable, Equatable {
        /// No line to read: it was already in the language (speech to text
        /// mislabels learners' speech as English) or too unclear to tell, so
        /// it goes to the character as said. Nil from a server before 2026-10-23c
        public let sendAsSaid: Bool?
        public let line: String
        public let en: String
        /// With sendAsSaid: what goes to the character, chosen by the server (the
        /// English when they spoke English, the hearing in the language when it
        /// was the language). From Intermediate there's no line to read (Josh,
        /// 2026-11-05: "corrections bubbles are beginner only"). Nil from a
        /// server before 2026-11-05: the app picks, as before
        public var send: String? = nil
    }

    /// POST /v1/say-it: what the learner said in English on their turn → the
    /// one line in the language they read out loud, at their level
    public func sayIt(cityId: String, placeId: String, tripTo: String? = nil, conversationId: String?, heard: String, heardAsLearned: String? = nil) async throws -> SayItLine {
        struct Body: Encodable { let cityId: String; let placeId: String; let tripTo: String?; let conversationId: String?; let heard: String; let heardAsLearned: String? }
        return try await send(post("v1/say-it", json: Body(cityId: cityId, placeId: placeId, tripTo: tripTo, conversationId: conversationId, heard: heard, heardAsLearned: heardAsLearned)), signedIn: true)
    }

    /// POST /v1/onboarding/name: the name out of what speech to text heard
    public func onboardingName(heard: String) async throws -> HeardName {
        struct Body: Encodable { let heard: String }
        return try await send(post("v1/onboarding/name", json: Body(heard: heard)), signedIn: true)
    }

    /// POST /v1/onboarding/follow-up: her reaction to the first answer and one harder question
    public func onboardingFollowUp(answer: Heard) async throws -> OnboardingLine {
        struct Body: Encodable { let answer: Heard }
        return try await send(post("v1/onboarding/follow-up", json: Body(answer: answer)), signedIn: true)
    }

    /// POST /v1/onboarding/send-off: her send-off and the learner's level (stored by the server)
    public func onboardingSendOff(answers: [Heard]) async throws -> SendOff {
        struct Body: Encodable { let answers: [Heard] }
        return try await send(post("v1/onboarding/send-off", json: Body(answers: answers)), signedIn: true)
    }

    /// POST /v1/onboarding/done: the beginner path, no Claude call
    /// POST /v1/onboarding/level: the level they picked in the orientation
    /// tour; onboarding is done
    public func onboardingLevel(_ level: String) async throws {
        struct Body: Encodable { let level: String }
        _ = try await sendData(post("v1/onboarding/level", json: Body(level: level)), signedIn: true)
    }

    /// POST /v1/me/level: Settings, their level (beginner, intermediate, advanced)
    public func chooseLevel(_ level: String) async throws {
        struct Body: Encodable { let level: String }
        _ = try await sendData(post("v1/me/level", json: Body(level: level)), signedIn: true)
    }

    public func onboardingDone() async throws {
        struct Body: Encodable { let path = "beginner" }
        _ = try await sendData(post("v1/onboarding/done", json: Body()), signedIn: true)
    }

    /// POST /v1/onboarding/address: how every character addresses them ("f" or
    /// "m"), and the name for her. 404 while the server has it off
    public func onboardingAddress(addressedAs: String, name: String?) async throws {
        struct Body: Encodable { let addressedAs: String; let name: String? }
        _ = try await sendData(post("v1/onboarding/address", json: Body(addressedAs: addressedAs, name: name)), signedIn: true)
    }

    /// POST /v1/onboarding/reset: Restart onboarding (the greeter welcomes them again)
    public func onboardingReset() async throws {
        _ = try await sendData(post("v1/onboarding/reset", json: [String: String]()), signedIn: true)
    }

    /// POST /v1/speak: the character's line in their voice, as MP3. Any error
    /// means "use the phone's own voice".
    /// How long to wait for speech to text
    public static let transcribeTimeout: TimeInterval = 15

    /// How long to wait for a character's voice before the phone's voice takes over
    public static let speakTimeout: TimeInterval = 12

    public func speak(text: String, characterId: String, speed: Double) async throws -> Data {
        struct Body: Encodable { let text: String; let characterId: String; let speed: Double }
        var req = try post("v1/speak", json: Body(text: text, characterId: characterId, speed: speed))
        // Callers fall back to the phone's voice when this fails, so fail soon
        // rather than at the system's 60 s (onboarding froze on its first line,
        // Josh, 2026-10-29)
        req.timeoutInterval = Self.speakTimeout
        return try await sendData(req, signedIn: true)
    }

    /// POST /v1/conversations/{id}/end: the character writes what they remember.
    /// Throws when saving failed, so the caller can keep it and retry.
    @discardableResult
    public func endConversation(_ id: String) async throws -> String {
        struct Result: Decodable { let remembered: String }
        let result: Result = try await send(post("v1/conversations/\(id)/end", json: [String: String]()), signedIn: true)
        return result.remembered
    }

    // MARK: - Errors

    /// An error the app hit, for the server log
    public struct ErrorReport: Encodable, Sendable {
        public let id: String
        public let step: String
        public let code: String?
        public let status: Int?
        public let message: String
        public let appVersion: String?
        public let os: String
        public let context: [String: String]?

        public init(id: String, step: String, error: Error, context: [String: String]? = nil) {
            let api = error as? APIError
            self.id = id
            self.step = step
            self.code = api?.code.rawValue
            self.status = api.map(\.status)
            self.message = String((api?.message ?? String(describing: error)).prefix(2000))
            let info = Bundle.main.infoDictionary
            self.appVersion = (info?["CFBundleShortVersionString"] as? String).map { "\($0) (\(info?["CFBundleVersion"] as? String ?? "?"))" }
            self.os = ProcessInfo.processInfo.operatingSystemVersionString
            self.context = context
        }
    }

    /// POST /v1/log: send an error to the server log. Never throws; signs the
    /// report when a token exists, but never signs in for it (signing in may be
    /// what failed).
    public func report(_ report: ErrorReport) async {
        do {
            var req = try post("v1/log", json: report)
            if let token { req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
            _ = try await session.data(for: req)
        } catch {
            print("Fuori: couldn't report \(report.id): \(error)")
        }
    }

    // MARK: - Plumbing

    private func post<B: Encodable>(_ path: String, json: B) throws -> URLRequest {
        var req = request(path)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONEncoder().encode(json)
        return req
    }

    private struct Device: Codable { let learnerId: String; let token: String }

    /// POST /v1/me/start-over: Restart Fuori. The server makes a new player
    /// for this device; its token replaces the old one only once it's here,
    /// so a failure leaves the learner as they were
    public func startOver() async throws -> String {
        let device: Device = try await send(post("v1/me/start-over", json: [String: String]()), signedIn: true)
        tokens.save(device.token)
        token = device.token
        return device.learnerId
    }

    /// A conversation the learner had, for the Learn area
    public struct PastConversation: Codable, Sendable, Equatable, Identifiable, Hashable {
        public let id: String
        public let cityId: String
        public let placeId: String
        public let characterId: String
        /// ISO 8601
        public let startedAt: String
        /// How many lines the learner said
        public let lines: Int

        public init(id: String, cityId: String, placeId: String, characterId: String, startedAt: String, lines: Int) {
            self.id = id; self.cityId = cityId; self.placeId = placeId; self.characterId = characterId; self.startedAt = startedAt; self.lines = lines
        }
    }

    /// The Learn home's Lessons card: the learner's latest real mistake
    public struct LearnHome: Codable, Sendable, Equatable {
        public struct Lesson: Codable, Sendable, Equatable {
            public let conversationId: String
            public let cityId: String
            public let placeId: String
            public let characterId: String
            public let said: String
            public let better: String
            public let why: String
        }
        public let lesson: Lesson?
        /// The Learn page's History: cities, people and conversations so far
        /// (servers from 2026-11-03)
        public struct History: Codable, Sendable, Equatable {
            public let cities: Int
            public let people: Int
            public let conversations: Int
        }
        public let history: History?
        /// Lessons finished: those whose review was reached (servers from 2026-11-03)
        public let lessonsDone: [String]?
        /// The set of lessons to show: the first not yet all done (servers from 2026-11-03, sets)
        public let lessonSet: Int?
    }

    /// GET /v1/learn/home
    public func learnHome() async throws -> LearnHome {
        try await send(request("v1/learn/home"), signedIn: true)
    }

    /// GET /v1/me/conversations: this learner's conversations, newest first
    public func myConversations() async throws -> [PastConversation] {
        struct Body: Decodable { let conversations: [PastConversation] }
        let body: Body = try await send(request("v1/me/conversations"), signedIn: true)
        return body.conversations
    }

    /// Sign in once per device: POST /v1/auth/device
    private func ensureToken() async throws -> String {
        if let token { return token }
        var req = request("v1/auth/device")
        req.httpMethod = "POST"
        let device: Device = try await send(req, signedIn: false)
        tokens.save(device.token)
        token = device.token
        return device.token
    }

    /// A request's address. Anything after a "?" goes in `query`, never in `path`: `appending(path:)` percent-encodes
    /// a "?" written into the path, so "v1/level-up?conversationId=…" went out as /v1/level-up%3FconversationId=…,
    /// the server answered 404, and no level up was ever offered (2026-11-11 to 2026-11-14; docs/bugs.md B33)
    static func address(_ base: URL, _ path: String, query: [URLQueryItem] = []) -> URL {
        let url = base.appending(path: path)
        return query.isEmpty ? url : url.appending(queryItems: query)
    }

    private func request(_ path: String, query: [URLQueryItem] = [], timeout: TimeInterval? = nil) -> URLRequest {
        var req = URLRequest(url: Self.address(baseURL, path, query: query))
        if let timeout { req.timeoutInterval = timeout }
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        // Lets the server turn away builds that are too old (426, lib/app-version.ts)
        if let version = Self.appVersion { req.setValue(version, forHTTPHeaderField: "X-App-Version") }
        // A step set on the hidden stepper (Josh's override); otherwise the server uses the learner's stored step
        if let step = Self.stepHeader(UserDefaults.standard) { req.setValue(step, forHTTPHeaderField: "x-fuori-cluster") }
        // App Tree, the trial engine for Beginner visits, set on the hidden panel (lib/app-tree.ts; docs/app-tree-plan.md)
        if let engine = Self.engineHeader(UserDefaults.standard) { req.setValue(engine, forHTTPHeaderField: "x-fuori-engine") }
        // The turn's id on all its requests, and the last turn's measured wait on the next turn's (TurnContext.swift)
        for (name, value) in turnContext.headers(forPath: path) { req.setValue(value, forHTTPHeaderField: name) }
        // Word chips, the hidden test switch for Beginner (Josh, 2026-12-07)
        if UserDefaults.standard.bool(forKey: Self.wordChipsKey) { req.setValue("1", forHTTPHeaderField: Self.chipsHeader) }
        return req
    }

    /// Settings → touch and hold Version → Step: the step of scaffolding, 1–6 (docs/glossary.md → Level up)
    public static let beginnerStepKey = "settings.beginnerCluster"

    /// The step the hidden stepper sends, once it has been touched: 1 to 6. Step 1 used to send nothing, so a learner
    /// whose stored step was higher heard that step instead (B77: Josh at Step 1 got step 3 every visit); a stepper never
    /// touched still sends nothing, and the server uses the stored step
    public static func stepHeader(_ defaults: UserDefaults) -> String? {
        guard defaults.object(forKey: beginnerStepKey) != nil else { return nil }
        let step = defaults.integer(forKey: beginnerStepKey)
        return (1...6).contains(step) ? String(step) : nil
    }

    /// Settings → touch and hold Version → App Tree: Beginner visits from the trial engine beside production (the old
    /// on/off switch, read only when the Engine picker hasn't been set)
    public static let engineTreeKey = "settings.engineTree"

    /// Settings → touch and hold Version → Engine: production (""), App Tree's current prompt ("tree") or a kept one by
    /// name ("tree:30a"; lib/app-tree.ts treePromptFile), to play them side by side (Josh, 2026-11-30: "I will test
    /// production, 30a and 30c")
    public static let engineKey = "settings.engine"

    /// Settings → touch and hold Version → Word chips (Beginner): words pop over the portrait as they're spoken
    public static let wordChipsKey = "settings.wordChips"
    /// The header that asks the server for the reply's `chips`
    public static let chipsHeader = "x-fuori-chips"

    /// The x-fuori-engine header the picker sends, or nil for production
    public static func engineHeader(_ defaults: UserDefaults) -> String? {
        let engine = defaults.string(forKey: engineKey) ?? (defaults.bool(forKey: engineTreeKey) ? "tree" : "")
        return engine.isEmpty ? nil : engine
    }

    /// Whether the picker asked for a tree. Nothing chosen plays the server's default, Tree 13 (Josh, 2026-12-10), and
    /// "production" asks for the old production engine; neither is a tree the app should check came back
    public static func treeAsked(_ defaults: UserDefaults) -> Bool {
        guard let engine = engineHeader(defaults) else { return false }
        return engine != productionEngine && !engine.hasPrefix("open") && engine != liveEngine
    }
    public static let productionEngine = "production"
    /// Settings → Engine → "Live": the visit is spoken by Gemini Live and doesn't use /v1/turn at all (Beginner 0)
    public static let liveEngine = "live"

    /// The app's version (CFBundleShortVersionString); nil when not running in the app (tests)
    static let appVersion = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String

    private func send<T: Decodable>(_ request: URLRequest, signedIn: Bool) async throws -> T {
        try JSONDecoder().decode(T.self, from: try await sendData(request, signedIn: signedIn))
    }

    private func sendData(_ request: URLRequest, signedIn: Bool) async throws -> Data {
        var req = request
        if signedIn { req.setValue("Bearer \(try await ensureToken())", forHTTPHeaderField: "Authorization") }
        // The code the learner sees if this fails; the server logs it too
        let requestId = ErrorCode.make()
        req.setValue(requestId, forHTTPHeaderField: "x-fuori-id")
        let (data, response) = try await session.data(for: req)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            var error = APIError.from(data: data, status: status)
            error.requestId = requestId
            // A revoked or unknown token: forget it, so the next call signs in again
            if error.code == .unauthorized { token = nil }
            throw error
        }
        return data
    }
}
