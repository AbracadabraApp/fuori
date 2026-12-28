import SwiftUI
import FuoriCore
import FuoriNetworking
import FuoriDesign

/// Loading, then the city list; a failure shows the server's message and a
/// retry, and a build the server no longer accepts asks for an update.
public struct RootView: View {
    @Environment(AppModel.self) private var model
    @State private var path = NavigationPath()
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The launch picture, shared by the launch view and the country choice
    @Namespace private var art
    /// The opening moment has been held for its minimum
    @State private var launchHeld = false
    /// The learner tapped to skip the opening moment
    @State private var launchSkipped = false
    /// A country has been picked this launch (the choice shows at every launch)
    @State private var countryPicked = false

    public init() {}

    public var body: some View {
        ZStack {
            app
            if showsChoiceAtLaunch {
                CountryChoiceView(art: art) { countryPicked = true }
                    .transition(.opacity)
                    .zIndex(1)
            }
            if showsLaunch {
                LaunchView(art: art)
                    .transition(.opacity)
                    .onTapGesture { if canSkipLaunch { launchSkipped = true } }
                    .zIndex(1)
            }
        }
        .animation(reduceMotion ? .linear(duration: 0.25) : .easeInOut(duration: 0.45), value: showsLaunch)
        .animation(reduceMotion ? .linear(duration: 0.25) : .easeInOut(duration: 0.45), value: showsChoiceAtLaunch)
        .task {
            // The opening moment holds about a second (canvas "Launch screen")
            try? await Task.sleep(for: .seconds(1))
            launchHeld = true
        }
    }

    /// Paper and the picture: at least a second, longer while the country
    /// loads; a tap skips the rest once there's something to show. On first
    /// launch it gives way to the country choice, the picture moving up.
    private var showsLaunch: Bool {
        if case .choosingCountry = model.phase { return model.countries.isEmpty }
        // Every launch: the picture until the countries are in, then the choice
        if asksCountry { return model.countries.isEmpty }
        if model.phase == .loading { return true }
        return !launchHeld && !launchSkipped
    }

    /// The choice at every launch (not the first, which has its own; not
    /// with a server set from outside, or a place opened by launch argument)
    private var asksCountry: Bool {
        guard !countryPicked, !model.serverIsFixed else { return false }
        if case .choosingCountry = model.phase { return false }
        #if DEBUG
        if UserDefaults.standard.string(forKey: "FuoriOpen") != nil { return false }
        #endif
        return true
    }

    private var showsChoiceAtLaunch: Bool { asksCountry && !model.countries.isEmpty }

    private var canSkipLaunch: Bool {
        model.phase != .loading && model.phase != .choosingCountry
    }

    private var app: some View {
        NavigationStack(path: $path) {
            Group {
                switch model.phase {
                case .choosingCountry:
                    // Until the countries are in, the launch view covers this
                    if model.countries.isEmpty {
                        Tokens.Colors.paper.ignoresSafeArea()
                    } else {
                        CountryChoiceView(art: art)
                            #if os(iOS)
                            .toolbar(.hidden, for: .navigationBar)
                            #endif
                    }
                case .loading:
                    // Covered by the launch view
                    Tokens.Colors.paper.ignoresSafeArea()
                case .failed(let message):
                    ContentUnavailableView {
                        Label("Can't reach the server", systemImage: "wifi.exclamationmark")
                    } description: {
                        Text(message)
                    } actions: {
                        Button("Try Again") { Task { await model.load() } }
                            .buttonStyle(.borderedProminent)
                    }
                    .background(Tokens.Colors.paper)
                case .tooOld(let message):
                    // No retry: trying again can't help until the app is updated
                    ContentUnavailableView {
                        Label("Update the app", systemImage: "arrow.down.app")
                    } description: {
                        Text(message)
                    }
                    .background(Tokens.Colors.paper)
                case .onboarding:
                    if let onboarding = model.onboarding {
                        OnboardingView(model: onboarding)
                    }
                case .welcome:
                    // The welcome on the conversation screen; no back button (it's the first screen).
                    // Only once the country is chosen: under the choice it had already started
                    // talking (Josh, 2026-11-02)
                    if let welcome = model.welcome, !asksCountry {
                        PersonView(model: welcome)
                    } else {
                        Tokens.Colors.paper.ignoresSafeArea()
                    }
                case .ready:
                    #if DEBUG
                    if let page = UserDefaults.standard.string(forKey: "FuoriBubbles"), let gallery = model.bubbleGallery() {
                        BubbleGallery(page: page, model: gallery, language: gallery.speechLanguage)
                    }
                    #endif
                    if let content = model.content, !Self.galleryOn {
                        CityListView(content: content)
                            .navigationDestination(for: City.self) { city in
                                PlaceListView(city: city, content: content)
                            }
                            .navigationDestination(for: PersonRoute.self) { route in
                                if let person = content.character(route.place.characterId) {
                                    if model.asksLive, let live = model.liveVisit(city: route.city, place: route.place, character: person) {
                                        // Beginner 0: the visit spoken by Gemini Live, no printed line
                                        LiveVisitView(model: live)
                                            .onAppear { model.conversationOpen = true }
                                            .onDisappear { model.conversationOpen = false }
                                    } else if let conversation = model.conversation(city: route.city, place: route.place, character: person) {
                                        PersonView(model: conversation)
                                            // A level-up offer waits while this is on screen (B43)
                                            .onAppear { model.conversationOpen = true }
                                            .onDisappear { model.conversationOpen = false }
                                    }
                                }
                            }
                    }
                }
            }
        }
        .tint(Tokens.Colors.green)
        // The level up, offered over the place list after the conversation it followed (sketches/level-up/);
        // never over a conversation: an offer that arrives during one waits until it's left (B43)
        .sheet(item: Binding(get: { model.levelUpItem }, set: { model.levelUpItem = $0 })) { offer in
            if let words = model.levelUp?.words, let content = model.content {
                // Who asks: the welcome's character (the offer's asker, B42); the
                // character just talked with when a server from before it names none
                let asker = content.character(offer.asker?.id) ?? content.character(offer.character.id)
                LevelUpView(offer: offer, words: words, askerName: asker?.name ?? offer.asker?.name ?? offer.character.name, portrait: asker?.portrait) { yes in
                    await model.answerLevelUp(yes: yes)
                }
            }
        }
        .task {
            if model.content == nil { await model.start() }
            openFromLaunchArgument()
            sampleLevelUp()
        }
        // A new country (Settings → Explore) starts at its city list
        .onChange(of: model.server) { path = NavigationPath() }
        .onChange(of: model.content == nil) { _, missing in if !missing { sampleLevelUp() } }
        // Boarded at the station ("Sali" on the ticket sheet): arrive at the
        // destination's places, back leads to the cities
        .onChange(of: model.arrival) { _, city in
            guard let city else { return }
            var arrived = NavigationPath()
            arrived.append(city)
            path = arrived
            model.arrived()
        }
        // The first launch's choice counts as this launch's pick, so the
        // welcome that follows it starts at once
        .onChange(of: model.phase) { old, _ in
            if case .choosingCountry = old { countryPicked = true }
        }
    }

