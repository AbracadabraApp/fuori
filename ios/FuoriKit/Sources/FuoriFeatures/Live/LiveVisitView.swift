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
    @AppStorage(SettingsKey.debug) private var debug = false
    /// After her goodbye: the cards the server writes from the visit, shown one after the other over the portrait, then back to the place
    @State private var waitingForCards = false
    @State private var queue: [APIClient.LearnCard] = []
    @State private var shown: APIClient.LearnCard?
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
                    if waitingForCards {
                        Text("Writing your card…")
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
        // The character ended the visit (end_visit): her cards if the learner said something, then back to the place
        .onChange(of: model.phase) { _, phase in
            guard phase == .finished else { return }
            if model.wantsCards { Task { await showCards() } } else { dismiss() }
        }
        .sheet(item: $shown, onDismiss: {
            model.cardClosed()
            showNext()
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
    }

    private func showCards() async {
        waitingForCards = true
        queue = await model.cards()
        waitingForCards = false
        showNext()
    }

    /// The next card, or back to the place when there are no more
    private func showNext() {
        if queue.isEmpty { dismiss() } else { shown = queue.removeFirst() }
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
