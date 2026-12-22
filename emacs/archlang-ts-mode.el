;;; archlang-ts-mode.el --- Major mode for ArchLang floor plans using tree-sitter -*- lexical-binding: t; -*-

;; Author: LLM <llm@example.org>
;; URL: https://github.com/cweiske/tree-sitter-archlang-floorplans
;; Version: 0.1.0
;; Package-Requires: ((emacs "29.1"))
;; Keywords: languages
;; SPDX-License-Identifier: CC0-1.0

;;; Commentary:

;; Major mode for ArchLang floor plans (.arch) based on the
;; tree-sitter-archlang-floorplans grammar.
;; See https://github.com/ChanMeng666/archlang
;;
;; Features:
;; - syntax highlighting
;; - indentation of blocks and of statements continued on the next line
;; - comments with M-;
;; - imenu with components, functions, levels, zones and rooms
;; - defun navigation (C-M-a, C-M-e) and which-function over
;;   components, functions, levels and zones
;; - outline-minor-mode folding of levels, zones and components (Emacs 30+)
;;
;; Install the grammar once with:
;;
;;   M-x treesit-install-language-grammar RET archlang RET

;;; Code:

(require 'treesit)
(eval-when-compile (require 'rx))

(declare-function treesit-parser-create "treesit.c")
(declare-function treesit-node-type "treesit.c")
(declare-function treesit-node-text "treesit.c")
(declare-function treesit-node-child-by-field-name "treesit.c")
(declare-function treesit-node-parent "treesit.c")
(declare-function treesit-node-start "treesit.c")

(add-to-list
 'treesit-language-source-alist
 '(archlang "https://github.com/cweiske/tree-sitter-archlang-floorplans")
 t)

(defgroup archlang-ts nil
  "Major mode for ArchLang floor plans using tree-sitter."
  :group 'languages
  :prefix "archlang-ts-")

(defcustom archlang-ts-mode-indent-offset 2
  "Number of spaces to indent statements inside a block."
  :type 'integer
  :safe #'integerp
  :group 'archlang-ts)

;;; Font lock

(defconst archlang-ts-mode--keywords
  '("plan" "component" "let" "theme" "title" "style" "set" "strip" "zone"
    "place" "axes" "schedule" "legend" "site" "notes" "keep" "show" "sheet"
    "as" "import" "for" "while" "if" "else")
  "Statement keywords of ArchLang.")

(defconst archlang-ts-mode--elements
  '("door" "window" "opening" "furniture" "dim" "column" "stair" "elevator"
    "escalator" "roof_window" "void" "outdoor" "fence" "walls" "section")
  "Element keywords that do not occur as clause words.")

(defconst archlang-ts-mode--clause-words
  '("units" "grid" "paper" "scale" "height" "datum" "north" "dims" "auto"
    "accTitle" "accDescr" "hidden" "street" "hemisphere" "boundary" "ground"
    "terrain" "tri" "text" "project" "drawn_by" "date" "number" "revision"
    "id" "thickness" "material" "angle" "retaining" "status" "close" "arc"
    "radius" "major" "at" "size" "polygon" "circle" "label" "uses" "floor"
    "joint" "along" "origin" "right-of" "left-of" "below" "above" "align"
    "gap" "on" "between" "and" "around" "axis" "corner" "width" "hinge"
    "swing" "slide" "open" "head" "sill" "near" "into" "against" "segment"
    "containing" "offset" "side" "centered" "anchor" "flush" "inset"
    "rotate" "facing" "mirror" "clear" "diameter" "dir" "flight" "landing"
    "winders" "overhang" "ridge" "rise" "edges" "pitch" "eaves" "ceiling"
    "slope" "flat" "length" "rail" "slab" "look" "except" "equal" "min"
    "stacked" "levels" "fixed")
  "Words that lead a clause or setting.")

(defconst archlang-ts-mode--operators
  '("+" "-" "*" "/" "%" "==" "!=" "<" ">" "<=" ">=" "&&" "||" "!" ".."
    "->" "=" "x")
  "Operators of ArchLang.")

