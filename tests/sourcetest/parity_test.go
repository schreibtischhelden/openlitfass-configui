package sources_test

// Parity harness for the config UI's test mode (site/assets/sourcetest.js
// in openlitfass-configui). scripts/test.sh copies this file into
// backend/internal/sources/ of an openlitfass checkout and runs it there:
// it reads the cases from $CONFIGUI_CASES, runs each through the core's
// sources.RunSample and writes what the core makes of it to
// $CONFIGUI_EXPECTED. The browser tests then check that the test mode
// produces the same.
//
// It is an external test package and uses only the exported RunSample.

import (
	"encoding/json"
	"os"
	"testing"
	"time"

	"openlitfass/backend/internal/model"
	"openlitfass/backend/internal/sources"
)

type configUICase struct {
	Name     string          `json:"name"`
	Timezone string          `json:"timezone"`
	Config   json.RawMessage `json:"config"`
	Sample   string          `json:"sample"`
}

type configUIEvent struct {
	SourceID string      `json:"sourceId"`
	Event    model.Event `json:"event"`
}

type configUIResult struct {
	Name     string          `json:"name"`
	Error    string          `json:"error"`
	Events   []configUIEvent `json:"events"`
	Filtered []configUIEvent `json:"filtered"`
}

func configUIEvents(events []model.Event) []configUIEvent {
	out := make([]configUIEvent, 0, len(events))
	for _, e := range events {
		out = append(out, configUIEvent{SourceID: e.Source.SourceID, Event: e})
	}
	return out
}

// withDefaultURL gives a config without "url" and "preset" the URL the
// browser tests assume (tests/sourcetest/runner.js), so relative links
// resolve the same way.
func withDefaultURL(raw json.RawMessage) (json.RawMessage, error) {
	var m map[string]json.RawMessage
	if err := json.Unmarshal(raw, &m); err != nil {
		return nil, err
	}
	_, hasURL := m["url"]
	_, hasPreset := m["preset"]
	if hasURL || hasPreset {
		return raw, nil
	}
	m["url"] = json.RawMessage(`"https://example.test/"`)
	return json.Marshal(m)
}

func TestConfigUIParity(t *testing.T) {
	in, out := os.Getenv("CONFIGUI_CASES"), os.Getenv("CONFIGUI_EXPECTED")
	if in == "" || out == "" {
		t.Skip("CONFIGUI_CASES and CONFIGUI_EXPECTED not set")
	}
	data, err := os.ReadFile(in)
	if err != nil {
		t.Fatal(err)
	}
	var cases []configUICase
	if err := json.Unmarshal(data, &cases); err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC()

	results := make([]configUIResult, 0, len(cases))
	for _, c := range cases {
		tz := c.Timezone
		if tz == "" {
			tz = model.DefaultTimezone
		}
		source, err := withDefaultURL(c.Config)
		if err != nil {
			t.Fatalf("%s: config: %v", c.Name, err)
		}
		res, err := sources.RunSample(source, []byte(c.Sample), sources.SampleOptions{Timezone: tz, Now: now})
		r := configUIResult{Name: c.Name}
		if err != nil {
			r.Error = err.Error()
		} else {
			r.Events = configUIEvents(res.Events)
			r.Filtered = configUIEvents(res.Kept)
		}
		results = append(results, r)
	}
	b, err := json.MarshalIndent(results, "", "  ")
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(out, b, 0o644); err != nil {
		t.Fatal(err)
	}
}
