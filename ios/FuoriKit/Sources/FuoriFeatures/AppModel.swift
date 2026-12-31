import Foundation
import Observation
import FuoriCore
import FuoriNetworking
#if canImport(UIKit)
import UIKit
#endif

/// The app's state: which country (which server) the learner lives in, that
/// country's content and the learner's visits. One per app; screens read it
/// from the environment.
///
/// Each country is its own server with its own learner (one Keychain token
/// per server host), so switching country switches server: progress and the
/// people met stay with each country (docs/onboarding-design.md → Ship first).
@MainActor
@Observable
public final class AppModel {
    public enum Phase: Equatable {
        /// First launch: no country chosen yet (the country choice screen)
        case choosingCountry
        case loading
        /// The greeter, after the country is loaded, until a level is stored
        case onboarding
        /// The welcome conversation (lib/welcome.ts), until its last button
        case welcome
        case ready
        case failed(String)
        /// The server no longer accepts this build (426): only an update helps
        case tooOld(String)
    }

    /// A country the learner can live in: its server and what it shows
    public struct Country: Identifiable, Equatable, Sendable {
        public let server: URL
        public let content: Content
        public var id: String { server.absoluteString }
    }

    public private(set) var phase: Phase
    public private(set) var content: Content?
    public private(set) var visits: [String: Int] = [:]
    /// This phone's learner on the current server (shown in Settings → Developer)
    public private(set) var learnerId: String?
    /// The server in use; nil until a country is chosen
    public private(set) var server: URL?
    /// Every country's card, for the country choice and Settings (loaded from
    /// each server's /v1/content, which needs no sign-in)
    public private(set) var countries: [Country] = []
    /// Whether this server saves how characters address the learner (/v1/me addressOn)
    public private(set) var addressOn = false
    /// "f" or "m" once chosen (onboarding or Settings); nil until then
    public private(set) var addressedAs: String?
    /// beginner, intermediate or advanced, as stored on the server (the
    /// orientation tour's pick, or Settings); nil until placed
    public private(set) var level: String?
    /// A failed level change in Settings, with its code
    public private(set) var levelError: String?
    /// The greeter's screen while phase is .onboarding
    public private(set) var onboarding: OnboardingModel?
    /// The welcome conversation while phase is .welcome
    public private(set) var welcome: ConversationModel?

    private(set) var api: APIClient?
    private let servers: [URL]
    private let makeAPI: (URL) -> APIClient

    /// The chosen country's server, kept between launches
    static let countryKey = "country.server"
    /// Set from outside (-FuoriServer): no country choice at launch
    public let serverIsFixed: Bool

    /// - servers: every country's server (Info.plist FuoriCountryServers)
    /// - fixedServer: a server set from outside (the -FuoriServer launch
    ///   argument, e.g. a local server), which skips the country choice
    public init(servers: [URL], fixedServer: URL? = nil, makeAPI: @escaping (URL) -> APIClient) {
        self.servers = servers
        serverIsFixed = fixedServer != nil
        self.makeAPI = makeAPI
        let chosen = fixedServer ?? UserDefaults.standard.string(forKey: Self.countryKey).flatMap(URL.init(string:))
        if let chosen {
            server = chosen
            api = makeAPI(chosen)
            phase = .loading
        } else {
            phase = .choosingCountry
        }
    }

    /// At launch: the chosen country's content, or every country's cards for the choice
    public func start() async {
        if server == nil {
            await loadCountries()
        } else {
            // Together: the country choice shows at every launch, over this
            // country loading behind it
            async let country: Void = load()
            async let choice: Void = loadCountries()
            _ = await (country, choice)
        }
    }

    /// Every country's card. A server that doesn't answer is left out; if none
    /// does while choosing, the failure is shown with a retry.
    public func loadCountries() async {
        let clients = servers.map { ($0, makeAPI($0)) }
        let found = await withTaskGroup(of: Country?.self) { group in
            for (url, client) in clients {
                group.addTask { (try? await client.content()).map { Country(server: url, content: $0) } }
            }
            var all: [Country] = []
            for await country in group { if let country { all.append(country) } }
            return all
        }
        countries = servers.compactMap { url in found.first { $0.server == url } }
        if server == nil {
            phase = countries.isEmpty ? .failed("Can't reach the server. Check the connection and try again.") : .choosingCountry
        }
    }

