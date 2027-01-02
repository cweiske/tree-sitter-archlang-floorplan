; Names that are not highlighted otherwise below

(identifier) @variable

; Comments

(comment) @comment

; Literals

(string) @string

(escape_sequence) @string.escape

[
  (number)
  (dimension)
] @number

(boolean) @boolean

; Value words (landscape, up, cw, ...) and closed vocabularies

[
  (constant)
  (use)
  (opening_kind)
  (anchor)
  (roof_edge)
  (rail_edge)
] @constant.builtin

(floor
  hatch: (identifier) @constant.builtin)

; Statements and declarations

[
  "plan"
  "component"
  "let"
  "theme"
  "title"
  "style"
  "set"
  "strip"
  "zone"
  "place"
  "axes"
  "schedule"
  "legend"
  "site"
  "notes"
  "keep"
  "expect"
  "show"
  "sheet"
  "as"
] @keyword

(level
  "level" @keyword)

(show_route
  "route" @keyword)

(walls_from_rooms
  [
    "from"
    "rooms"
    "exterior"
    "partition"
  ] @keyword)

"import" @keyword.import

[
  "for"
  "while"
] @keyword.repeat

(for
  "in" @keyword.repeat)

[
  "if"
  "else"
] @keyword.conditional

; Element kinds

(wall
  "wall" @type.builtin)

(roof
  "roof" @type.builtin)

(room
  "room" @type.builtin)

(strip_room
  "room" @type.builtin)

[
  "door"
  "window"
  "opening"
  "furniture"
  "dim"
  "column"
  "stair"
  "elevator"
  "escalator"
  "roof_window"
  "void"
  "outdoor"
  "fence"
  "walls"
  "section"
] @type.builtin

(route
  "route" @type.builtin)

(room
  [
    "from"
    "walls"
  ] @attribute)

(attachment
  "from" @attribute)

; Clause words: settings, attributes and positions

[
  "units"
  "grid"
  "paper"
  "scale"
  "height"
  "datum"
  "north"
  "dims"
  "auto"
  "accTitle"
  "accDescr"
  "hidden"
  "street"
  "hemisphere"
  "boundary"
  "ground"
  "terrain"
  "tri"
  "text"
  "project"
  "drawn_by"
  "date"
  "number"
  "revision"
  "id"
  "thickness"
  "material"
  "angle"
  "retaining"
  "face"
  "to"
  "allow"
  "within"
  "seating"
  "edge"
  "stools"
  "behind"
  "status"
  "close"
  "arc"
  "radius"
  "major"
  "at"
  "size"
  "polygon"
  "circle"
  "label"
  "uses"
  "floor"
  "joint"
  "along"
  "origin"
  "right-of"
  "left-of"
  "below"
  "above"
  "align"
  "gap"
  "on"
  "between"
  "and"
  "around"
  "axis"
  "corner"
  "width"
  "hinge"
  "swing"
  "slide"
  "open"
  "head"
  "sill"
  "near"
  "into"
  "against"
  "segment"
  "containing"
  "offset"
  "side"
  "centered"
  "anchor"
  "flush"
  "inset"
  "rotate"
  "facing"
  "mirror"
  "clear"
  "diameter"
  "dir"
  "flight"
  "landing"
  "winders"
  "overhang"
  "ridge"
  "rise"
  "edges"
  "pitch"
  "eaves"
  "ceiling"
  "slope"
  "flat"
  "length"
  "rail"
  "slab"
  "look"
  "except"
  "equal"
  "min"
  "stacked"
  "levels"
  "fixed"
  "load_bearing"
  "faces"
  "lift"
  "risers"
  "turn"
  "dormer"
  "steps"
  "going"
  "drop"
  "setback"
  "coverage"
  "far"
  "max"
  "fill"
  "reason"
] @attribute

(expect
  code: (identifier) @constant)

(roof
  "verge" @attribute)

(door
  "wall" @attribute)

(window
  "wall" @attribute)

(opening
  "wall" @attribute)

(furniture
  "wall" @attribute)

(roof
  "wall" @attribute)

(roof_window
  "roof" @attribute)

(furniture
  "in" @attribute)

(datum_setting
  "level" @attribute)

; Names

(_
  id: (identifier) @label)

(wall
  category: (identifier) @type)

(furniture
  category: (identifier) @type)

(outdoor
  kind: (identifier) @type)

(route
  kind: (identifier) @type)

(fence
  style: (identifier) @type)

(function_definition
  name: (identifier) @function)

(let
  name: (identifier) @variable)

(for
  variable: (identifier) @variable)

(assignment
  name: (identifier) @variable)

(parameters
  (identifier) @variable.parameter)

(component
  name: (identifier) @function)

(component_call
  name: (identifier) @function.call)

(place
  component: (identifier) @function.call)

(call
  function: (identifier) @function.call)

(import_item
  name: (identifier) @function)

(import_item
  alias: (identifier) @function)

(config_entry
  key: (identifier) @property)

(set_entry
  key: (identifier) @property)

(sheet_text_entry
  key: (identifier) @property)

(reference
  property: (property) @property)

; Operators and punctuation

[
  "+"
  "-"
  "*"
  "/"
  "%"
  "=="
  "!="
  "<"
  ">"
  "<="
  ">="
  "&&"
  "||"
  "!"
  ".."
  "->"
  "="
  "x"
] @operator

[
  "("
  ")"
  "["
  "]"
  "{"
  "}"
] @punctuation.bracket

[
  ","
  ":"
  "."
] @punctuation.delimiter

(interpolation
  "{" @punctuation.special
  "}" @punctuation.special)
