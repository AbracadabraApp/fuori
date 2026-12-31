import SwiftUI
import FuoriCore
import FuoriDesign
import FuoriNetworking
#if canImport(UIKit)
import UIKit
#endif

/// The Studio (Josh, 2026-12-31, from his mock-up): a tester's screen for playing a prompt by voice. Pick a city and a person, see the prompt
/// they start with, edit it, talk, and copy the model, the prompt and what was said, to paste into a chat. Reached from Settings' hidden
/// tester rows; the server answers only learners it names. Gemini Live only for now, on the app's own Live audio (LiveVisit); nothing about a
/// Studio conversation is saved. A tester's tool, so it is plain system controls with none of the game's look.
struct StudioView: View {
    @Environment(AppModel.self) private var appModel
    @Environment(\.scenePhase) private var scenePhase
    /// The last city and person chosen, kept between openings
    @AppStorage("studio.city") private var cityId = ""
    @AppStorage("studio.place") private var placeId = ""
    /// The prompt in the window, and the one the server built for this person (to show "edited" and to reset to)
    @State private var prompt = ""
    @State private var built = ""
    @State private var loading = false
    /// What went wrong, in the server's or the phone's own words, shown on the screen and copied with the rest
    @State private var problem: String?
    @State private var visit: LiveVisit?
    /// The prompt the conversation on screen was started with: the window can be edited afterwards
    @State private var ran = ""
    @State private var editing = false
    @State private var draft = ""
    @State private var copied = false
    /// A person picked while the prompt has edits: asked about before the edits are replaced
    @State private var pendingPlace: String?
    /// Whether this screen is holding the phone awake, so it lets go exactly once
    @State private var awake = false

    private var cities: [City] { (appModel.content?.cities ?? []).filter { !people(in: $0).isEmpty } }
    private func people(in city: City) -> [Place] { city.places.filter { appModel.content?.character($0.characterId) != nil } }
    private var city: City? { cities.first { $0.id == cityId } }
    private var place: Place? { city.flatMap { c in people(in: c).first { $0.id == placeId } } }
    private var character: Character? { appModel.content?.character(place?.characterId) }
    private var talking: Bool { visit.map { $0.phase == .connecting || $0.phase == .talking } ?? false }
    private var edited: Bool { !built.isEmpty && prompt != built }
    private var lines: [LiveVisit.Line] { visit?.transcript ?? [] }
    private var failure: String? {
        if case .failed(let message)? = visit?.phase { return message }
        return problem
    }

