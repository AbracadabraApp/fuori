import Testing
@testable import FuoriCore

@Suite struct WordChipsTests {
    private let line = "Buongiorno! Oggi preparo un caffè speciale. Ecco il cornetto, è caldo. Vuoi un caffè o un cappuccino?"

    private func chips(_ items: [(String, String, String)]) -> [WordChips.Placement] {
        WordChips.placements(in: line, chips: items.map { (text: $0.0, word: $0.1, en: $0.2) })
    }

    @Test func eachChipGoesWhereItsWordEnds() {
        let p = chips([("preparo", "preparare", "I prepare"), ("cornetto", "il cornetto", "the pastry")])
        #expect(p.count == 2)
        let chars = Array(line)
        #expect(String(chars[(p[0].after - 7)..<p[0].after]) == "preparo")
        #expect(String(chars[(p[1].after - 8)..<p[1].after]) == "cornetto")
    }

    @Test func aVerbShowsTheFormUsedAndHoldsLonger() {
        let p = chips([("preparo", "preparare", "I prepare")])
        #expect(p[0].word == "preparare")
        #expect(p[0].detail == "preparo · I prepare")
        #expect(p[0].hold == WordChips.holdForm)
    }

    @Test func aNounWithItsArticleShowsJustTheEnglish() {
        let p = chips([("cornetto", "il cornetto", "the pastry")])
        #expect(p[0].detail == "the pastry")
        #expect(p[0].hold == WordChips.holdSame)
    }

    @Test func sameWordRuleNeedsNoArticleList() {
        #expect(WordChips.isSameWord("cornetto", "il cornetto"))
        #expect(WordChips.isSameWord("amico", "l'amico"))
        #expect(WordChips.isSameWord("Caffè", "caffe"))
        #expect(WordChips.isSameWord("tortilla", "la tortilla"))
        // A form that only ends the same way as part of a longer word is not the word
        #expect(!WordChips.isSameWord("rete", "la secrete"))
        #expect(!WordChips.isSameWord("preparo", "preparare"))
    }

    @Test func aWordNotInTheLineOrWithNoEnglishIsLeftOut() {
        #expect(chips([("mortadella", "la mortadella", "sausage")]).isEmpty)
        #expect(chips([("caffè", "il caffè", " ")]).isEmpty)
        #expect(chips([("", "x", "y")]).isEmpty)
    }

    @Test func caseAndAccentsAreIgnoredAndOrderFollowsTheLine() {
        let p = chips([("cappuccino", "il cappuccino", "cappuccino"), ("CAFFE", "il caffè", "coffee")])
        #expect(p.map(\.word) == ["il caffè", "il cappuccino"])
    }

    @Test func twoChipsNeverShareAPlace() {
        #expect(chips([("preparo", "preparare", "I prepare"), ("preparo", "preparare", "I make")]).count == 1)
    }

    @Test func nothingIsDueBeforeTheVoiceReachesTheWord() {
        let p = chips([("preparo", "preparare", "I prepare")])
        #expect(WordChips.due(p, shown: 0, fired: []) == nil)
        #expect(WordChips.due(p, shown: p[0].after - 1, fired: []) == nil)
    }

    @Test func aChipIsDueOnceTheVoiceReachesTheEndOfItsWord() {
        let p = chips([("preparo", "preparare", "I prepare"), ("cornetto", "il cornetto", "the pastry")])
        #expect(WordChips.due(p, shown: p[0].after, fired: [])?.word == "preparare")
        #expect(WordChips.due(p, shown: p[1].after, fired: [p[0].after])?.word == "il cornetto")
    }

    @Test func aChipIsShownOnceOnly() {
        let p = chips([("preparo", "preparare", "I prepare")])
        let fired = WordChips.reached(p, shown: p[0].after)
        #expect(WordChips.due(p, shown: p[0].after + 5, fired: fired) == nil)
    }

    @Test func ifTheVoiceJumpsPastTwoWordsTheLaterOneShowsAndTheOtherIsNotShownLate() {
        let p = chips([("preparo", "preparare", "I prepare"), ("cornetto", "il cornetto", "the pastry")])
        let due = WordChips.due(p, shown: p[1].after, fired: [])
        #expect(due?.word == "il cornetto")
        #expect(WordChips.reached(p, shown: p[1].after) == Set(p.map(\.after)))
    }

    @Test func wordsOfAnAlreadySaidFirstSentenceCountAsPassedWhenChipsArriveLate() {
        // The head is out when the reply comes with its chips: its word is passed, the rest are still ahead
        let p = chips([("preparo", "preparare", "I prepare"), ("cornetto", "il cornetto", "the pastry")])
        let fired = WordChips.reached(p, shown: 40)
        #expect(fired == [p[0].after])
        #expect(WordChips.due(p, shown: 40, fired: fired) == nil)
        #expect(WordChips.due(p, shown: p[1].after, fired: fired)?.word == "il cornetto")
    }

    @Test func aWholeLineOutShowsNothingThatWasAlreadyFired() {
        let p = chips([("preparo", "preparare", "I prepare")])
        #expect(WordChips.due(p, shown: nil, fired: Set(p.map(\.after))) == nil)
    }

    @Test func noChipsMeansNothingDue() {
        #expect(WordChips.due([], shown: 100, fired: []) == nil)
    }
}
