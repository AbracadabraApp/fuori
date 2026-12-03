import Testing
@testable import FuoriCore

@Suite struct GlossRunsTests {
    private let line = "Buongiorno! Entri, entri, che piove. La funicolare parte: sale da Porta Maggiore, e i vetri si appannano tutti."

    @Test func eachGlossGoesAfterItsWord() {
        let r = GlossRuns.insertions(in: line, glosses: [("sale", "goes up"), ("vetri", "windows"), ("si appannano", "fog up")])
        #expect(r.map(\.en) == ["goes up", "windows", "fog up"])
        let chars = Array(line)
        #expect(String(chars[(r[0].after - 4)..<r[0].after]) == "sale")
        #expect(String(chars[(r[1].after - 5)..<r[1].after]) == "vetri")
        #expect(String(chars[(r[2].after - 12)..<r[2].after]) == "si appannano")
    }

    @Test func aWordNotInTheLineShowsNoGloss() {
        #expect(GlossRuns.insertions(in: line, glosses: [("mortadella", "sausage")]).isEmpty)
    }

    @Test func caseAndAccentsAreIgnoredAndOrderFollowsTheLine() {
        let r = GlossRuns.insertions(in: "Che bello: il Caffè è pronto, e la Cima è lì.", glosses: [("cima", "top"), ("caffe", "coffee")])
        #expect(r.map(\.en) == ["coffee", "top"])
    }

    @Test func emptyEnglishOrTextIsLeftOut() {
        #expect(GlossRuns.insertions(in: line, glosses: [("sale", " "), ("", "x")]).isEmpty)
    }

    @Test func twoGlossesNeverShareAPlace() {
        let r = GlossRuns.insertions(in: line, glosses: [("sale", "goes up"), ("sale", "rises")])
        #expect(r.count == 1)
    }
}
