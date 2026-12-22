package tree_sitter_archlang_test

import (
	"testing"

	tree_sitter "github.com/tree-sitter/go-tree-sitter"
	tree_sitter_archlang "github.com/cweiske/tree-sitter-archlang-floorplans/bindings/go"
)

func TestCanLoadGrammar(t *testing.T) {
	language := tree_sitter.NewLanguage(tree_sitter_archlang.Language())
	if language == nil {
		t.Errorf("Error loading ArchLang grammar")
	}
}