    /// A country picked in Settings, applied once the sheet has finished
    /// closing (applyPendingCountry). Switching while the sheet is still on
    /// screen tore down the screen presenting it, mid-dismiss, and left the
    /// app on an endless spinner (Josh, 2026-10-16: Mexico conversation →
    /// Settings → Italy).
    public var pendingCountry: Country?

    /// Settings → Developer → Restart onboarding, applied the same way once the
    /// sheet has closed
    public var pendingRestart = false
    /// The level-up offer due after the conversation just left (lib/level-up.ts); the sheet shows it and clears it
    public var levelUp: (offer: APIClient.LevelUp, words: LevelUpWords)?
    /// A conversation is on screen (RootView sets it as the person's screen
    /// appears and goes). The offer is asked for after the last conversation
    /// is saved, which takes seconds, so it can arrive once the learner is in
    /// the next one: it then covered that conversation, which went on speaking
    /// behind it (B43; Josh, 2026-11-16: "it wasn't interstitial")
    public var conversationOpen = false
    /// The offer as an item for the sheet: none while a conversation is on
    /// screen. It waits, and shows over the place list when the learner is back
    public var levelUpItem: APIClient.LevelUp? {
        get { Self.showable(levelUp?.offer, conversationOpen: conversationOpen) }
        // Hiding the sheet for a conversation must not throw the offer away
        set { if newValue == nil, !conversationOpen { levelUp = nil } }
    }

    /// What the level-up sheet may show now: nothing over a conversation (B43)
    nonisolated static func showable<Offer>(_ offer: Offer?, conversationOpen: Bool) -> Offer? {
        conversationOpen ? nil : offer
    }

    /// Called when the settings sheet has gone: switch to the country picked in
    /// it, or go back to the start of onboarding
    public func applyPendingCountry() async {
        if pendingRestart {
            pendingRestart = false
            await restartOnboarding()
            return
        }
        guard let country = pendingCountry else { return }
        pendingCountry = nil
        await choose(country)
    }

    /// The learner picked a country (first launch, or Settings → Explore)
    public func choose(_ country: Country) async {
        UserDefaults.standard.set(country.server.absoluteString, forKey: Self.countryKey)
        guard country.server != server || content == nil else { return }
        server = country.server
        api = makeAPI(country.server)
        onboarding?.stop()
        onboarding = nil
        // Another country's welcome is another character: load() builds it again
        welcome = nil
        content = nil
        visits = [:]
        learnerId = nil
        await load()
    }

    /// The greeter's tour after the country choice: off until a better
    /// onboarding is built (Josh, 2026-10-29)
    static let greeterTour = false

    /// Onboarding done: start with the settings for the level
    /// (SettingsKey.applyDefaults; a Beginner's voices are slower, by level). The
    /// learner can change them in Settings.
    private func finishOnboarding(level: String) {
        self.level = level
        SettingsKey.applyDefaults(forLevel: level)
        if let api { Task { addressedAs = (try? await api.me())?.addressedAs ?? addressedAs } }
        onboarding = nil
        phase = .ready
    }

    /// Settings → Restart Fuori (Josh, 2026-10-23): this country starts over
    /// as a new player: the tour again, nobody remembers them, scaffolding
    /// from the start. The old player stays on the server (the server notes
    /// which one it replaced). Other countries aren't touched.
    public func restartGame() async {
        guard let api else { return }
        do {
            _ = try await api.startOver()
        } catch {
            let code = report(error, step: "restart")
            let message = (error as? APIError)?.message ?? error.localizedDescription
            phase = .failed(ErrorCode.message(message, code: code))
            return
        }
        // The level's settings come back with the new player
        onboarding?.stop()
        onboarding = nil
        content = nil
        visits = [:]
        learnerId = nil
        level = nil
        addressedAs = nil
        await load()
    }

