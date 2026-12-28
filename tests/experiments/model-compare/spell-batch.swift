// Reads words (one per line) on stdin, prints those the macOS Spanish dictionary doesn't know. Used by live-prompt-analyze.mjs.
import AppKit
let c = NSSpellChecker.shared
c.setLanguage("es")
while let w = readLine() {
  if c.checkSpelling(of: w, startingAt: 0).location != NSNotFound { print(w) }
}
