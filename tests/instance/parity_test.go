package settings_test

// Parity harness for the limits of instance.json in the schema of the config
// UI (site/assets/schema/fields/instance.js in openlitfass-configui).
// scripts/test.sh copies this file into backend/internal/settings/ of an
// openlitfass checkout, writes the entries of the schema to $CONFIGUI_LIMITS
// (limits.html) and runs it there. For every entry it checks that the core
// accepts the bounds and the choices, rejects values outside them, uses the
// default and reads the OL_ variable of the entry. A second test changes the
// entries and expects each change to be found.

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"openlitfass/backend/internal/instance"
	"openlitfass/backend/internal/model"
	"openlitfass/backend/internal/settings"
)

// configUIEntry is an entry of the schema. Type is b, i, s or list.
type configUIEntry struct {
	Key       string   `json:"key"`
	Type      string   `json:"type"`
	Min       *int     `json:"min"`
	Max       *int     `json:"max"`
	ZeroUnset bool     `json:"zeroUnset"`
	Default   any      `json:"default"`
	Choices   []string `json:"choices"`
	Env       string   `json:"env"`
}

func inSeconds(d time.Duration) any { return int(d / time.Second) }
func inMinutes(d time.Duration) any { return int(d / time.Minute) }

// configUIValues are the effective values in the units of instance.json.
var configUIValues = map[string]func(settings.Settings) any{
	"language":                   func(s settings.Settings) any { return s.Language.Value },
	"languages":                  func(s settings.Settings) any { return s.Languages.Value },
	"contentLanguage":            contentLanguage,
	"mapTiles":                   func(s settings.Settings) any { return s.MapTiles.Value },
	"staticPages":                func(s settings.Settings) any { return s.StaticPages.Value },
	"sitemap":                    func(s settings.Settings) any { return s.Sitemap.Value },
	"embed":                      func(s settings.Settings) any { return s.Embed.Value },
	"userAgentContact":           func(s settings.Settings) any { return s.UserAgentContact.Value },
	"fetchIntervalMinutes":       func(s settings.Settings) any { return inMinutes(s.FetchInterval.Value) },
	"fetchTimeoutMinutes":        func(s settings.Settings) any { return inMinutes(s.FetchTimeout.Value) },
	"maxEventsPerSource":         func(s settings.Settings) any { return s.MaxEvents.Value },
	"daysAhead":                  func(s settings.Settings) any { return s.DaysAhead.Value },
	"defaultDuration":            func(s settings.Settings) any { return s.DefaultDuration.Value },
	"durationStep": func(s settings.Settings) any { return s.DurationStep.Value },
	"durationExtra": func(s settings.Settings) any { return s.DurationExtra.Value },
	"showEstimatedEnd":           func(s settings.Settings) any { return s.ShowEstimatedEnd.Value },
	"httpCache":                  func(s settings.Settings) any { return s.HTTPCache.Value },
	"httpCacheMaxMB":             func(s settings.Settings) any { return s.HTTPCacheMaxMB.Value },
	"allowPrivateAddresses":      func(s settings.Settings) any { return s.AllowPrivate.Value },
	"maxConnections":             func(s settings.Settings) any { return s.MaxConnections.Value },
	"maxConnectionsPerClient":    func(s settings.Settings) any { return s.MaxConnectionsPerClient.Value },
	"headerTimeoutSeconds":       func(s settings.Settings) any { return inSeconds(s.HeaderTimeout.Value) },
	"bodyTimeoutSeconds":         func(s settings.Settings) any { return inSeconds(s.BodyTimeout.Value) },
	"idleTimeoutSeconds":         func(s settings.Settings) any { return inSeconds(s.IdleTimeout.Value) },
	"stallTimeoutSeconds":        func(s settings.Settings) any { return inSeconds(s.StallTimeout.Value) },
	"crowdedStallTimeoutSeconds": func(s settings.Settings) any { return inSeconds(s.CrowdedStallTimeout.Value) },
	"minRateGraceSeconds":        func(s settings.Settings) any { return inSeconds(s.MinRateGrace.Value) },
	"minRateBytesPerSecond":      func(s settings.Settings) any { return s.MinRate.Value },
	"maxHeaderBytes":             func(s settings.Settings) any { return s.MaxHeaderBytes.Value },
	"shutdownDelaySeconds":       func(s settings.Settings) any { return inSeconds(s.ShutdownDelay.Value) },
	"logClientIp":                func(s settings.Settings) any { return s.LogClientIP.Value },
	"publicHealthz":              func(s settings.Settings) any { return s.PublicHealthz.Value },
	"metrics":                    func(s settings.Settings) any { return s.Metrics.Value },
	"detailedStatus":             func(s settings.Settings) any { return s.DetailedStatus.Value },
	"logFormat":                  func(s settings.Settings) any { return s.LogFormat.Value },
	"logLevel":                   func(s settings.Settings) any { return s.LogLevel.Value },
}