    /// Back to the first launch, for testing onboarding (hidden: Settings →
    /// touch and hold Version). Clears this country's level on the server so
    /// the greeter welcomes them again, forgets the chosen country and shows
    /// the country choice. Each country's learner is kept (its Keychain
    /// token), so progress and the people met aren't lost.
    public func restartOnboarding() async {
        if let api {
            do {
                try await api.onboardingReset()
            } catch {
                let code = report(error, step: "onboarding reset")
                let message = (error as? APIError)?.message ?? error.localizedDescription
                phase = .failed(ErrorCode.message(message, code: code))
                return
            }
        }
        onboarding?.stop()
        onboarding = nil
        UserDefaults.standard.removeObject(forKey: Self.countryKey)
        server = nil
        api = nil
        content = nil
        visits = [:]
        learnerId = nil
        phase = .choosingCountry
        await loadCountries()
    }

    /// Load the content, then the learner's visits (signing in on first launch).
    /// A failure is shown on screen with the server's message, never swallowed.
    public func load() async {
        guard let api else {
            await loadCountries()
            return
        }
        phase = .loading
        do {
            content = try await api.content()
            let me = try await api.me()
            visits = me.visits
            learnerId = me.learnerId
            addressOn = me.addressOn == true
            addressedAs = me.addressedAs
            level = me.level
            retryPendingSaves()
            // Not placed yet in this country. The greeter's tour is switched
            // off (Josh, 2026-10-29: "short circuit the onboarding path so
            // users just go to the choose Mexico/Italy screen. We will build a
            // better one"): the learner starts as a Beginner, the server is
            // told the same way the tour's beginner path tells it, and the
            // characters ask their name. OnboardingModel stays for the next one.
            // The welcome conversation, once for everyone, players who already
            // play included (Josh, 2026-11-02; docs/onboarding-giulia.md); a
            // server without it says nothing and the older paths below apply
            if me.welcomed == false, let welcome = welcomeConversation() {
                self.welcome = welcome
                phase = .welcome
            } else if me.onboarded == false, Self.greeterTour, let content, let greeter = content.onboarding {
                onboarding = OnboardingModel(onboarding: greeter, language: content.language, api: api, askAddress: addressOn) { [weak self] level in
                    self?.finishOnboarding(level: level)
                }
                phase = .onboarding
            } else if me.onboarded == false {
                try await api.onboardingDone()
                finishOnboarding(level: "beginner")
            } else {
                phase = .ready
            }
        } catch let error as APIError where error.code == .upgradeRequired {
            phase = .tooOld(error.message)
        } catch {
            let code = report(error, step: "load")
            let message = (error as? APIError)?.message ?? error.localizedDescription
            phase = .failed(ErrorCode.message(message, code: code))
        }
    }

    /// Settings: their level (Josh, 2026-10-23: the level picked in the tour
    /// shows in Settings and changes there). Shown at once; a failure puts the
    /// old one back and is reported. The subtitles and dialect follow the
    /// level (SettingsKey.applyDefaults) and can still be changed.
    public func chooseLevel(_ choice: String) async {
        guard let api, choice != level else { return }
        let before = level
        level = choice
        levelError = nil
        do {
            try await api.chooseLevel(choice)
            SettingsKey.applyDefaults(forLevel: choice)
        } catch {
            level = before
            let code = report(error, step: "settings level")
            levelError = ErrorCode.message("Couldn't save that. Try again.", code: code)
        }
    }

    /// The level-up sheet's answer (lib/level-up.ts). A yes that moves the
    /// level (D34: the top of Beginner to Intermediate; D35: Intermediate to
    /// Advanced) changes it here as Settings does, so the next conversation
    /// and the level's defaults follow it; the sheet closes either way.
    public func answerLevelUp(yes: Bool) async {
        // Cleared whether the sheet was over the place list or over the goodbye (B63), where `levelUpItem` can't clear it
        defer { levelUp = nil }
        guard let api else { return }
        do {
            if let after = try await api.answerLevelUp(yes: yes), after != level {
                level = after
                SettingsKey.applyDefaults(forLevel: after)
            }
        } catch {
            _ = report(error, step: "level up")
        }
    }

    // MARK: - Saving conversations

    /// Conversations whose save failed, retried at the next launch. Kept per
    /// server: a conversation can only be saved by the server it happened on.
    private func pendingKey(_ server: URL?) -> String { "conversations.pendingSave.\(server?.host() ?? "none")" }
    /// Before 2026-10-16 there was one list (and one country, Italy)
    private static let legacyPendingKey = "conversations.pendingSave"

