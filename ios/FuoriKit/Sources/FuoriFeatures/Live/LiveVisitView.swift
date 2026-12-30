import SwiftUI
import FuoriCore
import FuoriDesign
import FuoriNetworking

/// Beginner 0's screen (Josh, 2026-12-28, the mock-up): the standard navigation bar, the paper band with the name, the portrait to the
/// bottom edge and the one green mic circle over it. No printed line, no answers, no Debug panel. Opening it starts the visit; leaving it
/// ends it. The circle is the same colour for the whole visit: Live takes the turns itself.
struct LiveVisitView: View {
    @State private var model: LiveVisit
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.dismiss) private var dismiss
    @Environment(AppModel.self) private var appModel
    @AppStorage(SettingsKey.debug) private var debug = false
    /// After her goodbye, as after any visit: the card if the server has one ready, or the level up when one is due, else back to the place
    @State private var card: APIClient.LearnCard?
    @State private var showingLevelUp = false
    @State private var cardHeight: CGFloat = 320
    @ScaledMetric(relativeTo: .title2) private var circleSize: CGFloat = 68

    init(model: LiveVisit) {
        _model = State(initialValue: model)
    }

    var body: some View {
        VStack(spacing: 0) {
            band
            ZStack(alignment: .bottom) {
                Portrait(url: model.character.portrait, name: model.character.name)
                    .ignoresSafeArea(edges: .bottom)
                VStack(spacing: 12) {
                    // With the Debug panel on: what the app has seen of the visit, a line (Beginner 0 is untested by ear)
                    if debug {
                        Text(model.status)
                            .font(.system(.footnote, design: .monospaced))
                            .foregroundStyle(Tokens.Colors.ink)
                            .padding(8)
                            .background(Tokens.Colors.card.opacity(0.9), in: RoundedRectangle(cornerRadius: 10))
                    }
                    if case .failed(let message) = model.phase {
                        Text(message)
                            .font(.callout)
                            .foregroundStyle(Tokens.Colors.ink)
                            .padding(12)
                            .background(Tokens.Colors.card, in: RoundedRectangle(cornerRadius: 14))
                    }
                    circle
                }
                .padding(.horizontal, Tokens.Space.gutter)
                .padding(.bottom, 8)
            }
        }
        .background(Tokens.Colors.paper)
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(Tokens.Colors.paper, for: .navigationBar)
        #endif
        .settingsToolbar()
        .task { await model.start() }
        .onAppear { KeepAwake.hold() }
        .onDisappear { model.leave(); KeepAwake.release() }
        .onChange(of: scenePhase) { _, phase in
            if phase == .background { model.backgrounded() }
        }
        // The character ended the visit (end_visit): the card or the level up if one is ready, as at any goodbye, else back to the place
        .onChange(of: model.phase) { _, phase in
            guard phase == .finished else { return }
            if model.wantsCards { Task { await showAtGoodbye() } } else { dismiss() }
        }
        // Every way out of the card goes back to the place list
        .sheet(item: $card, onDismiss: {
            model.cardClosed()
            dismiss()
        }) { card in
            Group {
                if card.isReview {
                    ReviewCardSheet(card: card, speechLanguage: model.speechLanguage, height: $cardHeight) { await model.corrections() }
                } else {
                    LearnCardSheet(card: card, speechLanguage: model.speechLanguage, height: $cardHeight)
                }
            }
            .presentationDetents([.height(cardHeight)])
            .presentationCornerRadius(22)
            .presentationDragIndicator(.visible)
        }
        // The level up, when one is due, instead of a card (the server writes no card then); the answer or a slide down goes back to the place
        .sheet(isPresented: $showingLevelUp, onDismiss: { dismiss() }) {
            if let due = appModel.levelUp, let content = appModel.content {
                let asker = content.character(due.offer.asker?.id) ?? content.character(due.offer.character.id)
                LevelUpView(offer: due.offer, words: due.words, askerName: asker?.name ?? due.offer.asker?.name ?? due.offer.character.name, portrait: asker?.portrait) { yes in
                    await appModel.answerLevelUp(yes: yes)
                    showingLevelUp = false
                }
            }
        }
    }

    /// As PersonView does at a goodbye: whichever is ready first, the card or the level up, and no longer than 1.5 s once the visit is saved;
    /// the cards were written while she said goodbye (a post after each of her turns)
    private func showAtGoodbye() async {
        enum Ready { case card(APIClient.LearnCard), levelUp, nothing }
        let ready: Ready = await withTaskGroup(of: Ready.self) { group in
            group.addTask { await model.card().map(Ready.card) ?? .nothing }
            group.addTask {
                let deadline = ContinuousClock.now + .seconds(1.5)
                while ContinuousClock.now < deadline {
                    if await appModel.levelUp != nil { return .levelUp }
                    try? await Task.sleep(for: .milliseconds(100))
                }
                return .nothing
            }
            var first: Ready = .nothing
            for await r in group {
                if case .nothing = r { continue }
                first = r
                group.cancelAll()
                break
            }
            return first
        }
        switch ready {
        case .card(let c): card = c
        case .levelUp: showingLevelUp = true
        case .nothing: dismiss()
        }
    }

    private var circle: some View {
        ZStack {
            Circle().fill(Tokens.Colors.green)
            if model.phase == .connecting {
                ProgressView().tint(Tokens.Colors.card)
            } else {
                Image(systemName: "mic.fill").font(.title).foregroundStyle(Tokens.Colors.card)
            }
        }
        .frame(width: circleSize, height: circleSize)
        .shadow(color: .black.opacity(0.18), radius: 5, y: 2)
        .accessibilityElement()
        .accessibilityLabel("Talking with \(model.character.name)")
    }

    private var band: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(model.character.name)
                .typeface(.display, Tokens.Size.personName, relativeTo: .largeTitle, weight: .bold)
                .foregroundStyle(Tokens.Colors.ink)
                .accessibilityAddTraits(.isHeader)
            Text("\(model.character.role.capitalizingFirstLetter), \(model.place.neighbourhood)")
                .typeface(.label, Tokens.Size.personRole, relativeTo: .title3)
                .foregroundStyle(Tokens.Colors.muted)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, Tokens.Space.gutter)
        .padding(.top, Tokens.Space.band / 2)
        .padding(.bottom, Tokens.Space.band)
        .background(Tokens.Colors.paper)
        .overlay(alignment: .bottom) { Divider() }
        .zIndex(1)
    }
}
