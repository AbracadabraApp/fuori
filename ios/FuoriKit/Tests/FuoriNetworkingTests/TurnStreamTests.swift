import Foundation
import Testing
@testable import FuoriNetworking

/// The lines of a streamed POST /v1/turn (app/v1/turn/route.ts), read as the
/// server writes them: the first sentence, then the reply or an error. A
/// server that doesn't stream sends the reply itself.
@Suite struct TurnStreamTests {
    @Test func readsFirstSentence() throws {
        #expect(try APIClient.TurnStreamEvent.parse(#"{"first":"Hola, ¿cómo está? "}"#) == .first("Hola, ¿cómo está? ", nil))
        // An older server's intro sentence beside the first sentence is ignored (the intro was removed 2026-11-15)
        #expect(try APIClient.TurnStreamEvent.parse(#"{"first":"Buenas tardes. ","intro":{"text":"Buenas tardes.","en":"Good afternoon."}}"#) == .first("Buenas tardes. ", nil))
    }

    /// A Beginner turn's first piece carries its parts, to show as bubbles
    @Test func readsFirstWithParts() throws {
        let event = try APIClient.TurnStreamEvent.parse(#"{"first":"Welcome! Hola. hi ","parts":[{"kind":"english","text":"Welcome!","en":"","gloss":""},{"kind":"word","text":"Hola.","en":"Hello.","gloss":"hi"}]}"#)
        guard case .first(let first, let parts) = event else { Issue.record("not a first: \(String(describing: event))"); return }
        #expect(first == "Welcome! Hola. hi ")
        #expect(parts?.count == 2)
    }

    @Test func readsReply() throws {
        let event = try APIClient.TurnStreamEvent.parse(#"{"reply":{"line":"Hola, ¿cómo está? Muy bien.","en":"Hi, how are you? Very well.","conversationId":"c","promptVersion":"v","replies":false,"stage":null}}"#)
        guard case .reply(let reply) = event else { Issue.record("not a reply: \(String(describing: event))"); return }
        #expect(reply.line == "Hola, ¿cómo está? Muy bien.")
        #expect(reply.conversationId == "c")
        #expect(reply.replies == false)
    }

    @Test func readsError() throws {
        let event = try APIClient.TurnStreamEvent.parse(#"{"error":{"code":"upstream_unavailable","message":"Claude is busy or unavailable","retryable":true,"retryAfterMs":2000},"status":503}"#)
        guard case .error(let error) = event else { Issue.record("not an error: \(String(describing: event))"); return }
        #expect(error.code == .upstreamUnavailable)
        #expect(error.status == 503)
        #expect(error.retryAfterMs == 2000)
    }

    /// The App Tree switch is accurate or an error (Josh, 2026-11-30): on 11-30 a server without App Tree ignored the
    /// switch and played production, and the visit was played as if it were App Tree
    @Test func appTreeSwitchIsAccurateOrAnError() throws {
        func reply(_ engine: String?) throws -> APIClient.TurnReply {
            let field = engine.map { #","engine":"\#($0)""# } ?? ""
            return try JSONDecoder().decode(APIClient.TurnReply.self, from: Data(#"{"line":"Hola.","en":"Hi.","conversationId":"c","promptVersion":"v"\#(field)}"#.utf8))
        }
        #expect(APIClient.engineMismatch(try reply("tree"), treeOn: true, ordinaryVisit: true) == nil)
        #expect(APIClient.engineMismatch(try reply(nil), treeOn: true, ordinaryVisit: true)?.message.contains("server doesn't have it") == true)
        #expect(APIClient.engineMismatch(try reply("production"), treeOn: true, ordinaryVisit: true)?.message.contains("only Beginner") == true)
        // Off, or the welcome and lessons: whatever played is right
        #expect(APIClient.engineMismatch(try reply(nil), treeOn: false, ordinaryVisit: true) == nil)
        #expect(APIClient.engineMismatch(try reply("production"), treeOn: true, ordinaryVisit: false) == nil)
    }

    /// B77: the hidden stepper sends its step from 1 once touched (Step 1 used to send nothing, so the stored step played)
    @Test func stepperSendsEveryStep() {
        let defaults = UserDefaults(suiteName: "stepper-\(UUID())")!
        #expect(APIClient.stepHeader(defaults) == nil)
        defaults.set(1, forKey: APIClient.beginnerStepKey)
        #expect(APIClient.stepHeader(defaults) == "1")
        defaults.set(5, forKey: APIClient.beginnerStepKey)
        #expect(APIClient.stepHeader(defaults) == "5")
    }

    /// The Engine picker: production sends nothing, App Tree its prompt; the old switch still counts until the picker is set
    @Test func enginePickerSendsItsPrompt() {
        let defaults = UserDefaults(suiteName: "engine-\(UUID())")!
        #expect(APIClient.engineHeader(defaults) == nil)
        #expect(!APIClient.treeAsked(defaults))
        defaults.set(APIClient.productionEngine, forKey: APIClient.engineKey)
        #expect(APIClient.engineHeader(defaults) == "production")
        #expect(!APIClient.treeAsked(defaults))
        defaults.removeObject(forKey: APIClient.engineKey)
        defaults.set(true, forKey: APIClient.engineTreeKey)
        #expect(APIClient.engineHeader(defaults) == "tree")
        defaults.set("tree:30a", forKey: APIClient.engineKey)
        #expect(APIClient.engineHeader(defaults) == "tree:30a")
        // The open Beginner sends its level and isn't a tree, so the app doesn't expect `engine: "tree"` back
        defaults.set("open:1", forKey: APIClient.engineKey)
        #expect(APIClient.engineHeader(defaults) == "open:1")
        #expect(!APIClient.treeAsked(defaults))
        // The Live visit (Beginner 0) never calls /v1/turn, so it isn't a tree either
        defaults.set("live", forKey: APIClient.engineKey)
        #expect(APIClient.engineHeader(defaults) == APIClient.liveEngine)
        #expect(!APIClient.treeAsked(defaults))
        defaults.set("", forKey: APIClient.engineKey)
        #expect(APIClient.engineHeader(defaults) == nil)
    }

    /// An older server answers with the reply body, not a stream
    @Test func readsUnstreamedReply() throws {
        let event = try APIClient.TurnStreamEvent.parse(#"{"line":"Hola.","en":"Hi.","conversationId":"c","promptVersion":"v"}"#)
        guard case .reply(let reply) = event else { Issue.record("not a reply: \(String(describing: event))"); return }
        #expect(reply.line == "Hola.")
    }

    @Test func skipsBlankAndUnknownLines() throws {
        #expect(try APIClient.TurnStreamEvent.parse("") == nil)
        #expect(try APIClient.TurnStreamEvent.parse(#"{"later":"something new"}"#) == nil)
    }
}
