import XCTest
import SwiftTreeSitter
import TreeSitterArchlang

final class TreeSitterArchlangTests: XCTestCase {
    func testCanLoadGrammar() throws {
        let parser = Parser()
        let language = Language(language: tree_sitter_archlang())
        XCTAssertNoThrow(try parser.setLanguage(language),
                         "Error loading ArchLang grammar")
    }
}
