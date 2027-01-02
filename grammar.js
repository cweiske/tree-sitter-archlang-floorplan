/**
 * @file ArchLang floor plan (.arch) grammar for tree-sitter
 * @author LLM <llm@example.org>
 * @license CC0-1.0
 *
 * ArchLang is a declarative language that compiles to floor plan drawings,
 * see https://github.com/ChanMeng666/archlang
 *
 *   plan "Studio" {
 *     units mm
 *     room id=living at (0,0) size 4000x4000 uses living
 *     walls from rooms exterior 200 partition 100
 *     door on living.bottom at center width 900 swing into living
 *   }
 *
 * The rules follow the GBNF grammar shipped with ArchLang
 * (grammars/archlang.gbnf), the language reference (spec.llm.md)
 * and the hand-written lexer (src/lexer.ts):
 * - Line breaks are whitespace; statements have no terminator.
 * - "#" starts a comment that runs to the end of the line.
 * - Keywords are contextual: "room", "wall" or "floor" are names
 *   wherever a keyword is not expected.
 * - Numbers may carry a unit suffix (mm, cm, m, ft, in, 12ft6in),
 *   and "4000x3000" is a single dimension token.
 * - Strings contain "{expression}" interpolations.
 *
 * Like the GBNF grammar, this grammar is a superset of what ArchLang
 * accepts: clauses of an element may come in any order, and all
 * statements are accepted in every block.  Semantic checks (allowed
 * clauses per door kind, plan level only statements, ...) are left to
 * the ArchLang compiler.
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const PREC = {
  or: 1,
  and: 2,
  equality: 3,
  comparison: 4,
  range: 5,
  additive: 6,
  multiplicative: 7,
  // "50%" in an opening's position ends the expression
  percent: 8,
  unary: 9,
  postfix: 10,
};

// Decimal number with an optional unit suffix
const NUMBER = /([0-9]+(\.[0-9]+)?|\.[0-9]+)(mm|cm|m|ft([0-9]+(\.[0-9]+)?in)?|in)?/;

const USE_KINDS = [
  'living', 'kitchen', 'dining', 'bedroom', 'bath', 'wc', 'hall',
  'circulation', 'storage', 'utility', 'office', 'entry', 'garage',
];

const OPENING_KINDS = [
  // doors
  'hinged', 'sliding', 'barn', 'bifold', 'pocket', 'garage', 'double',
  'glazed_sliding',
  // windows
  'fixed', 'casement', 'tilt', 'tilt_turn',
];

const ANCHORS = [
  'top-left', 'top', 'top-right', 'left', 'center', 'right',
  'bottom-left', 'bottom', 'bottom-right',
];

const RAIL_EDGES = ['top', 'bottom', 'left', 'right', 'all', 'none'];

/**
 * One or more rules separated by commas
 *
 * @param {RuleOrLiteral} rule
 * @returns {SeqRule}
 */
const commaSep1 = (rule) => seq(rule, repeat(seq(',', rule)));

/**
 * Zero or more rules separated by commas
 *
 * @param {RuleOrLiteral} rule
 * @returns {ChoiceRule}
 */
const commaSep = (rule) => optional(commaSep1(rule));

/**
 * A choice of keywords
 *
 * @param {string[]} words
 * @returns {ChoiceRule}
 */
const keywords = (words) => choice(...words);

/**
 * Value words like "landscape" or "up", exposed as a named node
 * so that they can be told apart from the keywords that lead a clause
 *
 * @param {GrammarSymbols<string>} $
 * @param {...string} words
 * @returns {AliasRule}
 */
const constant = ($, ...words) => alias(
  words.length === 1 ? words[0] : choice(...words),
  $.constant,
);

