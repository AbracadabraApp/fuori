import Testing
@testable import FuoriNetworking
import FuoriCore

@Suite("Turn context: the headers that tie a turn's requests together")
struct TurnContextTests {
    @Test func noTurnNoHeaders() {
        #expect(TurnContext().headers(forPath: "v1/turn").isEmpty)
    }

    @Test func theTurnsIdGoesOnEveryRoute() {
        let context = TurnContext()
        context.begin("6530afa9-2")
        for path in ["v1/transcribe", "v1/turn", "v1/speak"] {
            #expect(context.headers(forPath: path)[TurnContext.turnHeader] == "6530afa9-2")
        }
    }

    @Test func theLastWaitGoesOnlyOnTheTurnRoute() {
        let context = TurnContext()
        context.begin("6530afa9-3")
        context.measured(TurnTrace.Wait(ms: 2380, voice: .fallback))
        let turn = context.headers(forPath: "v1/turn")
        #expect(turn[TurnContext.lastWaitHeader] == "2380")
        #expect(turn[TurnContext.lastVoiceHeader] == "fallback")
        #expect(context.headers(forPath: "v1/speak")[TurnContext.lastWaitHeader] == nil)
        #expect(context.headers(forPath: "v1/transcribe")[TurnContext.lastVoiceHeader] == nil)
    }

    @Test func endingTheVisitClearsEverything() {
        let context = TurnContext()
        context.begin("a-1")
        context.measured(TurnTrace.Wait(ms: 1, voice: .hosted))
        context.end()
        #expect(context.headers(forPath: "v1/turn").isEmpty)
    }
}