(defun archlang-ts-mode--font-lock-settings ()
  "Return the tree-sitter font-lock settings for `archlang-ts-mode'."
  (treesit-font-lock-rules
   :language 'archlang
   :feature 'comment
   '((comment) @font-lock-comment-face)

   :language 'archlang
   :feature 'string
   '((escape_sequence) @font-lock-escape-face
     (interpolation ["{" "}"] @font-lock-misc-punctuation-face)
     (string_content) @font-lock-string-face
     (string "\"" @font-lock-string-face))

   ;; Words that are keywords in one place and clause words in another
   :language 'archlang
   :feature 'keyword
   `((wall "wall" @font-lock-keyword-face)
     (roof "roof" @font-lock-keyword-face)
     (room "room" @font-lock-keyword-face)
     (strip_room "room" @font-lock-keyword-face)
     (route "route" @font-lock-keyword-face)
     (show_route "route" @font-lock-keyword-face)
     (level "level" @font-lock-keyword-face)
     (for "in" @font-lock-keyword-face)
     (walls_from_rooms ["from" "rooms" "exterior" "partition"]
                       @font-lock-keyword-face)
     (import "import" @font-lock-keyword-face)
     [,@archlang-ts-mode--keywords
      ,@archlang-ts-mode--elements]
     @font-lock-keyword-face)

   :language 'archlang
   :feature 'definition
   '((component name: (identifier) @font-lock-function-name-face)
     (function_definition name: (identifier) @font-lock-function-name-face)
     (import_item name: (identifier) @font-lock-function-name-face)
     (import_item alias: (identifier) @font-lock-function-name-face)
     (let name: (identifier) @font-lock-variable-name-face)
     (for variable: (identifier) @font-lock-variable-name-face)
     (parameters (identifier) @font-lock-variable-name-face)
     (_ id: (identifier) @font-lock-variable-name-face)
     (zone name: (identifier) @font-lock-variable-name-face)
     (place name: (identifier) @font-lock-variable-name-face))

   :language 'archlang
   :feature 'type
   '((wall category: (identifier) @font-lock-type-face)
     (furniture category: (identifier) @font-lock-type-face)
     (outdoor kind: (identifier) @font-lock-type-face)
     (route kind: (identifier) @font-lock-type-face)
     (fence style: (identifier) @font-lock-type-face))

   :language 'archlang
   :feature 'constant
   '([(constant) (use) (opening_kind) (anchor) (roof_edge) (rail_edge)
      (boolean)]
     @font-lock-constant-face
     (floor hatch: (identifier) @font-lock-constant-face))

   :language 'archlang
   :feature 'clause
   `([,@archlang-ts-mode--clause-words] @font-lock-builtin-face
     (door "wall" @font-lock-builtin-face)
     (window "wall" @font-lock-builtin-face)
     (opening "wall" @font-lock-builtin-face)
     (furniture "wall" @font-lock-builtin-face)
     (roof "wall" @font-lock-builtin-face)
     (roof_window "roof" @font-lock-builtin-face)
     (furniture "in" @font-lock-builtin-face)
     (datum_setting "level" @font-lock-builtin-face))

   :language 'archlang
   :feature 'number
   '([(number) (dimension)] @font-lock-number-face)

   :language 'archlang
   :feature 'function
   '((call function: (identifier) @font-lock-function-call-face)
     (component_call name: (identifier) @font-lock-function-call-face)
     (place component: (identifier) @font-lock-function-call-face))

   :language 'archlang
   :feature 'property
   '((reference property: (property) @font-lock-property-use-face)
     (config_entry key: (identifier) @font-lock-property-name-face)
     (set_entry key: (identifier) @font-lock-property-name-face)
     (sheet_text_entry key: (identifier) @font-lock-property-name-face))

   :language 'archlang
   :feature 'variable
   '((identifier) @font-lock-variable-use-face)

   :language 'archlang
   :feature 'operator
   `([,@archlang-ts-mode--operators] @font-lock-operator-face)

   :language 'archlang
   :feature 'bracket
   '(["(" ")" "[" "]" "{" "}"] @font-lock-bracket-face)

   :language 'archlang
   :feature 'delimiter
   '(["," ":" "."] @font-lock-delimiter-face)

   :language 'archlang
   :feature 'error
   :override t
   '((ERROR) @font-lock-warning-face)))

;;; Indentation

(defconst archlang-ts-mode--block-regexp
  (rx bos (or "source_file" "block") eos)
  "Nodes whose children are statements.")

(defun archlang-ts-mode--statement-bol (_node parent &rest _)
  "Return the start of the line of the statement containing PARENT.
Clauses and points continued on the next line are indented relative
to that line, however deep in the statement they are."
  (let ((statement parent))
    (while (and (treesit-node-parent statement)
                (not (string-match-p
                      archlang-ts-mode--block-regexp
                      (treesit-node-type (treesit-node-parent statement)))))
      (setq statement (treesit-node-parent statement)))
    (save-excursion
      (goto-char (treesit-node-start statement))
      (back-to-indentation)
      (point))))

(defvar archlang-ts-mode--indent-rules
  `((archlang
     ((parent-is ,(rx bos "source_file" eos)) column-0 0)
     ((node-is ,(rx bos (or "}" ")" "]") eos)) parent-bol 0)
     ((parent-is ,(rx bos "block" eos)) parent-bol archlang-ts-mode-indent-offset)
     ((parent-is ,(rx bos "string" eos)) no-indent 0)
     ;; notes "first"
     ;;       "second"
     ((parent-is ,(rx bos "notes" eos)) (nth-sibling 1) 0)
     (catch-all archlang-ts-mode--statement-bol archlang-ts-mode-indent-offset)))
  "Tree-sitter indentation rules for `archlang-ts-mode'.
