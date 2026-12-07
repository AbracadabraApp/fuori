import SwiftUI
import FuoriCore
import FuoriDesign

/// A word chip (Beginner, behind the hidden "Word chips" switch): the word being said pops over the portrait with its English,
/// holds a moment and fades (Josh, 2026-12-07, the approved mock-up). Which chip and when is the model's (`ConversationModel.chip`,
/// `WordChips`); this only draws it. The learner hears the line and VoiceOver reads it, so the chip is hidden from VoiceOver.
struct WordChipView: View {
    let chip: ConversationModel.ShownChip?
    var speechLanguage: String? = nil
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var current: ConversationModel.ShownChip?
    @State private var opacity: Double = 0
    @State private var scale: CGFloat = 1

    var body: some View {
        Group {
            if let current {
                VStack(spacing: 2) {
                    Text(tagged(current.word))
                        .typeface(.display, Tokens.Size.chipWord, relativeTo: .title, weight: .bold)
                        .foregroundStyle(Tokens.Colors.ink)
                    Text(current.detail)
                        .typeface(.label, Tokens.Size.chipEnglish, relativeTo: .callout)
                        .foregroundStyle(Tokens.Colors.muted)
                }
                .multilineTextAlignment(.center)
                .padding(.vertical, 10)
                .padding(.horizontal, 18)
                .background(Tokens.Colors.herBubble, in: SpeechBubble<EmptyView>.shape)
                .overlay(SpeechBubble<EmptyView>.shape.strokeBorder(Tokens.Colors.herEdge, lineWidth: 1))
                .scaleEffect(scale)
                .opacity(opacity)
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
        .task(id: chip?.id) { await show(chip) }
    }

    /// Pop in, hold, fade; a new chip replaces the one on show, and none (the voice has stopped) takes it away at once
    private func show(_ chip: ConversationModel.ShownChip?) async {
        guard let chip else {
            withAnimation(.easeOut(duration: 0.15)) { opacity = 0 }
            return
        }
        current = chip
        opacity = 0
        scale = reduceMotion ? 1 : 0.6
        withAnimation(reduceMotion ? .easeOut(duration: 0.28) : .spring(duration: 0.28, bounce: 0.35)) {
            opacity = 1
            scale = 1
        }
        try? await Task.sleep(for: .seconds(chip.hold))
        guard !Task.isCancelled else { return }
        withAnimation(.easeOut(duration: WordChips.fade)) { opacity = 0 }
    }

    private func tagged(_ text: String) -> AttributedString {
        var s = AttributedString(text)
        if let speechLanguage { s.languageIdentifier = speechLanguage }
        return s
    }
}
