import SwiftUI
import FuoriDesign
import FuoriNetworking

/// The review card after an Intermediate or Advanced visit (docs/learn.md → Magda's review leaves the lesson; canvas
/// "Intermediate review card", board "C: summary, one link opens all the corrections"). Notebook paper with a margin
/// line: What worked (ticks), To work on (each grammar point with the right form in red pen), then one link, Show
/// corrections, that opens every fix at once under the To work on headings: the character's question, the learner's
/// line with what goes struck and what comes in red, and a note (Josh, 2026-12-01: "just one and show all"). The
/// corrections are written by the server on the first tap (Josh: "most people will never click"), so the link shows
/// it's working meanwhile.
///
/// The mock-up rules every line; here a rule runs under each item instead, since lines ruled to the text can't stay
/// level with it at every text size. The red pen is Noteworthy, which iOS has.
/// Every way out ends on the place list, as with the learn card (PersonView dismisses itself when the sheet goes).
struct ReviewCardSheet: View {
    let card: APIClient.LearnCard
    let speechLanguage: String
    /// The card's full height, for the sheet's one detent (it grows when the corrections open)
    @Binding var height: CGFloat
    let loadCorrections: () async -> APIClient.ReviewCorrections?
    @Environment(\.dismiss) private var dismiss

    private enum Corrections: Equatable { case closed, loading, open(APIClient.ReviewCorrections), none }
    @State private var corrections: Corrections = .closed
    /// Kept once loaded, so closing and opening again doesn't ask twice
    @State private var loaded: APIClient.ReviewCorrections?

