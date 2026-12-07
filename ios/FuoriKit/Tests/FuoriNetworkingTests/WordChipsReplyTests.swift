import Foundation
import Testing
@testable import FuoriNetworking

/// The reply's `chips` (the hidden Word chips switch sends x-fuori-chips: 1); other turns and older servers send none
@Suite struct WordChipsReplyTests {
    @Test func readsChips() throws {
        let body = Data(#"{"line":"Oggi preparo un caffè.","en":"","conversationId":"c","promptVersion":"v","chips":[{"text":"preparo","word":"preparare","en":"I prepare"},{"text":"caffè","word":"il caffè","en":"the coffee"}]}"#.utf8)
        let reply = try JSONDecoder().decode(APIClient.TurnReply.self, from: body)
        #expect(reply.chips == [APIClient.Chip(text: "preparo", word: "preparare", en: "I prepare"), APIClient.Chip(text: "caffè", word: "il caffè", en: "the coffee")])
    }

    @Test func noChipsWhenTheSwitchIsOffOrTheServerIsOlder() throws {
        let body = Data(#"{"line":"Ciao!","en":"Hi!","conversationId":"c","promptVersion":"v"}"#.utf8)
        #expect(try JSONDecoder().decode(APIClient.TurnReply.self, from: body).chips == nil)
    }

    @Test func theHeaderAndKeyAreTheContract() {
        #expect(APIClient.chipsHeader == "x-fuori-chips")
        #expect(APIClient.wordChipsKey == "settings.wordChips")
    }
}
