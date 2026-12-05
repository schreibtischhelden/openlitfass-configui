package sources

// Parity harness for the config UI's test mode (site/assets/sourcetest.js
// in openlitfass-configui). scripts/test.sh copies this file into
// backend/internal/sources/ of an openlitfass checkout and runs it there:
// it reads the cases from $CONFIGUI_CASES, runs each through the core's own
// code and writes what the core makes of it to $CONFIGUI_EXPECTED. The
// browser tests then check that the test mode produces the same.
//
// It uses unexported functions of this package (parseHTMLEvents, parseICal,
// applyCommonFilters, httpClient); if one of them changes, this file has to
// follow.

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"strings"
	"testing"
	"time"

	"openlitfass/backend/internal/config"
	"openlitfass/backend/internal/model"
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

type sampleTransport string

func (s sampleTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	return &http.Response{
		StatusCode: http.StatusOK,
		Status:     "200 OK",
		Header:     http.Header{},
		Body:       io.NopCloser(strings.NewReader(string(s))),
		Request:    req,
	}, nil
}

func configUIEvents(events []model.Event) []configUIEvent {
	out := make([]configUIEvent, 0, len(events))
	for _, e := range events {
		out = append(out, configUIEvent{SourceID: e.Source.SourceID, Event: e})
	}
	return out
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
	saved := httpClient
	defer func() { httpClient = saved }()
	from := time.Date(2000, 1, 1, 0, 0, 0, 0, time.UTC)
	to := time.Date(2100, 1, 1, 0, 0, 0, 0, time.UTC)
	now := time.Now().UTC()

	results := make([]configUIResult, 0, len(cases))
	for _, c := range cases {
		tz := c.Timezone
		if tz == "" {
			tz = model.DefaultTimezone
		}
		if err := model.SetTimezone(tz); err != nil {
			t.Fatalf("%s: %v", c.Name, err)
		}
		var cfg config.SourceConfig
		if err := json.Unmarshal(c.Config, &cfg); err != nil {
			t.Fatalf("%s: config: %v", c.Name, err)
		}
		if cfg.URL == "" {
			cfg.URL = "https://example.org/"
		}
		var events []model.Event
		switch cfg.Type {
		case "html":
			events, err = parseHTMLEvents(c.Sample, cfg, now)
		case "ical":
			// ICalSource.Fetch checks this before parseICal; Fetch itself
			// can't be used, its window starts today.
			if !strings.Contains(c.Sample, "BEGIN:VCALENDAR") {
				err = errors.New("not an iCalendar file")
				break
			}
			events, err = parseICal(c.Sample, cfg, from, to, now)
		case "json":
			httpClient = &http.Client{Transport: sampleTransport(c.Sample)}
			events, err = NewJSONSource(cfg).Fetch(context.Background())
		case "rss":
			httpClient = &http.Client{Transport: sampleTransport(c.Sample)}
			events, err = NewRSSSource(cfg).Fetch(context.Background())
		default:
			t.Fatalf("%s: unsupported type %q", c.Name, cfg.Type)
		}
		r := configUIResult{Name: c.Name}
		if err != nil {
			r.Error = err.Error()
		} else {
			r.Events = configUIEvents(events)
			copied := append([]model.Event(nil), events...)
			r.Filtered = configUIEvents(applyCommonFilters(copied, cfg))
		}
		results = append(results, r)
	}
	if err := model.SetTimezone(model.DefaultTimezone); err != nil {
		t.Fatal(err)
	}
	b, err := json.MarshalIndent(results, "", "  ")
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(out, b, 0o644); err != nil {
		t.Fatal(err)
	}
}