    private func pending(_ key: String) -> Set<String> { Set(UserDefaults.standard.stringArray(forKey: key) ?? []) }

    /// Saves a conversation when the learner leaves it: the character writes
    /// what they remember (POST /v1/conversations/{id}/end). Runs on after the
    /// app goes to the background for as long as iOS allows. A failed save is
    /// kept and retried at the next launch, never dropped.
    ///
    /// `on` is the server the conversation happened on: a conversation left
    /// because the learner switched country must still be saved by its own
    /// country's server, not the new one (it used to go to the new one, fail,
    /// and be retried there at every launch).
    public func save(conversationId id: String, on origin: (api: APIClient, server: URL)? = nil) {
        guard let api = origin?.api ?? api else { return }
        let conversationServer = origin?.server ?? server
        let key = pendingKey(conversationServer)
        UserDefaults.standard.set(Array(pending(key).union([id])), forKey: key)
        #if canImport(UIKit)
        let task = UIApplication.shared.beginBackgroundTask(withName: "save conversation")
        #endif
        Task {
            do {
                // B63: the offer is a few database reads (the server skips its Claude rewrite for `lite`) and doesn't
                // depend on the end call's memory and record writes, so it's asked for alongside them and shown the
                // moment it arrives, not after them. A failure is reported, not swallowed: with `try?` the offer's
                // 404 went unseen for three days (docs/bugs.md B33)
                if conversationServer == server {
                    Task {
                        do {
                            if let due = try await api.levelUp(conversationId: id) { levelUp = due }
                        } catch {
                            report(error, step: "level-up", context: ["conversationId": id], using: api)
                        }
                    }
                }
                try await api.endConversation(id)
                UserDefaults.standard.set(Array(pending(key).subtracting([id])), forKey: key)
                // Still in the same country: refresh the visit stamps
                if conversationServer == server {
                    visits = (try? await api.me().visits) ?? visits
                }
            } catch {
                // Kept in the pending list and retried at the next launch
                report(error, step: "save", context: ["conversationId": id], using: api)
            }
            #if canImport(UIKit)
            UIApplication.shared.endBackgroundTask(task)
            #endif
        }
    }

    private func retryPendingSaves() {
        let key = pendingKey(server)
        if let legacy = UserDefaults.standard.stringArray(forKey: Self.legacyPendingKey) {
            UserDefaults.standard.set(Array(pending(key).union(legacy)), forKey: key)
            UserDefaults.standard.removeObject(forKey: Self.legacyPendingKey)
        }
        for id in pending(key) { save(conversationId: id) }
    }

    /// Sends the error to the server log (/v1/log) and returns its code
    @discardableResult
    private func report(_ error: Error, step: String, context: [String: String]? = nil, using client: APIClient? = nil) -> String {
        let code = (error as? APIError)?.requestId ?? ErrorCode.make()
        guard let client = client ?? api else { return code }
        let report = APIClient.ErrorReport(id: code, step: step, error: error, context: context)
        Task { await client.report(report) }
        return code
    }

