// swift-tools-version:5.3

import Foundation
import PackageDescription

var sources = ["src/parser.c"]
if FileManager.default.fileExists(atPath: "src/scanner.c") {
    sources.append("src/scanner.c")
}

let package = Package(
    name: "TreeSitterArchlang",
    products: [
        .library(name: "TreeSitterArchlang", targets: ["TreeSitterArchlang"]),
    ],
    dependencies: [
        .package(name: "SwiftTreeSitter", url: "https://github.com/tree-sitter/swift-tree-sitter", from: "0.9.0"),
    ],
    targets: [
        .target(
            name: "TreeSitterArchlang",
            dependencies: [],
            path: ".",
            sources: sources,
            resources: [
                .copy("queries")
            ],
            publicHeadersPath: "bindings/swift",
            cSettings: [.headerSearchPath("src")]
        ),
        .testTarget(
            name: "TreeSitterArchlangTests",
            dependencies: [
                "SwiftTreeSitter",
                "TreeSitterArchlang",
            ],
            path: "bindings/swift/TreeSitterArchlangTests"
        )
    ],
    cLanguageStandard: .c11
)
