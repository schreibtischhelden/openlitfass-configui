package settings_test

// Parity harness for the config UI's instance.json form (site/pages/instance.md
// and site/assets/kinds/instance/ in openlitfass-configui). scripts/test.sh copies
// this file into backend/internal/settings/ of an openlitfass checkout and
// runs it there: for every limit in $CONFIGUI_LIMITS it checks that the core
// accepts the field name, accepts the bounds, rejects values just outside
// them and uses the default the form shows; and that logClientIp, logFormat
// and logLevel take exactly the values the form offers, with its defaults.

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"openlitfass/backend/internal/instance"
	"openlitfass/backend/internal/settings"
)

type configUILimit struct {
	Key     string `json:"key"`
	Min     int    `json:"min"`
	Max     int    `json:"max"`
	Default int    `json:"default"`
}

func resolveFile(t *testing.T, doc string) (settings.Settings, error) {
	t.Helper()
	var c instance.Config
	dec := json.NewDecoder(bytes.NewReader([]byte(doc)))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&c); err != nil {
		t.Fatalf("instance.json %s: %v", doc, err)
	}
	return settings.Resolve(c, settings.Flags{})
}

func clearConfigUIEnv(t *testing.T) {
	t.Helper()
	for _, k := range os.Environ() {
		if name, _, _ := strings.Cut(k, "="); strings.HasPrefix(name, "OL_") {
			t.Setenv(name, "")
		}
	}
}

func effective(s settings.Settings, key string) int {
	l := s.Serve()
	if key == "shutdownDelaySeconds" {
		return int(s.ShutdownDelay.Value / time.Second)
	}
	switch key {
	case "headerTimeoutSeconds":
		return int(l.HeaderTimeout / time.Second)
	case "bodyTimeoutSeconds":
		return int(l.BodyTimeout / time.Second)
	case "idleTimeoutSeconds":
		return int(l.IdleTimeout / time.Second)
	case "stallTimeoutSeconds":
		return int(l.StallTimeout / time.Second)
	case "crowdedStallTimeoutSeconds":
		return int(l.CrowdedStallTimeout / time.Second)
	case "minRateGraceSeconds":
		return int(l.MinRateGrace / time.Second)
	case "minRateBytesPerSecond":
		return int(l.MinRate)
	case "maxHeaderBytes":
		return l.MaxHeaderBytes
	}
	return -1
}

