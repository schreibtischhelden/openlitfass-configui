package sources

// Field names and JSON types of the core's config structs, for the config
// UI's check of a loaded instance (site/assets/coreschema.js in
// openlitfass-configui). scripts/test.sh copies this file, with the package
// clause rewritten, into two packages of an openlitfass checkout: the types
// to walk are partly unexported.
//
// A node is "s" (string), "b" (bool), "i" (integer), "u" (unsigned integer),
// "f" (number), "*" (anything), {"l": node} (list), {"m": node} (map),
// {"o": fields} (object) or {"c": fields} (a type that decodes itself, such
// as a rule that is also accepted as a plain string).

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

var configUIUnmarshaler = reflect.TypeFor[json.Unmarshaler]()

func configUISchema(t reflect.Type) any {
	for t.Kind() == reflect.Pointer {
		t = t.Elem()
	}
	if reflect.PointerTo(t).Implements(configUIUnmarshaler) {
		if t.Kind() == reflect.Struct {
			return map[string]any{"c": configUISchemaFields(t)}
		}
		return "*"
	}
	switch t.Kind() {
	case reflect.String:
		return "s"
	case reflect.Bool:
		return "b"
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		return "i"
	case reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64:
		return "u"
	case reflect.Float32, reflect.Float64:
		return "f"
	case reflect.Slice, reflect.Array:
		return map[string]any{"l": configUISchema(t.Elem())}
	case reflect.Map:
		return map[string]any{"m": configUISchema(t.Elem())}
	case reflect.Struct:
		return map[string]any{"o": configUISchemaFields(t)}
	default:
		return "*"
	}
}

// configUISchemaFields collects the JSON fields of a struct, those of
// embedded structs first so that the outer ones win, as in encoding/json.
func configUISchemaFields(t reflect.Type) map[string]any {
	out := map[string]any{}
	for i := range t.NumField() {
		f := t.Field(i)
		if f.Anonymous && f.Tag.Get("json") == "" && f.Type.Kind() == reflect.Struct {
			for name, node := range configUISchemaFields(f.Type) {
				out[name] = node
			}
		}
	}
	for i := range t.NumField() {
		f := t.Field(i)
		name, _, _ := strings.Cut(f.Tag.Get("json"), ",")
		if !f.IsExported() || name == "-" || (f.Anonymous && name == "") {
			continue
		}
		if name == "" {
			name = f.Name
		}
		out[name] = configUISchema(f.Type)
	}
	return out
}

// configUISchemaWrite writes one file per kind, <kind>.json, to the
// directory $CONFIGUI_SCHEMA.
func configUISchemaWrite(t *testing.T, kinds map[string]reflect.Type) {
	t.Helper()
	dir := os.Getenv("CONFIGUI_SCHEMA")
	if dir == "" {
		t.Skip("CONFIGUI_SCHEMA not set")
	}
	for kind, typ := range kinds {
		data, err := json.Marshal(configUISchema(typ))
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, kind+".json"), data, 0o644); err != nil {
			t.Fatal(err)
		}
	}
}