    #if DEBUG
    /// The bubble gallery (-FuoriBubbles): a conversation model for the welcome's character, never started
    func bubbleGallery() -> ConversationModel? {
        guard let content, let api, let w = content.onboarding?.welcome,
              let city = content.cities.first(where: { $0.id == w.cityId }),
              let place = city.places.first(where: { $0.id == w.placeId }),
              let character = content.character(w.characterId) else { return nil }
        let m = ConversationModel(city: city, place: place, character: character, language: content.language, api: api) { _ in }
        m.showGalleryReplies(#"[{"line":"Un caffè, per favore.","en":"A coffee, please."},{"line":"Un cappuccino, per favore.","en":"A cappuccino, please."}]"#)
        return m
    }
    #endif

    /// The welcome on the conversation screen, with its character from the city files
    private func welcomeConversation() -> ConversationModel? {
        guard let content, let api, let server, let w = content.onboarding?.welcome,
              let city = content.cities.first(where: { $0.id == w.cityId }),
              let place = city.places.first(where: { $0.id == w.placeId }),
              let character = content.character(w.characterId) else { return nil }
        return ConversationModel(city: city, place: place, character: character, language: content.language, api: api, beginner: true, welcome: true, endButton: w.go, onEnd: { [weak self] model in
            guard let id = model.conversationId else { return }
            let placed = try await api.welcomed(conversationId: id)
            model.leave()
            self?.finishWelcome(placed)
        }) { [weak self] id in
            self?.save(conversationId: id, on: (api, server))
        }
    }

    /// The welcome's button: the level it placed them at, then the city list
    private func finishWelcome(_ placed: APIClient.Welcomed) {
        level = placed.level
        SettingsKey.applyDefaults(forLevel: placed.level)
        if let api { Task { addressedAs = (try? await api.me())?.addressedAs ?? addressedAs } }
        welcome = nil
        phase = .ready
    }

    /// One part of a lesson (lib/lesson.ts) on the conversation screen, saved like any conversation
    func lessonConversation(city: City, place: Place, character: Character, lesson: APIClient.LessonTurn, speaking: Bool = false, button: Onboarding.Line, onEnd: @escaping @MainActor (ConversationModel) async throws -> Void) -> ConversationModel? {
        guard let content, let api, let server else { return nil }
        return ConversationModel(city: city, place: place, character: character, language: content.language, api: api, beginner: !speaking, lesson: lesson, endButton: button, onEnd: onEnd) { [weak self] id in
            self?.save(conversationId: id, on: (api, server))
        }
    }

    /// The city the learner just travelled to: the screens go there (RootView)
    /// and clear it with `arrived()`
    public private(set) var arrival: City?
    func arrived() { arrival = nil }

    /// Board at the station: the ticket sheet's stub ("Sali"). No conversation
    /// is open (Josh, 2026-11-11: the board leads to the ticket and the map,
    /// with no ticket seller in the way), so there is nothing to save
    func travel(to destination: City) { arrival = destination }

    /// Whether the picker asks for the visit spoken by Gemini Live (Beginner 0)
    var asksLive: Bool { UserDefaults.standard.string(forKey: APIClient.engineKey) == APIClient.liveEngine }

    func liveVisit(city: City, place: Place, character: Character) -> LiveVisit? {
        guard let api, let content else { return nil }
        return LiveVisit(city: city, place: place, character: character, speechLanguage: content.language.speechLang, api: api) { [weak self] id in
            self?.askLevelUp(conversationId: id)
        }
    }

    /// The Studio (Settings → the tester rows): a Live conversation with this person from the prompt in the Studio's window. Nothing is saved
    func studioVisit(city: City, place: Place, character: Character, prompt: String) -> LiveVisit? {
        guard let api, let content else { return nil }
        return LiveVisit(city: city, place: place, character: character, speechLanguage: content.language.speechLang, api: api, studioPrompt: prompt)
    }

    /// The Studio with Claude: the same prompt and person, by voice a turn at a time (recorded, transcribed, answered, spoken). Nothing is saved
    func studioClaude(city: City, place: Place, character: Character, prompt: String) -> StudioClaude? {
        guard let api else { return nil }
        return StudioClaude(city: city, place: place, character: character, prompt: prompt, api: api)
    }

    /// The prompt this person starts with in the Studio, from the server; nil when the app isn't signed in yet
    func studioPrompt(city: City, place: Place) async throws -> String? {
        guard let api else { return nil }
        return try await api.studioPrompt(cityId: city.id, placeId: place.id)
    }

    /// The level up for a saved Live visit, asked for as after any visit (`save`): shown at the goodbye when it's due. A failure is reported
    private func askLevelUp(conversationId id: String) {
        guard let api else { return }
        Task {
            do {
                if let due = try await api.levelUp(conversationId: id) { levelUp = due }
            } catch {
                report(error, step: "level-up", context: ["conversationId": id], using: api)
            }
        }
    }

    func conversation(city: City, place: Place, character: Character) -> ConversationModel? {
        guard let content, let api, let server else { return nil }
        // Saved by the server the conversation happened on, even after a country switch
        return ConversationModel(city: city, place: place, character: character, language: content.language, api: api, beginner: level == "beginner" || level == nil) { [weak self] id in
            self?.save(conversationId: id, on: (api, server))
        }
    }
}
