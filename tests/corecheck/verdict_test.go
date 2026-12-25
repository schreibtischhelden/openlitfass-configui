package sources

// Parity harness for the config UI's check of a loaded instance
// (site/assets/corecheck.js in openlitfass-configui). scripts/test.sh copies
// this file into backend/internal/sources/ of an openlitfass checkout and
// runs it there: every case of $CONFIGUI_CORECHECK is an instance (its files as
// JSON values) and one of them, which the core must accept ("ok") or refuse
// ("rejected") as the case says. The unit tests of the config UI hold the
// check to the same verdicts.

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"openlitfass/backend/internal/categories"
	"openlitfass/backend/internal/config"
	"openlitfass/backend/internal/days"
	"openlitfass/backend/internal/instance"
	"openlitfass/backend/internal/logging"
	"openlitfass/backend/internal/model"
	"openlitfass/backend/internal/places"
	"openlitfass/backend/internal/settings"
)

// configUIVerdict loads file of the instance in dir the way the commands do.
func configUIVerdict(dir, file string) error {
	path := filepath.Join(dir, filepath.FromSlash(file))
	holidays := filepath.Join(dir, "holidays.json")
	now := time.Now()
	switch {
	case file == "instance.json":
		if err := instance.CheckSchema(dir, "dev"); err != nil {
			return err
		}
		inst, err := instance.Load(dir)
		if err != nil {
			return err
		}
		_, err = settings.Resolve(inst.Config, settings.Flags{})
		return err
	case file == "categories.json":
		_, err := categories.Load(path)
		return err
	case file == "places.json":
		// as the site build reads it (site.writePlaces)
		pl, err := places.Load(path, model.SystemClock(time.UTC))
		if err != nil || pl == nil || pl.PublicHolidays == "" {
			return err
		}
		_, err = days.HolidayDates(holidays, pl.PublicHolidays, now, now.AddDate(1, 0, 0))
		return err
	case strings.HasPrefix(file, "sources/"):
		loaded, err := config.LoadDir(filepath.Dir(path))
		if err != nil {
			return err
		}
		for _, s := range loaded.Skipped {
			if s.Path == path {
				return s.Err
			}
		}
		for _, c := range loaded.Configs {
			if c.Path == path && newTypedSource(c, Run{}) == nil {
				return errors.New("unknown type")
			}
		}
		return nil
	case strings.HasPrefix(file, "inbox/"):
		lists, err := days.LoadLists(holidays)
		if err != nil {
			return err
		}
		_, _, err = parseInboxFile(path, now.UTC(), now.UTC().Format("2006-01-02"), lists, logging.OrDiscard(nil))
		return err
	}
	return errors.New("no such kind of file")
}

func TestConfigUICoreCheck(t *testing.T) {
	path := os.Getenv("CONFIGUI_CORECHECK")
	if path == "" {
		t.Skip("CONFIGUI_CORECHECK not set")
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		Name  string                     `json:"name"`
		File  string                     `json:"file"`
		Files map[string]json.RawMessage `json:"files"`
		Want  string                     `json:"want"`
	}
	if err := json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	if len(cases) == 0 {
		t.Fatal("no cases")
	}
	for _, k := range os.Environ() {
		if name, _, _ := strings.Cut(k, "="); strings.HasPrefix(name, "OL_") {
			t.Setenv(name, "")
		}
	}
	for _, c := range cases {
		t.Run(c.Name, func(t *testing.T) {
			dir := t.TempDir()
			for name, raw := range c.Files {
				target := filepath.Join(dir, filepath.FromSlash(name))
				if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
					t.Fatal(err)
				}
				// the format the core asks for, so that a new one needs no new cases
				text := strings.ReplaceAll(string(raw), "{schemaVersion}", instance.MinSchemaVersion)
				if err := os.WriteFile(target, []byte(text), 0o600); err != nil {
					t.Fatal(err)
				}
			}
			err := configUIVerdict(dir, c.File)
			got := "ok"
			if err != nil {
				got = "rejected"
			}
			if got != c.Want {
				t.Errorf("%s: the core says %s (%v), the case wants %s", c.File, got, err, c.Want)
			}
		})
	}
}