    /// Debug builds only: `-FuoriOpen <cityId>/<placeId>[/<tmdbId>]` opens that place (a cinema: its films, or one film) at
    /// launch, for screenshots and simulator checks without tapping.
    /// The bubble gallery replaces the city list (debug only)
    private static var galleryOn: Bool {
        #if DEBUG
        UserDefaults.standard.string(forKey: "FuoriBubbles") != nil
        #else
        false
        #endif
    }

    /// `-FuoriLevelUp YES` (Debug): the level-up sheet with a sample offer, for one look at the screen (docs/bugs.md B42)
    private func sampleLevelUp() {
        #if DEBUG
        if UserDefaults.standard.bool(forKey: "FuoriLevelUp"), let content = model.content, let words = content.language.ui.levelUp,
           let city = content.cities.first, let place = city.places.first(where: { $0.characterId != nil }), let person = content.character(place.characterId) {
            let now = #"{"line":"So the café de olla, we make it with canela and piloncillo. ¿Quieres probarlo?","en":"We make it with cinnamon and piloncillo. Do you want to try it?"}"#
            let next = #"{"line":"El café de olla lo hacemos con canela, and a little piloncillo. ¿Quieres probarlo?","en":"We make the café de olla with cinnamon, and a little piloncillo. Do you want to try it?"}"#
            // Asked by the welcome's character, as the server sends it (B42)
            let asker = content.character(content.onboarding?.welcome?.characterId) ?? person
            let data = #"{"step":1,"nextStep":2,"character":{"id":"\#(person.id)","name":"\#(person.name)","role":"\#(person.role)"},"place":"\#(place.name)","city":"\#(city.name)","now":"# + now + #","next":"# + next + #","asker":{"id":"\#(asker.id)","name":"\#(asker.name)"},"bar":{"total":6,"now":1,"next":2}}"#
            if let offer = try? JSONDecoder().decode(APIClient.LevelUp.self, from: Data(data.utf8)) { model.levelUp = (offer, words) }
        }
        #endif
    }

    private func openFromLaunchArgument() {
        #if DEBUG
        guard let target = UserDefaults.standard.string(forKey: "FuoriOpen"),
              let content = model.content else { return }
        let parts = target.split(separator: "/").map(String.init)
        guard let city = content.city(parts[0]) else { return }
        path.append(city)
        if parts.count > 1, let place = city.places.first(where: { $0.id == parts[1] }) {
            if let films = place.films, !films.isEmpty {
                // A cinema; `<cityId>/<placeId>/<tmdbId>` opens that film's videos too
                path.append(CinemaRoute(place: place))
                if parts.count > 2, let film = films.first(where: { String($0.tmdbId) == parts[2] }) { path.append(FilmRoute(film: film)) }
            } else {
                path.append(PersonRoute(city: city, place: place))
            }
        }
        #endif
    }
}
