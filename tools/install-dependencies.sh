#!/bin/sh
# Install the Debian packages needed to generate, build and test the parser:
# - tree-sitter-cli: the tree-sitter command (generate, test, parse)
# - nodejs: tree-sitter generate evaluates grammar.js with node
# - gcc: tree-sitter test and parse compile the parser
# - make: the Makefile
set -e

apt update
apt install -y tree-sitter-cli nodejs gcc make