    var body: some View {
        Form {
            Section {
                Picker("City", selection: Binding(get: { cityId }, set: { pickCity($0) })) {
                    ForEach(cities) { Text($0.name).tag($0.id) }
                }
                Picker("Person", selection: Binding(get: { placeId }, set: { pickPlace($0) })) {
                    ForEach(city.map(people(in:)) ?? []) { p in
                        Text("\(appModel.content?.character(p.characterId)?.name ?? p.name) · \(p.kind.replacingOccurrences(of: "-", with: " "))").tag(p.id)
                    }
                }
                LabeledContent("Model", value: "Gemini Live")
            }
            .disabled(talking)

            Section {
                if loading {
                    ProgressView()
                } else {
                    Text(prompt.isEmpty ? "No prompt yet." : prompt)
                        .font(.system(.footnote, design: .monospaced))
                        .foregroundStyle(.secondary)
                        .lineLimit(5)
                    Button("Edit", systemImage: "square.and.pencil") { draft = prompt; editing = true }
                    Button("Add the clipboard to the end", systemImage: "text.append") { paste(replacing: false) }
                    Button("Replace with the clipboard", systemImage: "doc.on.clipboard") { paste(replacing: true) }
                    if edited { Button("Reset to this person's prompt", systemImage: "arrow.counterclockwise") { prompt = built } }
                }
            } header: {
                Text(edited ? "Prompt (edited)" : "Prompt")
            } footer: {
                Text("What is in this window when you press Talk is the whole prompt. Nothing is added.")
            }
            .disabled(talking)

            if let failure {
                Section("Problem") {
                    Label(failure, systemImage: "exclamationmark.triangle")
                        .font(.callout)
                        .textSelection(.enabled)
                }
            }

            Section {
                if lines.isEmpty {
                    Text(talking ? "Listening…" : "Press Talk and say something.")
                        .foregroundStyle(.secondary)
                }
                ForEach(Array(lines.enumerated()), id: \.offset) { item in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(item.element.who == .character ? (character?.name ?? "Her") : "You")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.secondary)
                        Text(item.element.text)
                            .font(.body)
                            .textSelection(.enabled)
                    }
                    .accessibilityElement(children: .combine)
                }
                if let visit {
                    Text(visit.status)
                        .font(.system(.caption2, design: .monospaced))
                        .foregroundStyle(.secondary)
                        .textSelection(.enabled)
                }
            } header: {
                Text("Conversation")
            }
        }
        .navigationTitle("Studio")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .safeAreaInset(edge: .bottom) { controls }
        .task { await open() }
        .onDisappear { stop(); keepAwake(false) }
        // The screen stays awake only while a conversation is running, however it ended (Stop, she ended it, it failed)
        .onChange(of: talking) { _, now in keepAwake(now) }
        .onChange(of: scenePhase) { _, phase in
            if phase == .background { stop() }
        }
        .sheet(isPresented: $editing) { editor }
        .confirmationDialog("Replace the edited prompt?", isPresented: Binding(get: { pendingPlace != nil }, set: { if !$0 { pendingPlace = nil } }), titleVisibility: .visible) {
            Button("Replace with the new person's prompt", role: .destructive) {
                if let next = pendingPlace { placeId = next; Task { await load() } }
                pendingPlace = nil
            }
            Button("Cancel", role: .cancel) { pendingPlace = nil }
        }
    }

    // MARK: Talk, Stop, Copy

    private var controls: some View {
        HStack(spacing: 12) {
            if talking {
                Button(role: .destructive) { stop() } label: {
                    Label("Stop", systemImage: "stop.fill").frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
            } else {
                Button { talk() } label: {
                    Label("Talk", systemImage: "mic.fill").frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
                .disabled(prompt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || place == nil || loading)
            }
            Button { copy() } label: {
                Label(copied ? "Copied" : "Copy", systemImage: copied ? "checkmark" : "doc.on.doc")
            }
            .buttonStyle(.bordered)
            .disabled(lines.isEmpty && failure == nil)
        }
        .controlSize(.large)
        .padding(.horizontal, Tokens.Space.gutter)
        .padding(.vertical, 10)
        .background(.bar)
    }

    private func talk() {
        guard let city, let place, let character else { return }
        guard let next = appModel.studioVisit(city: city, place: place, character: character, prompt: prompt) else {
            problem = "The app isn't signed in to the server yet."
            return
        }
        problem = nil
        copied = false
        ran = prompt
        visit = next
        Task { await next.start() }
    }

    private func keepAwake(_ on: Bool) {
        guard on != awake else { return }
        awake = on
        if on { KeepAwake.hold() } else { KeepAwake.release() }
    }

    /// Every way out (Stop, the back button, the app going to the background): the audio stops and the connection closes; what was said stays on
    /// the screen until the next Talk
    private func stop() {
        guard talking else { return }
        visit?.leave()
    }

    /// The model, who and where, the prompt as it ran, what was said, and anything that went wrong: one block of plain text to paste into a chat
    private var record: String {
        var out = ["Model: Gemini Live (Studio)"]
        if let character, let place, let city { out.append("Person: \(character.name), \(character.role) · \(place.name), \(city.name)") }
        if let host = appModel.server?.host() { out.append("Server: \(host)") }
        let text = ran.isEmpty ? prompt : ran
        out.append("")
        out.append("Prompt\(text == built ? "" : " (edited)"):")
        out.append(text)
        out.append("")
        out.append("Conversation:")
        out.append(lines.isEmpty ? "(nothing said)" : lines.map { "\($0.who == .character ? "Her" : "You"): \($0.text)" }.joined(separator: "\n\n"))
        if let failure {
            out.append("")
            out.append("Problem: \(failure)")
        }
        if let visit {
            out.append("")
            out.append("Status: \(visit.status)")
        }
        return out.joined(separator: "\n")
    }

    private func copy() {
        #if canImport(UIKit)
        UIPasteboard.general.string = record
        copied = true
        #endif
    }

    /// The clipboard into the prompt: added after what is there, a blank line between (a line or two to try on this person), or in place of
    /// all of it (a whole prompt). Josh's first try at adding lines replaced Don Chucho's whole prompt with them (2026-12-31)
    private func paste(replacing: Bool) {
        #if canImport(UIKit)
        guard let text = UIPasteboard.general.string?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { return }
        let kept = prompt.trimmingCharacters(in: .whitespacesAndNewlines)
        prompt = replacing || kept.isEmpty ? text : kept + "\n\n" + text
        #endif
    }

    // MARK: The prompt

    private var editor: some View {
        NavigationStack {
            TextEditor(text: $draft)
                .font(.system(.footnote, design: .monospaced))
                .padding(.horizontal, 8)
                .navigationTitle("Prompt")
                #if os(iOS)
                .navigationBarTitleDisplayMode(.inline)
                #endif
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Cancel") { editing = false } }
                    ToolbarItem(placement: .confirmationAction) { Button("Done") { prompt = draft; editing = false } }
                }
        }
    }

    /// On opening: the last city and person if they are still there, else the first; the prompt is loaded once
    private func open() async {
        if city == nil { cityId = cities.first?.id ?? "" }
        if place == nil { placeId = city.flatMap { people(in: $0).first?.id } ?? "" }
        if prompt.isEmpty { await load() }
    }

    private func pickCity(_ id: String) {
        guard id != cityId else { return }
        cityId = id
        let first = city.flatMap { people(in: $0).first?.id } ?? ""
        if edited { placeId = ""; pendingPlace = first } else { placeId = first; Task { await load() } }
    }

    private func pickPlace(_ id: String) {
        guard id != placeId else { return }
        if edited { pendingPlace = id } else { placeId = id; Task { await load() } }
    }

    /// The server's prompt for this person replaces what is in the window. A refusal is shown in the server's own words: not_found here
    /// usually means this learner isn't named in the server's STUDIO_LEARNERS
    private func load() async {
        guard let city, let place else { return }
        loading = true
        defer { loading = false }
        do {
            guard let text = try await appModel.studioPrompt(city: city, place: place) else {
                problem = "The app isn't signed in to the server yet."
                return
            }
            built = text
            prompt = text
            problem = nil
        } catch let refused as APIError {
            problem = "\(refused.code.rawValue) (HTTP \(refused.status)): \(refused.message)\(refused.requestId.map { " [\($0)]" } ?? "")\(refused.code == .notFound ? "\nIf this is your phone, add the Learner id shown in Settings to STUDIO_LEARNERS on the server." : "")"
        } catch {
            problem = error.localizedDescription
        }
    }
}