func TestConfigUIInstanceParity(t *testing.T) {
	path := os.Getenv("CONFIGUI_LIMITS")
	if path == "" {
		t.Skip("CONFIGUI_LIMITS not set")
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var limits []configUILimit
	if err := json.Unmarshal(raw, &limits); err != nil {
		t.Fatal(err)
	}
	for _, l := range limits {
		t.Run(l.Key, func(t *testing.T) {
			clearConfigUIEnv(t)
			def, err := resolveFile(t, "{}")
			if err != nil {
				t.Fatal(err)
			}
			if got := effective(def, l.Key); got != l.Default {
				t.Errorf("the core's default is %d, the form says %d", got, l.Default)
			}
			for _, v := range []int{l.Min, l.Max} {
				s, err := resolveFile(t, fmt.Sprintf(`{"%s": %d}`, l.Key, v))
				if err != nil {
					t.Errorf("%d rejected: %v", v, err)
				} else if got := effective(s, l.Key); got != v {
					t.Errorf("%d resolves to %d", v, got)
				}
			}
			for _, v := range []int{l.Min - 1, l.Max + 1} {
				if _, err := resolveFile(t, fmt.Sprintf(`{"%s": %d}`, l.Key, v)); err == nil || !strings.Contains(err.Error(), l.Key) {
					t.Errorf("%d: error = %v, want one naming %s", v, err, l.Key)
				}
			}
		})
	}
	t.Run("languages", func(t *testing.T) {
		clearConfigUIEnv(t)
		raw, err := os.ReadFile(filepath.Join(filepath.Dir(path), "languages.json"))
		if err != nil {
			t.Fatal(err)
		}
		var l struct {
			Default     string   `json:"default"`
			Interface   []string `json:"interface"`
			ValidTags   []string `json:"validTags"`
			InvalidTags []string `json:"invalidTags"`
		}
		if err := json.Unmarshal(raw, &l); err != nil {
			t.Fatal(err)
		}
		if got := instance.InterfaceLanguages(); !slices.Equal(got, l.Interface) {
			t.Errorf("the core ships %v, the form offers %v", got, l.Interface)
		}
		if def, _ := resolveFile(t, "{}"); def.Language.Value != l.Default || def.Languages.Value != "" {
			t.Errorf("default %q and %q, the form says %q and none", def.Language.Value, def.Languages.Value, l.Default)
		}
		for _, v := range l.ValidTags {
			if _, err := resolveFile(t, fmt.Sprintf(`{"language": %q}`, v)); err != nil {
				t.Errorf("language %s rejected: %v", v, err)
			}
		}
		for _, v := range l.InvalidTags {
			if _, err := resolveFile(t, fmt.Sprintf(`{"language": %q}`, v)); err == nil {
				t.Errorf("language %s accepted", v)
			}
		}
		for _, v := range l.Interface {
			other := "fr"
			s, err := resolveFile(t, fmt.Sprintf(`{"language": %q, "languages": [%q]}`, other, v))
			if err != nil || s.Languages.Value != v {
				t.Errorf("languages [%s]: %v, resolves to %q", v, err, s.Languages.Value)
			}
			if _, err := resolveFile(t, fmt.Sprintf(`{"language": %q, "languages": [%q]}`, v, v)); err == nil {
				t.Errorf("%s accepted as language and further language", v)
			}
			if _, err := resolveFile(t, fmt.Sprintf(`{"language": "fr", "languages": [%q, %q]}`, v, v)); err == nil {
				t.Errorf("%s accepted twice", v)
			}
		}
		if _, err := resolveFile(t, `{"languages": ["fr"]}`); err == nil {
			t.Error("a language without texts accepted")
		}
	})
	t.Run("logClientIp", func(t *testing.T) {
		clearConfigUIEnv(t)
		for _, v := range []string{"truncated", "full", "off"} {
			s, err := resolveFile(t, fmt.Sprintf(`{"logClientIp": %q}`, v))
			if err != nil || s.LogClientIP.Value != v {
				t.Errorf("%s: %v, %+v", v, err, s.LogClientIP)
			}
		}
		if _, err := resolveFile(t, `{"logClientIp": "bogus"}`); err == nil {
			t.Error("bogus accepted")
		}
		if def, _ := resolveFile(t, "{}"); def.LogClientIP.Value != "truncated" {
			t.Errorf("default %q, the form says truncated", def.LogClientIP.Value)
		}
	})
	for _, c := range []struct {
		key, def string
		values   []string
		get      func(settings.Settings) string
	}{
		{"logFormat", "text", []string{"text", "json"}, func(s settings.Settings) string { return s.LogFormat.Value }},
		{"logLevel", "info", []string{"debug", "info", "warn", "error"}, func(s settings.Settings) string { return s.LogLevel.Value }},
	} {
		t.Run(c.key, func(t *testing.T) {
			clearConfigUIEnv(t)
			for _, v := range c.values {
				s, err := resolveFile(t, fmt.Sprintf(`{"%s": %q}`, c.key, v))
				if err != nil || c.get(s) != v {
					t.Errorf("%s: %v, resolves to %q", v, err, c.get(s))
				}
			}
			if _, err := resolveFile(t, fmt.Sprintf(`{"%s": "bogus"}`, c.key)); err == nil || !strings.Contains(err.Error(), c.key) {
				t.Errorf("bogus: error = %v, want one naming %s", err, c.key)
			}
			if def, _ := resolveFile(t, "{}"); c.get(def) != c.def {
				t.Errorf("default %q, the form says %s", c.get(def), c.def)
			}
		})
	}
}
