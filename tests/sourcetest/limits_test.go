package sources

// Parity harness for the limits, defaults and choices of the source files in
// the schema of the config UI (site/assets/schema/fields/source.js in
// openlitfass-configui). scripts/test.sh copies this file into
// backend/internal/sources/ of an openlitfass checkout, writes the entries of
// the schema to $CONFIGUI_SOURCE_LIMITS (limits.html) and runs it there.

import (
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"os"
	"testing"
	"time"

	"openlitfass/backend/internal/config"
)

type configUILimit struct {
	Min       *float64 `json:"min"`
	Max       *float64 `json:"max"`
	Default   any      `json:"default"`
	Choices   []any    `json:"choices"` // texts, or true and false
	ZeroUnset bool     `json:"zeroUnset"`
}

func configUILimits(t *testing.T) map[string]configUILimit {
	t.Helper()
	path := os.Getenv("CONFIGUI_SOURCE_LIMITS")
	if path == "" {
		t.Skip("CONFIGUI_SOURCE_LIMITS not set")
	}
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var limits map[string]configUILimit
	if err := json.Unmarshal(data, &limits); err != nil {
		t.Fatal(err)
	}
	return limits
}

func TestConfigUIParitySourceLimits(t *testing.T) {
	limits := configUILimits(t)

	for path, want := range map[string]int{
		"timeoutSeconds": int(sourceTimeout(0) / time.Second),
		"maxPages":       defaultMaxPages,
		"maxRequests":    defaultMaxRequests,
	} {
		l := limits[path]
		if l.Default != float64(want) {
			t.Errorf("%s: default %v, the core has %d", path, l.Default, want)
		}
		if !l.ZeroUnset || l.Min == nil || *l.Min != 1 {
			t.Errorf("%s: the core takes the default for 0 and less, the schema has min %v, zeroUnset %v", path, l.Min, l.ZeroUnset)
		}
	}
	if l := limits["timeoutSeconds"]; l.Max == nil || sourceTimeout(1<<20) != time.Duration(*l.Max)*time.Second {
		t.Errorf("timeoutSeconds: maximum %v, the core has %v", l.Max, sourceTimeout(1<<20))
	}
}

func TestConfigUIParitySourceBatch(t *testing.T) {
	l := configUILimits(t)["forEach.batch"]
	requests := func(batch int) int {
		cfg := &config.Source{URL: "https://example.test/", ForEach: &config.ForEach{Var: "ids", Param: "id", Batch: batch}}
		urls, err := mainURLs(cfg, map[string][]string{"ids": {"1", "2", "3"}})
		if err != nil {
			t.Fatal(err)
		}
		return len(urls)
	}
	byDefault, ok := l.Default.(float64)
	if !ok || requests(0) != requests(int(byDefault)) || !l.ZeroUnset {
		t.Errorf("forEach.batch: default %v, zeroUnset %v; the core makes %d requests for 3 values without one", l.Default, l.ZeroUnset, requests(0))
	}
}

func TestConfigUIParitySourceChoices(t *testing.T) {
	limits := configUILimits(t)
	l := slog.New(slog.NewTextHandler(io.Discard, nil))
	for _, path := range []string{"include.*.field", "exclude.*.field", "categoryRules.*.field"} {
		if len(limits[path].Choices) == 0 {
			t.Errorf("%s: no choices", path)
		}
		for _, field := range limits[path].Choices {
			if _, ok, err := compileMatchRule("test", path, fmt.Sprint(field), "x", l); !ok || err != nil {
				t.Errorf("%s: the core does not match on %q", path, field)
			}
		}
	}
	if len(limits["type"].Choices) == 0 {
		t.Error("type: no choices")
	}
	for _, typ := range limits["type"].Choices {
		if newTypedSource(config.Source{Type: fmt.Sprint(typ), URL: "https://example.test/", ItemSelector: "li"}, Run{}) == nil {
			t.Errorf("type %q: the core does not know it", typ)
		}
	}
}
