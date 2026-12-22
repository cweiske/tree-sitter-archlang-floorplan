/**
 * @file ArchLang floor plan (.arch) grammar for tree-sitter
 * @author LLM <llm@example.org>
 * @license CC0-1.0
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

module.exports = grammar({
  name: "archlang",

  rules: {
    // TODO: add the actual grammar rules
    source_file: $ => "hello"
  }
});
