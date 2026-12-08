import Testing
@testable import FuoriCore

@Suite("Turn trace: the shared turn id and the learner's measured wait")
struct TurnTraceTests {
    @Test func theIdIsTheConversationsFirstEightCharactersAndTheTurn() {
        #expect(TurnTrace.id(conversationId: "6530afa9-3d2e-4b1c-9a77-1f2e3d4c5b6a", turn: 3) == "6530afa9-3")
        #expect(TurnTrace.id(conversationId: "abc", turn: 1) == "abc-1")
    }

    @Test func beforeTheVisitHasAnIdItIsNew() {
        #expect(TurnTrace.id(conversationId: nil, turn: 0) == "new-0")
        #expect(TurnTrace.id(conversationId: "", turn: 0) == "new-0")
    }

    @Test func theWaitIsMicClosedToFirstSound() {
        var meter = TurnTrace.Meter()
        meter.closed(at: 100.0)
        let wait = meter.firstSound(at: 102.4, voice: .hosted)
        #expect(wait == TurnTrace.Wait(ms: 2400, voice: .hosted))
    }

    @Test func onlyTheFirstSoundOfATurnCounts() {
        var meter = TurnTrace.Meter()
        meter.closed(at: 10)
        #expect(meter.firstSound(at: 11, voice: .fallback)?.voice == .fallback)
        #expect(meter.firstSound(at: 15, voice: .hosted) == nil)
    }

    @Test func aSoundWithNoClosedMicIsNotATurnsWait() {
        var meter = TurnTrace.Meter()
        #expect(meter.firstSound(at: 5, voice: .hosted) == nil)
        meter.closed(at: 1)
        meter.cancel()
        #expect(meter.firstSound(at: 5, voice: .hosted) == nil)
    }

    @Test func aClockThatWentBackIsZeroNotNegative() {
        var meter = TurnTrace.Meter()
        meter.closed(at: 9)
        #expect(meter.firstSound(at: 8, voice: .hosted)?.ms == 0)
    }
}
