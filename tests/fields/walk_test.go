package sources

// Field list of the core's config structs, for the config UI's field parity
// test (tests/fields/fields.js in openlitfass-configui). scripts/test.sh
// copies this file, with the package clause rewritten, into two packages of
// an openlitfass checkout: the types to walk are partly unexported.

import (
	"encoding/json"
	"os"
	"reflect"
	"sort"
	"strings"
	"testing"
)

// configUIFields are the JSON paths of the fields of t: nested objects with a
// dot, "*" for every element of a list or key of a map.
func configUIFields(t reflect.Type) []string {
	set := map[string]bool{}
	configUIWalk(t, "", set)
	out := make([]string, 0, len(set))
	for p := range set {
		out = append(out, p)
	}
	sort.Strings(out)
	return out
}

func configUIWalk(t reflect.Type, path string, out map[string]bool) {
	for t.Kind() == reflect.Pointer {
		t = t.Elem()
	}
	switch t.Kind() {
	case reflect.Struct:
		fields := map[string]reflect.Type{}
		configUIStructFields(t, fields)
		if len(fields) == 0 { // e.g. time.Time
			out[path] = true
		}
		for name, ft := range fields {
			configUIWalk(ft, configUIJoin(path, name), out)
		}
	case reflect.Slice, reflect.Array, reflect.Map:
		elem := t.Elem()
		for elem.Kind() == reflect.Pointer {
			elem = elem.Elem()
		}
		if elem.Kind() == reflect.Struct {
			configUIWalk(elem, configUIJoin(path, "*"), out)
		} else if path == "" {
			out["*"] = true
		} else {
			out[path] = true // a list or map of plain values is one field
		}
	default:
		out[path] = true
	}
}

// configUIStructFields collects the JSON fields of a struct, those of
// embedded structs first so that the outer ones win, as in encoding/json.
func configUIStructFields(t reflect.Type, out map[string]reflect.Type) {
	for i := range t.NumField() {
		f := t.Field(i)
		if f.Anonymous && f.Tag.Get("json") == "" && f.Type.Kind() == reflect.Struct {
			configUIStructFields(f.Type, out)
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
		out[name] = f.Type
	}
}

func configUIJoin(path, name string) string {
	if path == "" {
		return name
	}
	return path + "." + name
}

// configUIWrite appends one assignment per kind to the script
// $CONFIGUI_FIELDS.
func configUIWrite(t *testing.T, kinds map[string]reflect.Type) {
	t.Helper()
	f, err := os.OpenFile(os.Getenv("CONFIGUI_FIELDS"), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	for kind, typ := range kinds {
		fields, err := json.Marshal(configUIFields(typ))
		if err != nil {
			t.Fatal(err)
		}
		if _, err := f.WriteString("window.CORE_FIELDS[" + `"` + kind + `"] = ` + string(fields) + ";\n"); err != nil {
			t.Fatal(err)
		}
	}
}