    @ScaledMetric(relativeTo: .body) private var closeSize: CGFloat = 35
    @ScaledMetric(relativeTo: .headline) private var headSize: CGFloat = 20
    @ScaledMetric(relativeTo: .caption) private var labelSize: CGFloat = 12
    @ScaledMetric(relativeTo: .subheadline) private var lineSize: CGFloat = 15
    @ScaledMetric(relativeTo: .body) private var saidSize: CGFloat = 16
    @ScaledMetric(relativeTo: .subheadline) private var questionSize: CGFloat = 14
    @ScaledMetric(relativeTo: .body) private var penSize: CGFloat = 19
    @ScaledMetric(relativeTo: .body) private var margin: CGFloat = 44

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                header
                VStack(alignment: .leading, spacing: 0) {
                    if let worked = card.worked, !worked.isEmpty {
                        label("What worked", color: Tokens.Colors.reviewBlue)
                        ForEach(Array(worked.enumerated()), id: \.offset) { _, w in
                            item(mark: "checkmark", color: Tokens.Colors.reviewBlue) { workedText(w) }
                        }
                    }
                    if let work = card.work, !work.isEmpty {
                        label("To work on", color: Tokens.Colors.reviewRed).padding(.top, 14)
                        ForEach(Array(work.enumerated()), id: \.offset) { _, w in
                            item(mark: "arrow.right", color: Tokens.Colors.reviewRed) {
                                Text(run(w.problem + ": ", font: .system(size: lineSize), color: Tokens.Colors.text, language: false)
                                    + run(w.example, font: pen, color: Tokens.Colors.reviewRed))
                            }
                        }
                        link
                        if case .open(let c) = corrections { correctionsList(c) }
                        if corrections == .none {
                            Text("No corrections to show.")
                                .font(.system(size: lineSize))
                                .foregroundStyle(Tokens.Colors.muted)
                                .padding(.leading, margin)
                                .padding(.bottom, 12)
                        }
                    }
                }
                .background(alignment: .leading) {
                    // The notebook's margin line
                    Rectangle().fill(Tokens.Colors.reviewMargin).frame(width: 1.5).padding(.leading, margin - 10).accessibilityHidden(true)
                }
            }
            .padding(.bottom, 8)
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height = $0 }
        }
        .scrollBounceBehavior(.basedOnSize)
        .background(Tokens.Colors.reviewPaper)
    }

    private var pen: Font { .custom("Noteworthy-Bold", size: penSize, relativeTo: .body) }

    private var header: some View {
        HStack(alignment: .center, spacing: 12) {
            Text(card.headline)
                .font(.system(size: headSize, weight: .bold))
                .foregroundStyle(Tokens.Colors.ink)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)
            Spacer(minLength: 0)
            Button { dismiss() } label: {
                Image(systemName: "xmark")
                    .font(.system(size: closeSize * 0.42, weight: .semibold))
                    .foregroundStyle(Tokens.Colors.text)
                    .frame(width: closeSize, height: closeSize)
                    .background(Tokens.Colors.learnCard, in: Circle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Close")
        }
        .padding(.horizontal, Tokens.Space.gutter)
        .padding(.top, 18)
        .padding(.bottom, 10)
    }

    private func label(_ text: String, color: Color) -> some View {
        Text(text.uppercased())
            .font(.system(size: labelSize, weight: .bold))
            .tracking(0.7)
            .foregroundStyle(color)
            .padding(.leading, margin)
            .padding(.top, 6)
            .padding(.bottom, 4)
            .accessibilityAddTraits(.isHeader)
    }

    /// A line of the summary: its mark in the margin, a rule under it
    private func item(mark: String, color: Color, @ViewBuilder content: () -> Text) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 0) {
            Image(systemName: mark)
                .font(.system(size: lineSize * 0.85, weight: .bold))
                .foregroundStyle(color)
                .frame(width: margin, alignment: .center)
                .accessibilityHidden(true)
            content()
                .fixedSize(horizontal: false, vertical: true)
                .padding(.trailing, Tokens.Space.gutter)
            Spacer(minLength: 0)
        }
        .padding(.vertical, 6)
        .overlay(alignment: .bottom) { rule }
        .accessibilityElement(children: .combine)
    }

    private var rule: some View {
        Rectangle().fill(Tokens.Colors.reviewRule).frame(height: 1).accessibilityHidden(true)
    }

    private func workedText(_ w: APIClient.LearnCard.Worked) -> Text {
        var text = run(w.text, font: .system(size: lineSize), color: Tokens.Colors.text, language: false)
        if let q = w.quote, !q.isEmpty { text += run(" ", font: .system(size: lineSize), color: Tokens.Colors.text, language: false) + run(q, font: .system(size: lineSize, weight: .semibold), color: Tokens.Colors.ink) }
        return Text(text)
    }

    /// Show corrections: written by the server on the first tap, kept after
    private var link: some View {
        Button {
            switch corrections {
            case .open, .none: corrections = .closed
            case .loading: break
            case .closed:
                if let loaded { corrections = .open(loaded); return }
                corrections = .loading
                Task {
                    let c = await loadCorrections()
                    loaded = c
                    corrections = c.map { $0.groups.isEmpty ? .none : .open($0) } ?? .none
                }
            }
        } label: {
            HStack(spacing: 8) {
                Text(linkTitle).font(.system(size: saidSize, weight: .semibold))
                if corrections == .loading {
                    ProgressView().controlSize(.small)
                } else {
                    Image(systemName: isOpen ? "chevron.up" : "chevron.down").font(.system(size: lineSize * 0.8, weight: .semibold))
                }
            }
            .foregroundStyle(Tokens.Colors.reviewBlue)
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .padding(.leading, margin)
        .padding(.top, 8)
        .accessibilityValue(isOpen ? "Open" : "Closed")
    }

    private var isOpen: Bool { if case .open = corrections { true } else { false } }
    private var linkTitle: String {
        switch corrections {
        case .loading: "Marking up…"
        case .open, .none: "Hide corrections"
        case .closed: "Show corrections"
        }
    }

    private func correctionsList(_ c: APIClient.ReviewCorrections) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(c.groups.enumerated()), id: \.offset) { _, g in
                label(g.problem, color: Tokens.Colors.reviewLabel).padding(.top, 8)
                ForEach(Array(g.fixes.enumerated()), id: \.offset) { _, f in
                    VStack(alignment: .leading, spacing: 4) {
                        if !f.question.isEmpty {
                            Text(tagged(f.question))
                                .font(.system(size: questionSize))
                                .foregroundStyle(Tokens.Colors.reviewQuestion)
                        }
                        said(f.segs)
                        Text(f.note)
                            .font(.custom("Noteworthy-Light", size: penSize * 0.9, relativeTo: .subheadline))
                            .foregroundStyle(Tokens.Colors.reviewRed)
                    }
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.leading, margin)
                    .padding(.trailing, Tokens.Space.gutter)
                    .padding(.vertical, 8)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .overlay(alignment: .bottom) { rule }
                    .accessibilityElement(children: .combine)
                }
            }
        }
        .padding(.bottom, 12)
    }

    /// The learner's line: as said in ink, what goes struck through in red, what comes in red pen
    private func said(_ segs: [APIClient.ReviewCorrections.Seg]) -> Text {
        var out = AttributedString()
        for (i, s) in segs.enumerated() {
            if i > 0 { out += run(" ", font: .system(size: saidSize), color: Tokens.Colors.ink) }
            switch s.kind {
            case "del":
                var r = run(s.text, font: .system(size: saidSize), color: Tokens.Colors.ink)
                r.strikethroughStyle = Text.LineStyle(pattern: .solid, color: Tokens.Colors.reviewRed)
                out += r
            case "ins": out += run(s.text, font: pen, color: Tokens.Colors.reviewRed)
            default: out += run(s.text, font: .system(size: saidSize, weight: .semibold), color: Tokens.Colors.ink)
            }
        }
        return Text(out)
    }

    /// A styled piece of text; in the learned language unless `language` is false
    private func run(_ text: String, font: Font, color: Color, language: Bool = true) -> AttributedString {
        var s = language ? tagged(text) : AttributedString(text)
        s.font = font
        s.foregroundColor = color
        return s
    }

    /// Text in the learned language, tagged so VoiceOver reads it in that language
    private func tagged(_ text: String) -> AttributedString {
        var s = AttributedString(text)
        s.languageIdentifier = speechLanguage
        return s
    }
}