module.exports = grammar({
  name: 'archlang',

  word: $ => $.identifier,

  extras: $ => [
    /\s/,
    $.comment,
  ],

  supertypes: $ => [
    $._statement,
    $._expression,
  ],

  // Optional trailing clauses that may also start the next statement
  // (e.g. a door's "wall <id>" clause and a "wall" statement), and
  // lists of names or expressions that a statement starting with a name
  // may follow, are resolved by the GLR parser.
  conflicts: $ => [
    [$.door],
    [$.window],
    [$.opening],
    [$.roof],
    [$.roof_window],
    [$.keep],
    [$.dims_setting],
    [$.seating],
  ],

  rules: {
    source_file: $ => optional($.plan),

    // plan "Title" { ... }
    plan: $ => seq(
      'plan',
      field('name', $.string),
      field('body', $.block),
    ),

    block: $ => seq('{', repeat($._statement), '}'),

    _statement: $ => choice(
      // settings
      $.units_setting,
      $.grid_setting,
      $.paper_setting,
      $.scale_setting,
      $.height_setting,
      $.datum_setting,
      $.north_setting,
      $.site,
      $.dims_setting,
      $.schedule_setting,
      $.legend_setting,
      $.notes,
      $.sheet_text,
      $.accessibility,
      $.title,
      $.axes,
      $.theme,
      $.style,
      $.show_route,
      // structure and scripting
      $.component,
      $.import,
      $.strip,
      $.level,
      $.section,
      $.zone,
      $.let,
      $.function_definition,
      $.for,
      $.if,
      $.while,
      $.set,
      $.keep,
      $.expect,
      $.place,
      $.component_call,
      $.assignment,
      // elements
      $.wall,
      $.room,
      $.door,
      $.window,
      $.opening,
      $.furniture,
      $.dim,
      $.column,
      $.stair,
      $.elevator,
      $.escalator,
      $.roof,
      $.roof_window,
      $.void,
      $.outdoor,
      $.fence,
      $.route,
      $.walls_from_rooms,
    ),

    // ------------------------------------------------------------------
    // Settings

    // units mm
    units_setting: $ => seq('units', field('value', $.identifier)),

    // grid 50
    grid_setting: $ => seq('grid', field('value', $._expression)),

    // paper A3 landscape
    paper_setting: $ => seq(
      'paper',
      field('size', $.identifier),
      optional(field('orientation', constant($, 'landscape', 'portrait'))),
    ),

    // scale 1:100 [hidden] | scale hidden
    scale_setting: $ => seq(
      'scale',
      choice(
        seq(
          field('value', $.ratio),
          optional('hidden'),
        ),
        'hidden',
      ),
    ),

    ratio: $ => seq(
      field('numerator', $.number),
      ':',
      field('denominator', $.number),
    ),

    // height 3000 [clear 2700]
    height_setting: $ => seq(
      'height',
      field('value', $._expression),
      optional(seq('clear', field('clear', $._expression))),
    ),

    // datum level -1
    datum_setting: $ => seq('datum', 'level', field('level', $._expression)),

    // north up|down|left|right|<degrees> [hidden] | north hidden
    north_setting: $ => seq(
      'north',
      choice(
        seq(
          field('direction', choice(constant($, 'up', 'down', 'left', 'right'), $.number)),
          optional('hidden'),
        ),
        'hidden',
      ),
    ),

    // site { street south  boundary (0,0) (10,0) (10,10) ... }
    site: $ => seq('site', '{', repeat($._site_field), '}'),

    _site_field: $ => choice(
      seq('street', field('street', $.identifier)),
      seq('hemisphere', field('hemisphere', $.identifier)),
      seq('boundary', field('boundary', $.points)),
      seq('ground', field('ground', $._expression)),
      seq(
        'datum',
        field('datum', $._expression),
        field('datum_system', $.string),
      ),
      field('terrain', $.terrain),
    ),

    terrain: $ => seq('terrain', '{', repeat($.triangle), '}'),

    triangle: $ => seq('tri', $.point, $.point, $.point),

    // dims auto [overall|rooms [clear]|walls|all]
    dims_setting: $ => seq(
      'dims',
      'auto',
      optional(choice(
        seq(
          field('mode', constant($, 'rooms')),
          optional(field('modifier', constant($, 'clear'))),
        ),
        field('mode', constant($, 'overall', 'walls', 'all')),
      )),
    ),

    // schedule rooms [net] | openings [sizes] | outdoor | fixtures
    schedule_setting: $ => seq(
      'schedule',
      choice(
        seq(
          field('subject', constant($, 'rooms')),
          optional(field('modifier', constant($, 'net'))),
        ),
        seq(
          field('subject', constant($, 'openings')),
          optional(field('modifier', constant($, 'sizes'))),
        ),
        field('subject', constant($, 'outdoor', 'fixtures')),
      ),
    ),

    // legend [all]
    legend_setting: $ => seq('legend', optional(field('mode', constant($, 'all')))),

    // notes "first" "second"
    notes: $ => seq('notes', repeat1(field('note', $.string))),

    // sheet text { decimal "," total "SUMME" }
    sheet_text: $ => seq(
      'sheet',
      'text',
      '{',
      repeat($.sheet_text_entry),
      '}',
    ),

    sheet_text_entry: $ => seq(
      field('key', $.identifier),
      field('value', $.string),
    ),

    // accTitle "..." | accDescr "..."
    accessibility: $ => seq(
      field('key', choice('accTitle', 'accDescr')),
      field('value', $.string),
    ),

    // title { project "..." drawn_by "..." } | title hidden
    title: $ => seq(
      'title',
      choice(
        seq('{', repeat($.title_field), '}'),
        'hidden',
      ),
    ),

    title_field: $ => seq(
      field('key', choice('project', 'drawn_by', 'date', 'number', 'revision')),
      field('value', $.string),
    ),

    // axes { x at 0, 4000  y at 0, 3000 }
    axes: $ => seq('axes', '{', repeat($.axis_row), '}'),

    axis_row: $ => seq(
      field('axis', constant($, 'x', 'y')),
      'at',
      commaSep1(field('position', $._expression)),
    ),

    // theme blueprint | theme [name] { key: value } | theme from "#rrggbb"
    theme: $ => seq(
      'theme',
      choice(
        seq('from', field('color', $.string)),
        seq(field('name', $.identifier), optional(field('body', $.config_block))),
        field('body', $.config_block),
      ),
    ),

    // style room { fill: "#eee" }
    style: $ => seq(
      'style',
      field('kind', $.identifier),
      field('body', $.config_block),
    ),

    config_block: $ => seq('{', repeat($.config_entry), '}'),

    config_entry: $ => seq(
      field('key', $.identifier),
      optional(':'),
      field('value', choice($.string, $.number, $.unary_expression)),
    ),

    // show route ped
    show_route: $ => seq('show', 'route', field('kind', $.identifier)),

    // ------------------------------------------------------------------
    // Structure and scripting

    // component name(a, b) { ... }
    component: $ => seq(
      'component',
      field('name', $.identifier),
      field('parameters', $.parameters),
      field('body', $.block),
    ),

    parameters: $ => seq('(', commaSep($.identifier), ')'),

    // import "lib.arch": a, b as c | import "lib.arch": * | import "x.arch" as x
    import: $ => seq(
      'import',
      field('path', $.string),
      choice(
        seq(':', choice('*', commaSep1($.import_item))),
        seq('as', field('alias', $.identifier)),
      ),
    ),

    import_item: $ => seq(
      field('name', $.identifier),
      optional(seq('as', field('alias', $.identifier))),
    ),

    // strip right at (0,0) gap 0 height 4000 { room size 3000 ... }
    strip: $ => seq(
      'strip',
      field('direction', constant($, 'right', 'left', 'down', 'up')),
      'at',
      field('position', $.point),
      'gap',
      field('gap', $._expression),
      optional(seq(
        choice('height', 'width'),
        field('extent', $._expression),
      )),
      '{',
      repeat($.strip_room),
      '}',
    ),

    strip_room: $ => seq(
      'room',
      optional($._id),
      repeat(choice(
        seq('size', field('size', choice($.dimensions, $._expression))),
        $._label_clause,
        $._uses_clause,
        $._floor_clause,
      )),
    ),

    // level 1 "Ground floor" [height 3000] [slab 200] [clear 2600] { ... }
    level: $ => seq(
      'level',
      field('number', $._expression),
      optional(field('name', $.string)),
      repeat(choice(
        seq('height', field('height', $._expression)),
        seq('slab', field('slab', $._expression)),
        seq('clear', field('clear', $._expression)),
      )),
      field('body', $.block),
    ),

    // section A (0,2000)->(8000,2000) look north
    section: $ => seq(
      'section',
      field('name', choice($.identifier, $.number)),
      field('from', $.point),
      '->',
      field('to', $.point),
      'look',
      field('look', $.identifier),
    ),

    // zone west "West wing" [fill "#b9d9fa"] { ... }
    zone: $ => seq(
      'zone',
      field('name', $.identifier),
      optional(field('label', $.string)),
      optional(seq('fill', field('fill', $.string))),
      field('body', $.block),
    ),

    // expect W_ROOM_TOO_SMALL reason "Meter cupboard"
    // marks one matching lint warning on the element that follows
    expect: $ => seq(
      'expect',
      field('code', $.identifier),
      'reason',
      field('reason', $.string),
    ),

    // let W = 4000
    let: $ => seq(
      'let',
      field('name', $.identifier),
      '=',
      field('value', $._expression),
    ),

    // let area(w, h) = w * h
    function_definition: $ => seq(
      'let',
      field('name', $.identifier),
      field('parameters', $.parameters),
      '=',
      field('value', $._expression),
    ),

    // for i in 0..COUNT { ... }
    for: $ => seq(
      'for',
      field('variable', $.identifier),
      'in',
      field('range', $._expression),
      field('body', $.block),
    ),

    // if cond { ... } else { ... }
    if: $ => seq(
      'if',
      field('condition', $._expression),
      field('consequence', $.block),
      optional(seq('else', field('alternative', choice($.block, $.if)))),
    ),

    // while cond { ... }
    while: $ => seq(
      'while',
      field('condition', $._expression),
      field('body', $.block),
    ),

    // set door(swing: out, width: 900)
    set: $ => seq(
      'set',
      field('element', $.identifier),
      '(',
      commaSep($.set_entry),
      ')',
    ),

    set_entry: $ => seq(
      field('key', $.identifier),
      ':',
      field('value', $._expression),
    ),

    // keep align a.left b.left [hard|soft|advisory]
    // keep site setback front 6000 side 1500 | site coverage max 40% | site far max 0.6
    keep: $ => seq(
      'keep',
      choice(
        seq('align', repeat1($.keep_reference)),
        seq('equal', field('measure', constant($, 'width', 'depth')), repeat1($.keep_reference)),
        seq('offset', $.keep_reference, 'from', $.keep_reference, field('distance', $._expression)),
        seq('min', 'clear', $.keep_reference, field('distance', $._expression)),
        seq('on', 'axis', field('axis', $._axis_label), $.keep_reference),
        seq('stacked', $.keep_reference, 'on', 'levels', repeat1(field('level', $._expression))),
        seq('fixed', $.keep_reference, 'at', field('position', $._expression)),
        seq('site', 'setback', repeat1($.setback)),
        seq(
          'site',
          'coverage',
          'max',
          field('coverage', $._expression),
          '%',
        ),
        seq('site', 'far', 'max', field('far', $._expression)),
      ),
      optional(field('grade', constant($, 'hard', 'soft', 'advisory'))),
    ),

    // front 6000
    setback: $ => seq(
      field('side', constant($, 'front', 'side', 'rear')),
      field('distance', $._expression),
    ),

    keep_reference: $ => choice(
      seq('axis', field('axis', $._axis_label)),
      seq(
        field('name', $._reference),
        optional(seq('segment', field('segment', $.number))),
      ),
    ),

    // place wing(2) as west at (0,0) [rotate 90] [mirror x]
    place: $ => seq(
      'place',
      field('component', $.identifier),
      field('arguments', $.arguments),
      'as',
      field('name', $.identifier),
      'at',
      field('position', $.point),
      repeat(choice(
        seq('rotate', field('rotate', $._expression)),
        seq('mirror', field('mirror', constant($, 'x', 'y'))),
      )),
    ),

    // bed(3000, 300)
    component_call: $ => seq(
      field('name', $.identifier),
      field('arguments', $.arguments),
    ),

    // x = 5 (deprecated)
    assignment: $ => seq(
      field('name', $.identifier),
      '=',
      field('value', $._expression),
    ),

    // ------------------------------------------------------------------
    // Elements

    // id=living
    _id: $ => seq('id', '=', field('id', $.identifier)),

    // wall [id=..] exterior thickness 200 [material brick] [height 3000]
    //   [status new] [retaining left] [load_bearing] { (0,0) (100,0) [close] }
    //   | face left { (0,0) (100,0) } | between a and b | around [a b]
    wall: $ => seq(
      'wall',
      optional($._id),
      field('category', $.identifier),
      repeat($._id),
      'thickness',
      field('thickness', $._expression),
      repeat(choice(
        field('material', $.material),
        seq('height', field('height', $._expression)),
        $._status_clause,
        seq('retaining', field('retaining', constant($, 'left', 'right'))),
        'load_bearing',
      )),
      choice(
        field('body', $.path),
        seq('face', field('face', constant($, 'left', 'right')), field('body', $.path)),
        seq('between', field('between', $._reference), 'and', field('and', $._reference)),
        seq('around', '[', repeat1(field('around', $._reference)), ']'),
      ),
    ),

    material: $ => seq(
      'material',
      field('name', $.identifier),
      repeat(choice(
        seq('scale', field('scale', $._expression)),
        seq('angle', field('angle', $._expression)),
      )),
    ),

    // { (0,0) (100,0) arc (100,100) radius 50 close }
    path: $ => seq(
      '{',
      repeat1(choice($.point, $.arc)),
      optional('close'),
      '}',
    ),

    arc: $ => seq(
      'arc',
      field('end', $.point),
      'radius',
      field('radius', $._expression),
      optional(field('direction', constant($, 'cw', 'ccw'))),
      optional('major'),
    ),

    // room [id=..] at (x,y) size WxH [label ".."] [uses living] [floor tile]
    // room [id=..] at (x,y) clear WxD [faces left partition]
    // room [id=..] from walls at (x,y) [label ".."] [uses living]
    room: $ => seq(
      'room',
      optional($._id),
      choice(
        seq('at', field('position', $.point)),
        seq('from', 'walls', 'at', field('seed', $.point)),
        seq(
          field('relation', choice('right-of', 'left-of', 'below', 'above')),
          field('of', $._reference),
          optional(seq('align', field('align', $.identifier))),
          optional(seq('gap', field('gap', $._expression))),
        ),
        $._polygon_clause,
        seq(
          'circle',
          'at',
          field('center', $.point),
          'radius',
          field('radius', $._expression),
        ),
      ),
      repeat(choice(
        $._size_clause,
        seq('clear', field('clear', $.dimensions)),
        field('faces', $.faces),
        $._room_label_clause,
        $._uses_clause,
        $._floor_clause,
      )),
    ),

    _size_clause: $ => seq('size', field('size', $.dimensions)),

    // faces left partition
    faces: $ => seq(
      'faces',
      field('edge', constant($, 'left', 'right', 'top', 'bottom')),
      field('wall', constant($, 'partition', 'exterior')),
    ),

    _label_clause: $ => seq('label', field('label', $.string)),

    // A room's label may be placed: label "Hall" at (100,100)
    _room_label_clause: $ => seq(
      'label',
      field('label', $.string),
      optional(seq('at', field('label_position', $.point))),
    ),

    _uses_clause: $ => seq('uses', repeat1(field('use', $.use))),

    use: _ => keywords(USE_KINDS),

    _floor_clause: $ => seq('floor', field('floor', $.floor)),

    // tile | boards 150x2000 [joint 5] [along x] [origin (0,0)]
    floor: $ => choice(
      field('hatch', $.identifier),
      seq(
        field('hatch', alias('boards', $.identifier)),
        field('board', $.dimensions),
        repeat(choice(
          seq('joint', field('joint', $._expression)),
          seq('along', field('along', choice(constant($, 'x', 'y'), $._expression))),
          seq('origin', field('origin', $.point)),
        )),
      ),
    ),

    _polygon_clause: $ => seq(
      'polygon',
      field('polygon', alias($._vertices, $.points)),
    ),

    _vertices: $ => repeat1(choice($.point, $.arc)),

    points: $ => repeat1($.point),

    _status_clause: $ => seq('status', field('status', $.identifier)),

    // door [id=..] [kind] (at (x,y) | on <wall> [at <pos>] | between a and b [at <pos>])
    //   width 900 [wall <id>] [hinge left] [swing in] [slide left] [open 0.5]
    //   [lift standard|high 300|vertical] [head 2100] [on <stair>.landing [2]]
    door: $ => seq(
      'door',
      optional($._id),
      optional(seq(field('kind', $.opening_kind), repeat($._id))),
      $._opening_position,
      repeat($._opening_clause),
    ),

    // window [id=..] [kind] <position> width 1200 [sill 900] [head 2100]
    window: $ => seq(
      'window',
      optional($._id),
      optional(seq(field('kind', $.opening_kind), repeat($._id))),
      $._opening_position,
      repeat($._opening_clause),
    ),

    // opening [id=..] <position> width 1200 [head 2100]
    opening: $ => seq(
      'opening',
      optional($._id),
      $._opening_position,
      repeat($._opening_clause),
    ),

    opening_kind: _ => keywords(OPENING_KINDS),

    _opening_position: $ => choice(
      seq('at', field('position', $.point)),
      seq(
        'on',
        field('host', $._reference),
        optional(seq('at', field('position', $.attachment))),
      ),
      seq(
        'between',
        field('between', $._reference),
        'and',
        field('and', $._reference),
        optional(seq('at', field('position', $.attachment))),
      ),
    ),

    // center | axis 3 | corner r.right | 50% | 800 [from start]
    //   | 600 from [face] end to jamb | 400 from sky.start to jamb
    attachment: $ => choice(
      constant($, 'center'),
      seq('axis', field('axis', $._axis_label)),
      seq('corner', field('corner', $._reference)),
      prec(PREC.percent, seq(field('value', $._expression), '%')),
      seq(
        field('value', $._expression),
        optional(seq(
          'from',
          optional(field('face', constant($, 'face'))),
          field('from', $._reference),
          optional(seq('to', field('to', constant($, 'jamb')))),
        )),
      ),
    ),

    _axis_label: $ => choice($.number, $.identifier),

    _opening_clause: $ => choice(
      seq('width', field('width', $._expression)),
      seq('wall', field('wall', $._reference)),
      seq('hinge', field('hinge', $.hinge)),
      seq('swing', field('swing', $.swing)),
      seq('slide', field('slide', constant($, 'left', 'right', 'both'))),
      seq('open', field('open', $._expression)),
      seq('lift', field('lift', $.lift)),
      seq('head', field('head', $._expression)),
      seq(
        'on',
        field('landing', $.reference),
        optional(field('landing_number', $.number)),
      ),
      seq('sill', field('sill', $._expression)),
      field('kind', $.opening_kind),
    ),

    // standard | high 300 | vertical
    lift: $ => choice(
      constant($, 'standard', 'vertical'),
      seq(constant($, 'high'), field('height', $._expression)),
    ),

    hinge: $ => choice(
      seq('near', constant($, 'start', 'end')),
      constant($, 'left', 'right'),
    ),

    swing: $ => choice(
      seq('into', field('room', $._reference)),
      constant($, 'inward', 'outward', 'in', 'out'),
    ),

    // furniture [id=..] bed (at (x,y) | against wall <id> | against r.left
    //   | in <room> (centered | anchor top-left [flush] [inset 300]))
    //   [size WxH] [label ".."] [rotate 90 | facing <id>] [mirror]
    //   [clear front 600 [allow chair [within 300]]] [clear corners [allow chair]]
    //   [seating bottom stools 3 overhang 300 [clear behind 900]]
    // furniture [id=..] island polygon (x,y) (x,y) (x,y) [label ".."] [seating ..] [in <room>]
    furniture: $ => seq(
      'furniture',
      optional($._id),
      field('category', $.identifier),
      repeat($._id),
      repeat1($._furniture_clause),
    ),

    _furniture_clause: $ => choice(
      seq('at', field('position', $.point)),
      seq(
        'against',
        optional('wall'),
        field('against', $._reference),
      ),
      seq('segment', field('segment', $.segment)),
      seq('offset', field('offset', $._expression)),
      seq('side', field('side', $.identifier)),
      seq('in', field('room', $._reference)),
      'centered',
      seq('anchor', field('anchor', $.anchor)),
      'flush',
      seq('inset', field('inset', $._expression)),
      $._size_clause,
      $._label_clause,
      seq('rotate', field('rotate', $._expression)),
      seq('facing', field('facing', $._reference)),
      'mirror',
      seq(
        'clear',
        choice(
          seq(
            field('clear_side', constant($, 'front', 'sides', 'left', 'right')),
            field('clear', $._expression),
          ),
          field('clear_side', constant($, 'corners')),
        ),
        repeat(field('allow', $.allow)),
      ),
      seq('polygon', field('polygon', $.points)),
      field('seating', $.seating),
    ),

    // allow chair [within 300]
    allow: $ => seq(
      'allow',
      field('kind', $.identifier),
      optional(seq('within', field('within', $._expression))),
    ),

    // seating (top|right|bottom|left|edge from (x,y) to (x,y))
    //   stools 3 overhang 300 [clear behind 900]
    seating: $ => seq(
      'seating',
      choice(
        field('side', constant($, 'top', 'right', 'bottom', 'left')),
        seq('edge', 'from', field('from', $.point), 'to', field('to', $.point)),
      ),
      'stools',
      field('stools', $._expression),
      'overhang',
      field('overhang', $._expression),
      optional(seq('clear', 'behind', field('behind', $._expression))),
    ),

    anchor: _ => keywords(ANCHORS),

    // north | containing r.left | 2
    segment: $ => choice(
      constant($, 'north', 'south', 'east', 'west'),
      seq('containing', field('edge', $._reference)),
      $._expression,
    ),

    // dim [faces|clear] (x,y)->(x,y) [offset 600] [text ".."]
    // dim radius <wall> [segment 1] | dim diameter <room>
    dim: $ => seq(
      'dim',
      choice(
        seq(
          optional(field('reference', constant($, 'faces', 'clear'))),
          field('from', $.point),
          '->',
          field('to', $.point),
        ),
        seq(
          'radius',
          field('radius', $._reference),
          optional(seq('segment', field('segment', $.segment))),
        ),
        seq('diameter', field('diameter', $._reference)),
      ),
      repeat(choice(
        seq('offset', field('offset', $._expression)),
        seq('text', field('text', $.string)),
      )),
    ),

    // column [id=..] at (x,y) size WxH
    column: $ => seq(
      'column',
      optional($._id),
      repeat1($._box_clause),
    ),

    // stair [id=..] at (x,y) size WxH dir up [width 900] [rail left]
    // stair [id=..] dir up width 900 [rail left] { flight .. landing .. }
    stair: $ => seq(
      'stair',
      optional($._id),
      repeat1(choice($._box_clause, $._rail_clause)),
      optional(seq('{', repeat($.stair_piece), '}')),
    ),

    stair_piece: $ => seq(
      field('kind', choice('flight', 'landing')),
      repeat1(choice(
        seq('at', field('position', $.point)),
        $._size_clause,
        seq('risers', field('risers', $._expression)),
        seq('winders', field('winders', $._expression)),
        seq('turn', field('turn', constant($, 'left', 'right'))),
      )),
    ),

    // elevator [id=..] at (x,y) size WxH
    elevator: $ => seq(
      'elevator',
      optional($._id),
      repeat1($._box_clause),
    ),

    // escalator [id=..] at (x,y) size WxH dir up
    escalator: $ => seq(
      'escalator',
      optional($._id),
      repeat1($._box_clause),
    ),

    _box_clause: $ => choice(
      seq('at', field('position', $.point)),
      $._size_clause,
      seq('dir', field('direction', constant($, 'up', 'down'))),
      seq('width', field('width', $._expression)),
    ),

    // roof overhang 400 [verge 300] [wall <id> | wall (<id>, ...)] | roof polygon (x,y) ...
    //   [ridge x | rise up | edges eave verge ...] [pitch 30 ...]
    //   [up pitch 45 ...] [dormer up 1000 3000 eaves 4000 pitch 25] [status new]
    roof: $ => seq(
      'roof',
      choice(
        seq(
          'overhang',
          field('overhang', $._expression),
          optional(seq('verge', field('verge', $._expression))),
          optional(seq('wall', choice(
            field('wall', $._reference),
            field('walls', $.wall_list),
          ))),
        ),
        seq('polygon', field('polygon', $.points)),
      ),
      repeat(choice(
        seq('ridge', field('ridge', constant($, 'x', 'y'))),
        seq('rise', field('rise', constant($, 'up', 'down', 'left', 'right'))),
        seq('edges', repeat1(field('edge', $.roof_edge))),
        seq('pitch', field('pitch', $._expression)),
        seq('eaves', field('eaves', $._expression)),
        seq('ceiling', field('ceiling', $._expression)),
        seq('slope', field('slope', $._expression)),
        seq('flat', field('flat', $._expression)),
        field('side', $.roof_side),
        field('dormer', $.dormer),
        $._status_clause,
      )),
    ),

    // (wn, we, ws, ww): exterior walls a roof follows, in order round a ring
    wall_list: $ => seq('(', commaSep1(field('wall', $._reference)), ')'),

    // up pitch 45 eaves 2400 ceiling 2200: one side of a ridge roof
    roof_side: $ => prec.right(seq(
      field('side', constant($, 'up', 'down', 'left', 'right')),
      repeat1($._roof_side_clause),
    )),

    _roof_side_clause: $ => choice(
      seq('pitch', field('pitch', $._expression)),
      seq('eaves', field('eaves', $._expression)),
      seq('ceiling', field('ceiling', $._expression)),
    ),

    // dormer up 1000 3000 eaves 4000 pitch 25 [ceiling 2400]
    dormer: $ => prec.right(seq(
      'dormer',
      field('side', constant($, 'up', 'down', 'left', 'right')),
      field('from', $._expression),
      field('to', $._expression),
      repeat1($._roof_side_clause),
    )),

    roof_edge: _ => choice('eave', 'verge', 'wall'),

    // roof_window [id=..] at (x,y) width 800 length 1200 [roof <id>] [status new]
    roof_window: $ => seq(
      'roof_window',
      optional($._id),
      repeat1(choice(
        seq('at', field('position', $.point)),
        seq('width', field('width', $._expression)),
        seq('length', field('length', $._expression)),
        seq('roof', field('roof', $._reference)),
        $._status_clause,
      )),
    ),

    // void [id=..] (at (x,y) size WxH | polygon (x,y) ...) [rail left, top]
    void: $ => seq(
      'void',
      optional($._id),
      repeat1(choice(
        seq('at', field('position', $.point)),
        $._size_clause,
        $._polygon_clause,
        $._rail_clause,
      )),
    ),

    _rail_clause: $ => seq(
      'rail',
      field('rail', $.rail_edge),
      repeat(seq(optional(','), field('rail', $.rail_edge))),
    ),

    rail_edge: $ => choice(...RAIL_EDGES, $.number),

    // outdoor [id=..] lawn (at (x,y) size WxH | polygon ...) [label ".."] [rail ..]
    //   [steps down bottom risers 3 going 300 [drop 450]]
    outdoor: $ => seq(
      'outdoor',
      optional($._id),
      field('kind', $.identifier),
      repeat($._id),
      repeat1(choice(
        seq('at', field('position', $.point)),
        $._size_clause,
        $._polygon_clause,
        $._label_clause,
        $._rail_clause,
        field('steps', $.steps),
      )),
    ),

    // steps down bottom risers 3 going 300 [drop 450]
    steps: $ => prec.right(seq(
      'steps',
      field('direction', constant($, 'down', 'up')),
      field('side', constant($, 'top', 'bottom', 'left', 'right')),
      repeat1(choice(
        seq('risers', field('risers', $._expression)),
        seq('going', field('going', $._expression)),
        seq('drop', field('drop', $._expression)),
      )),
    )),

    // fence [id=..] [picket|panel|post] { (x,y) (x,y) [close] }
    fence: $ => seq(
      'fence',
      optional($._id),
      optional(field('style', $.identifier)),
      field('body', $.path),
    ),

    // route [id=..] ped (x,y) (x,y) [label ".."]
    route: $ => seq(
      'route',
      optional($._id),
      field('kind', $.identifier),
      field('points', $.points),
      optional(seq('label', field('label', $.string))),
    ),

    // walls from rooms exterior 200 partition 100 [status new] [{ ... }]
    walls_from_rooms: $ => seq(
      'walls',
      'from',
      'rooms',
      'exterior',
      field('exterior', $._expression),
      'partition',
      field('partition', $._expression),
      optional($._status_clause),
      optional(seq('{', repeat($._walls_clause), '}')),
    ),

    _walls_clause: $ => choice(
      $.except,
      $.open_between,
      $.wall_between,
    ),

    // except garage store
    except: $ => seq('except', repeat1(field('room', $.identifier))),

    // open [id=..] between a and b [width 900]
    open_between: $ => seq(
      'open',
      optional($._id),
      'between',
      field('between', $.identifier),
      'and',
      field('and', $.identifier),
      optional(seq('width', field('width', $._expression))),
    ),

    // between a and b thickness 150
    wall_between: $ => seq(
      'between',
      field('between', $.identifier),
      'and',
      field('and', $.identifier),
      'thickness',
      field('thickness', $._expression),
    ),

    // ------------------------------------------------------------------
    // Values

    // (x, y) or (x, y, z) in a terrain triangle
    point: $ => seq(
      '(',
      field('x', $._expression),
      ',',
      field('y', $._expression),
      optional(seq(',', field('z', $._expression))),
      ')',
    ),

    // 4000x3000 | W x H
    dimensions: $ => choice(
      $.dimension,
      seq(
        field('width', $._expression),
        'x',
        field('height', $._expression),
      ),
    ),

    // Number literals glued with "x": 4000x3000, 3.5mx4m
    dimension: _ => token(seq(NUMBER, 'x', NUMBER)),

    _expression: $ => choice(
      $.number,
      $.string,
      $.boolean,
      $.identifier,
      $.reference,
      $.array,
      $.call,
      $.subscript,
      $.if_expression,
      $.parenthesized_expression,
      $.unary_expression,
      $.binary_expression,
    ),

    _reference: $ => choice($.identifier, $.reference),

    // living.bottom, west.perimeter, axis.3
    reference: $ => seq(
      field('object', choice($.identifier, alias('axis', $.identifier), alias('face', $.identifier))),
      repeat1(seq(
        token.immediate('.'),
        field('property', alias(token.immediate(/[A-Za-z_][A-Za-z0-9_]*|[0-9]+/), $.property)),
      )),
    ),

    array: $ => seq('[', commaSep($._expression), ']'),

    // A name followed by "(" is always a call, also where a point
    // could follow an expression: "radius R (0,0)" calls R
    call: $ => prec(PREC.postfix, seq(
      field('function', $.identifier),
      field('arguments', $.arguments),
    )),

    arguments: $ => seq('(', commaSep($._expression), ')'),

    subscript: $ => prec(PREC.postfix, seq(
      field('value', $._expression),
      '[',
      field('index', $._expression),
      ']',
    )),

    // if cond { a } else { b }
    if_expression: $ => seq(
      'if',
      field('condition', $._expression),
      '{',
      field('consequence', $._expression),
      '}',
      'else',
      '{',
      field('alternative', $._expression),
      '}',
    ),

    parenthesized_expression: $ => seq('(', $._expression, ')'),

    unary_expression: $ => prec(PREC.unary, seq(
      field('operator', choice('-', '+', '!')),
      field('operand', $._expression),
    )),

    binary_expression: $ => {
      /** @type {[number, RuleOrLiteral][]} */
      const table = [
        [PREC.or, '||'],
        [PREC.and, '&&'],
        [PREC.equality, choice('==', '!=')],
        [PREC.comparison, choice('<', '>', '<=', '>=')],
        [PREC.range, '..'],
        [PREC.additive, choice('+', '-')],
        [PREC.multiplicative, choice('*', '/', '%')],
      ];
      return choice(...table.map(([precedence, operator]) => prec.left(precedence, seq(
        field('left', $._expression),
        field('operator', operator),
        field('right', $._expression),
      ))));
    },

    number: _ => NUMBER,

    boolean: _ => choice('true', 'false'),

    string: $ => seq(
      '"',
      repeat(choice(
        $.string_content,
        $.escape_sequence,
        $.interpolation,
      )),
      token.immediate('"'),
    ),

    string_content: _ => token.immediate(prec(1, /[^"\\{\r\n]+/)),

    escape_sequence: _ => token.immediate(seq('\\', /[^\r\n]/)),

    // "{expression}" inside a string
    interpolation: $ => seq(
      token.immediate('{'),
      $._expression,
      '}',
    ),

    identifier: _ => /[A-Za-z_][A-Za-z0-9_]*/,

    comment: _ => token(seq('#', /[^\r\n]*/)),
  },
});
