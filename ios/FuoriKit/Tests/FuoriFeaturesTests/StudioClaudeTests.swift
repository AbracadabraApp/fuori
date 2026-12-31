import Foundation
import Testing
@testable import FuoriFeatures

/// The Studio's Claude side speaks her line through /v1/speak, which refuses text over 1000 characters: a long line goes in pieces, broken
/// after a sentence, with nothing lost
@Suite struct StudioClaudeTests {
    @Test func aShortLineIsOnePiece() {
        #expect(StudioClaude.pieces(of: "Buenos días. Good morning. ¿Cómo está? How are you?") == ["Buenos días. Good morning. ¿Cómo está? How are you?"])
    }

    @Test func anEmptyLineIsNoPieces() {
        #expect(StudioClaude.pieces(of: "  \n ").isEmpty)
    }

    @Test @MainActor func aLongLineBreaksAfterSentencesAndLosesNothing() {
        let sentences = (1...40).map { "Esta es la frase número \($0) de una respuesta muy larga." }
        let line = sentences.joined(separator: " ")
        let pieces = StudioClaude.pieces(of: line, limit: 300)
        #expect(pieces.count > 1)
        #expect(pieces.allSatisfy { $0.count <= 300 })
        #expect(pieces.allSatisfy { $0.hasSuffix(".") })
        #expect(pieces.joined(separator: " ") == line)
    }

    @Test @MainActor func oneSentenceLongerThanTheLimitIsCutAndKept() {
        let line = String(repeating: "a", count: 250)
        let pieces = StudioClaude.pieces(of: line, limit: 100)
        #expect(pieces.map(\.count) == [100, 100, 50])
        #expect(pieces.joined() == line)
    }
}