// configUIPlain are the defaults of the keys without a variable; they are no
// settings, the packages that use them apply the default.
var configUIPlain = map[string]any{
	"timezone":    model.DefaultTimezone,
	"showVersion": instance.Config{}.ShowVersion,
	"fuzzyMerge":  instance.Config{}.FuzzyMerge,
	"mapMaxZoom":  highestZoom(instance.Config{}),
}

func highestZoom(c instance.Config) int {
	_, highest := c.MapZoom()
	return highest
}

// configUILoaded are the numbers that instance.Load checks: no settings, and
// so without a variable.
var configUILoaded = map[string]func(instance.Config) *int{
	"mapMinZoom": func(c instance.Config) *int { return c.MapMinZoom },
	"mapMaxZoom": func(c instance.Config) *int { return c.MapMaxZoom },
	"mapBorder":  func(c instance.Config) *int { return &c.MapBorder },
}

// numberIn returns the value the core has for the number key of doc, a file
// with nothing else in it.
func numberIn(t *testing.T, key string, n int) (any, error) {
	t.Helper()
	loaded, ok := configUILoaded[key]
	if !ok {
		s, err := resolveFile(t, fmt.Sprintf(`{"%s": %d}`, key, n))
		if err != nil {
			return nil, err
		}
		return configUIValues[key](s), nil
	}
	dir := t.TempDir()
	doc := fmt.Sprintf(`{"schemaVersion": %q, "name": "Kiez", "%s": %d}`, instance.MinSchemaVersion, key, n)
	if err := os.WriteFile(filepath.Join(dir, "instance.json"), []byte(doc), 0o600); err != nil {
		t.Fatal(err)
	}
	inst, err := instance.Load(dir)
	if err != nil {
		return nil, err
	}
	return *loaded(inst.Config), nil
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

// same compares a value of the core with one from JSON, where every number is
// a float64.
func same(core, entry any) bool {
	if n, ok := entry.(float64); ok {
		entry = int(n)
	}
	return reflect.DeepEqual(core, entry)
}

// contentLanguage is "" by default: then it follows the language.
func contentLanguage(s settings.Settings) any {
	if s.ContentLanguage.Source == "language" {
		return ""
	}
	return s.ContentLanguage.Value
}

func defaultProblems(t *testing.T, e configUIEntry) []string {
	t.Helper()
	value, isSetting := configUIValues[e.Key]
	if !isSetting {
		plain, ok := configUIPlain[e.Key]
		if (ok || e.Default != nil) && !same(plain, e.Default) {
			return []string{fmt.Sprintf("the core's default is %v, the schema says %v", plain, e.Default)}
		}
		return nil
	}
	s, err := resolveFile(t, "{}")
	if err != nil {
		t.Fatal(err)
	}
	got := value(s)
	// without a default in the schema the core has none either: "", or 0 for a
	// number that reads 0 as not set
	if e.Default == nil && (got == "" || e.ZeroUnset && got == 0) || same(got, e.Default) {
		return nil
	}
	return []string{fmt.Sprintf("the core's default is %v, the schema says %v", got, e.Default)}
}

func limitProblems(t *testing.T, e configUIEntry) []string {
	t.Helper()
	if e.Type != "i" {
		return nil
	}
	if e.Min == nil || e.Max == nil || configUIValues[e.Key] == nil && configUILoaded[e.Key] == nil {
		return []string{"a number needs min, max and a value in configUIValues or configUILoaded"}
	}
	var p []string
	for _, v := range []int{*e.Min, *e.Max} {
		got, err := numberIn(t, e.Key, v)
		if err != nil {
			p = append(p, fmt.Sprintf("%d rejected: %v", v, err))
		} else if got != v {
			p = append(p, fmt.Sprintf("%d resolves to %v", v, got))
		}
	}
	below := *e.Min - 1
	if e.ZeroUnset && below == 0 {
		got, err := numberIn(t, e.Key, 0)
		if err != nil || !same(got, e.Default) && !(e.Default == nil && got == 0) {
			p = append(p, fmt.Sprintf("0 does not count as not set: %v", err))
		}
		below = -1
	}
	for _, v := range []int{below, *e.Max + 1} {
		if _, err := numberIn(t, e.Key, v); err == nil || !strings.Contains(err.Error(), e.Key) {
			p = append(p, fmt.Sprintf("%d: error = %v, want one naming %s", v, err, e.Key))
		}
	}
	return p
}

func choiceProblems(t *testing.T, e configUIEntry) []string {
	t.Helper()
	if e.Type != "s" || e.Choices == nil {
		return nil
	}
	var p []string
	for _, v := range e.Choices {
		// anyCase of the schema: in any case and with spaces
		for _, written := range []string{v, " " + strings.ToUpper(v) + " "} {
			s, err := resolveFile(t, fmt.Sprintf(`{"%s": %q}`, e.Key, written))
			if err != nil || configUIValues[e.Key](s) != v {
				p = append(p, fmt.Sprintf("%q: %v", written, err))
			}
		}
	}
	_, err := resolveFile(t, fmt.Sprintf(`{"%s": "bogus"}`, e.Key))
	if err == nil || !strings.Contains(err.Error(), e.Key) {
		return append(p, fmt.Sprintf("bogus: error = %v, want one naming %s", err, e.Key))
	}
	// the message lists what the core takes: "(want text or json)"
	_, wanted, _ := strings.Cut(err.Error(), "(want ")
	for _, word := range strings.FieldsFunc(wanted, func(r rune) bool { return strings.ContainsRune(" ,()", r) }) {
		if word != "or" && !slices.Contains(e.Choices, word) {
			p = append(p, fmt.Sprintf("the core also takes %s", word))
		}
	}
	return p
}

// pair returns an instance.json that sets the key and another value for its
// variable.
func pair(e configUIEntry) (doc, env string) {
	switch {
	case e.Key == "language":
		return `{"language": "de"}`, "en"
	case e.Key == "contentLanguage":
		return `{"contentLanguage": "de"}`, "en"
	case e.Key == "languages":
		return `{"language": "fr", "languages": ["de"]}`, "en"
	case e.Key == "mapTiles":
		return `{"mapTiles": "tiles/{z}/{x}/{y}.webp"}`, "https://tiles.example/{z}/{x}/{y}.png"
	case e.Type == "b":
		return fmt.Sprintf(`{"%s": true}`, e.Key), "false"
	case e.Type == "i":
		env = fmt.Sprint(*e.Max)
		if strings.HasSuffix(e.Key, "Seconds") {
			env += "s"
		} else if strings.HasSuffix(e.Key, "Minutes") {
			env += "m"
		}
		return fmt.Sprintf(`{"%s": %d}`, e.Key, *e.Min), env
	case len(e.Choices) > 1:
		return fmt.Sprintf(`{"%s": %q}`, e.Key, e.Choices[0]), e.Choices[1]
	}
	return fmt.Sprintf(`{"%s": "mailto:a@kiez.test"}`, e.Key), "mailto:b@kiez.test"
}

// envProblems: the core reports a variable that differs from its key.
func envProblems(t *testing.T, e configUIEntry) []string {
	t.Helper()
	if _, isSetting := configUIValues[e.Key]; e.Env == "" {
		if isSetting {
			return []string{"the core has a variable for it, the schema has none"}
		}
		return nil
	}
	doc, value := pair(e)
	t.Setenv(e.Env, value)
	defer t.Setenv(e.Env, "")
	s, err := resolveFile(t, doc)
	if err != nil {
		return []string{fmt.Sprintf("%s=%s with %s: %v", e.Env, value, doc, err)}
	}
	for _, c := range s.Conflicts {
		if c.Env == e.Env && c.Key == e.Key {
			return nil
		}
	}
	return []string{fmt.Sprintf("%s does not override it", e.Env)}
}

func entryProblems(t *testing.T, e configUIEntry) []string {
	t.Helper()
	return slices.Concat(defaultProblems(t, e), limitProblems(t, e), choiceProblems(t, e), envProblems(t, e))
}

func readConfigUI(t *testing.T, variable string, into any) {
	t.Helper()
	path := os.Getenv(variable)
	if path == "" {
		t.Skip(variable + " not set")
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal(raw, into); err != nil {
		t.Fatalf("%s: %v", path, err)
	}
}

func TestConfigUIInstanceParity(t *testing.T) {
	var entries []configUIEntry
	readConfigUI(t, "CONFIGUI_LIMITS", &entries)
	clearConfigUIEnv(t)
	seen := map[string]configUIEntry{}
	for _, e := range entries {
		seen[e.Key] = e
		t.Run(e.Key, func(t *testing.T) {
			for _, problem := range entryProblems(t, e) {
				t.Error(problem)
			}
		})
	}
	for key := range configUIValues {
		if _, ok := seen[key]; !ok {
			t.Errorf("the schema has no entry for %s", key)
		}
	}
	t.Run("language tags", func(t *testing.T) { checkLanguages(t, seen["languages"].Choices) })
}

// a changed copy of the entries, as a changed core would look from the schema
func TestConfigUIInstanceParityFindsChanges(t *testing.T) {
	var entries []configUIEntry
	readConfigUI(t, "CONFIGUI_LIMITS", &entries)
	clearConfigUIEnv(t)
	moved := func(n *int, by int) *int { v := *n + by; return &v }
	for _, e := range entries {
		changes := map[string]configUIEntry{}
		change := func(name string, apply func(*configUIEntry)) {
			c := e
			apply(&c)
			changes[name] = c
		}
		switch v := e.Default.(type) {
		case float64:
			change("another default", func(c *configUIEntry) { c.Default = v + 1 })
		case bool:
			change("another default", func(c *configUIEntry) { c.Default = !v })
		case string:
			change("another default", func(c *configUIEntry) { c.Default = v + "x" })
		}
		if e.Type == "i" {
			change("a lower min", func(c *configUIEntry) { c.Min = moved(e.Min, -1) })
			change("a higher min", func(c *configUIEntry) { c.Min = moved(e.Min, 1) })
			change("a lower max", func(c *configUIEntry) { c.Max = moved(e.Max, -1) })
			change("a higher max", func(c *configUIEntry) { c.Max = moved(e.Max, 1) })
		}
		if e.Type == "s" && e.Choices != nil {
			change("a choice less", func(c *configUIEntry) { c.Choices = e.Choices[1:] })
			change("a choice more", func(c *configUIEntry) { c.Choices = append(slices.Clone(e.Choices), "more") })
		}
		if e.Env != "" {
			change("no variable", func(c *configUIEntry) { c.Env = "" })
			change("another variable", func(c *configUIEntry) { c.Env = "OL_OTHER" })
		}
		for name, changed := range changes {
			if len(entryProblems(t, changed)) == 0 {
				t.Errorf("%s: %s is not found", e.Key, name)
			}
		}
	}
}

func checkLanguages(t *testing.T, offered []string) {
	t.Helper()
	var tags struct {
		Valid   []string `json:"validTags"`
		Invalid []string `json:"invalidTags"`
	}
	readConfigUI(t, "CONFIGUI_LANGUAGES", &tags)
	if got := instance.InterfaceLanguages(); !slices.Equal(got, offered) {
		t.Errorf("the core ships %v, the schema offers %v", got, offered)
	}
	accepted := func(doc string) bool {
		_, err := resolveFile(t, doc)
		return err == nil
	}
	for _, v := range tags.Valid {
		if !accepted(fmt.Sprintf(`{"language": %q}`, v)) {
			t.Errorf("language %q rejected", v)
		}
	}
	for _, v := range tags.Invalid {
		if accepted(fmt.Sprintf(`{"language": %q}`, v)) {
			t.Errorf("language %q accepted", v)
		}
	}
	for _, v := range offered {
		if !accepted(fmt.Sprintf(`{"language": "fr", "languages": [%q]}`, " "+strings.ToUpper(v)+" ")) {
			t.Errorf("languages [%s] rejected", v)
		}
		if accepted(fmt.Sprintf(`{"language": %q, "languages": [%q]}`, v, v)) {
			t.Errorf("%s accepted as language and further language", v)
		}
		if accepted(fmt.Sprintf(`{"language": "fr", "languages": [%q, %q]}`, v, v)) {
			t.Errorf("%s accepted twice", v)
		}
	}
	if accepted(`{"languages": ["fr"]}`) {
		t.Error("a language without texts accepted")
	}
}