Statements inside a block are indented relative to the line the block
starts on, closing brackets line up with it.  Clauses continued on the
next line are indented relative to their statement's first line.")

;;; Names

(defun archlang-ts-mode--defun-name (node)
  "Return a name for NODE: a component, function, level, zone or room."
  (pcase (treesit-node-type node)
    ((or "component" "function_definition" "zone")
     (treesit-node-text (treesit-node-child-by-field-name node "name") t))
    ("level"
     (let ((number (treesit-node-child-by-field-name node "number"))
           (name (treesit-node-child-by-field-name node "name")))
       (mapconcat #'identity
                  (delq nil (list (and number (treesit-node-text number t))
                                  (and name (treesit-node-text name t))))
                  " ")))
    ("room"
     (let ((id (treesit-node-child-by-field-name node "id")))
       (and id (treesit-node-text id t))))))

(defun archlang-ts-mode--named-room-p (node)
  "Return non-nil if room NODE has an id."
  (treesit-node-child-by-field-name node "id"))

;;; Mode

;;;###autoload
(define-derived-mode archlang-ts-mode prog-mode "ArchLang"
  "Major mode for ArchLang floor plans, powered by tree-sitter."
  :group 'archlang-ts

  (setq-local comment-start "# ")
  (setq-local comment-end "")
  (setq-local comment-start-skip (rx "#" (* (syntax whitespace))))
  (setq-local indent-tabs-mode nil)

  (when (treesit-ready-p 'archlang)
    (treesit-parser-create 'archlang)

    ;; Font lock
    (setq-local treesit-font-lock-settings
                (archlang-ts-mode--font-lock-settings))
    (setq-local treesit-font-lock-feature-list
                '((comment definition)
                  (keyword string type)
                  (constant clause number function)
                  (property variable operator bracket delimiter error)))

    ;; Indentation
    (setq-local treesit-simple-indent-rules archlang-ts-mode--indent-rules)

    ;; Navigation and which-function
    (setq-local treesit-defun-type-regexp
                (rx bos (or "component" "function_definition" "level" "zone")
                    eos))
    (setq-local treesit-defun-name-function #'archlang-ts-mode--defun-name)

    ;; Imenu
    (setq-local treesit-simple-imenu-settings
                `(("Component" ,(rx bos "component" eos) nil nil)
                  ("Function" ,(rx bos "function_definition" eos) nil nil)
                  ("Level" ,(rx bos "level" eos) nil nil)
                  ("Zone" ,(rx bos "zone" eos) nil nil)
                  ("Room" ,(rx bos "room" eos)
                   archlang-ts-mode--named-room-p nil)))

    ;; Folding with outline-minor-mode (Emacs 30+)
    (setq-local treesit-outline-predicate
                (rx bos (or "plan" "component" "level" "zone") eos))

    (treesit-major-mode-setup)))

;;;###autoload
(add-to-list 'auto-mode-alist (cons (rx ".arch" eos) 'archlang-ts-mode))

(provide 'archlang-ts-mode)

;;; archlang-ts-mode.el ends here
