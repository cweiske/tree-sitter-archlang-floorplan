; Components and value-functions

(component
  name: (identifier) @name) @definition.function

(function_definition
  name: (identifier) @name) @definition.function

; Rooms, named by their id

(room
  id: (identifier) @name) @definition.room

(strip_room
  id: (identifier) @name) @definition.room

; Other elements with an id

[
  (wall
    id: (identifier) @name)
  (door
    id: (identifier) @name)
  (window
    id: (identifier) @name)
  (opening
    id: (identifier) @name)
  (furniture
    id: (identifier) @name)
  (column
    id: (identifier) @name)
  (stair
    id: (identifier) @name)
  (elevator
    id: (identifier) @name)
  (escalator
    id: (identifier) @name)
  (roof_window
    id: (identifier) @name)
  (void
    id: (identifier) @name)
  (outdoor
    id: (identifier) @name)
  (fence
    id: (identifier) @name)
  (route
    id: (identifier) @name)
  (open_between
    id: (identifier) @name)
] @definition.element

; Zones, component instances and sections

(zone
  name: (identifier) @name) @definition.zone

(place
  name: (identifier) @name) @definition.instance

(section
  name: (_) @name) @definition.section

; Component and function calls

(component_call
  name: (identifier) @name) @reference.call

(place
  component: (identifier) @name) @reference.call

(call
  function: (identifier) @name) @reference.call
