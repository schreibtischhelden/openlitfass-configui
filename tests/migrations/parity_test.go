package instance

// Parity harness for the config UI's migrations (site/assets/migrations.js in
// openlitfass-configui). scripts/test.sh copies this file into
// backend/internal/instance/ of an openlitfass checkout and runs it there: the
// core must refuse every instance.json of $CONFIGUI_MIGRATIONS as it was
// before the migration and load it as it is afterwards. The unit tests check
// that the migrations turn one into the other, so a core that asks for a
// version without a step fails here.

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func TestConfigUIMigrations(t *testing.T) {
	path := os.Getenv("CONFIGUI_MIGRATIONS")
	if path == "" {
		t.Skip("CONFIGUI_MIGRATIONS not set")
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		Name   string            `json:"name"`
		Before map[string]string `json:"before"`
		After  map[string]string `json:"after"`
	}
	if err := json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	if len(cases) == 0 {
		t.Fatal("no cases")
	}
	write := func(t *testing.T, files map[string]string) string {
		t.Helper()
		dir := t.TempDir()
		if err := os.WriteFile(filepath.Join(dir, "instance.json"), []byte(files["instance.json"]), 0o600); err != nil {
			t.Fatal(err)
		}
		return dir
	}
	for _, c := range cases {
		t.Run(c.Name, func(t *testing.T) {
			var outdated *SchemaError
			if err := CheckSchema(write(t, c.Before), "dev"); !errors.As(err, &outdated) {
				t.Errorf("before the migration: got %v, want a SchemaError", err)
			}
			dir := write(t, c.After)
			if err := CheckSchema(dir, "dev"); err != nil {
				t.Errorf("after the migration: %v", err)
			}
			if _, err := Load(dir); err != nil {
				t.Errorf("after the migration: %v", err)
			}
		})
	}
}
