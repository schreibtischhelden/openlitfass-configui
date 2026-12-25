package settings_test

// Parity harness for the config UI's compose generator
// (site/assets/composegen.js in openlitfass-configui). scripts/test.sh
// copies this file into backend/internal/settings/ of an openlitfass
// checkout and runs it there. $CONFIGUI_VARIABLES lists the OL_ variables
// the generator offers; the test checks that the core accepts their values
// and bounds and rejects others, that the form shows the core's defaults,
// and that every variable of the core is offered or listed with a reason.

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"
	"time"

	"openlitfass/backend/internal/instance"
	"openlitfass/backend/internal/settings"
)

type configUIVariable struct {
	Env     string   `json:"env"`
	Type    string   `json:"type"`
	Def     string   `json:"def"`
	Choices []string `json:"choices"`
	Min     int      `json:"min"`
	Max     int      `json:"max"`
}

func composeSetting(s settings.Settings, env string) string {
	switch env {
	case "OL_STATIC_PAGES":
		return fmt.Sprint(s.StaticPages.Value)
	case "OL_SITEMAP_GENERATOR":
		return fmt.Sprint(s.Sitemap.Value)
	case "OL_EMBED":
		return fmt.Sprint(s.Embed.Value)
	case "OL_LANGUAGE":
		return s.Language.Value
	case "OL_LANGUAGES":
		return s.Languages.Value
	case "OL_FETCH_INTERVAL":
		return seconds(s.FetchInterval.Value)
	case "OL_USER_AGENT_CONTACT":
		return s.UserAgentContact.Value
	case "OL_HTTP_CACHE":
		return fmt.Sprint(s.HTTPCache.Value)
	case "OL_ALLOW_PRIVATE_ADDRESSES":
		return fmt.Sprint(s.AllowPrivate.Value)
	case "OL_MAX_CONNECTIONS":
		return fmt.Sprint(s.MaxConnections.Value)
	case "OL_MAX_CONNECTIONS_PER_CLIENT":
		return fmt.Sprint(s.MaxConnectionsPerClient.Value)
	case "OL_SHUTDOWN_DELAY":
		return seconds(s.ShutdownDelay.Value)
	case "OL_CONTENT_LANGUAGE":
		if s.ContentLanguage.Source == "language" {
			return "" // no default of its own
		}
		return s.ContentLanguage.Value
	case "OL_LOG_CLIENT_IP":
			return s.LogClientIP.Value
	case "OL_LOG_FORMAT":
		return s.LogFormat.Value
	case "OL_LOG_LEVEL":
		return s.LogLevel.Value
	}
	return "?"
}

func seconds(d time.Duration) string { return strconv.Itoa(int(d / time.Second)) }

func TestConfigUIComposeParity(t *testing.T) {
	path := os.Getenv("CONFIGUI_VARIABLES")
	if path == "" {
		t.Skip("CONFIGUI_VARIABLES not set")
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var list struct {
		Offered    []configUIVariable `json:"offered"`
		Generated  map[string]string  `json:"generated"`
		NotOffered map[string]string  `json:"notOffered"`
	}
	if err := json.Unmarshal(raw, &list); err != nil {
		t.Fatal(err)
	}
	clear := func(t *testing.T) {
		for _, k := range os.Environ() {
			if name, _, _ := strings.Cut(k, "="); strings.HasPrefix(name, "OL_") {
				t.Setenv(name, "")
			}
		}
	}
	resolve := func(env, value string, t *testing.T) (settings.Settings, error) {
		clear(t)
		if env != "" {
			t.Setenv(env, value)
		}
		return settings.Resolve(instance.Config{}, settings.Flags{})
	}

	for _, v := range list.Offered {
		t.Run(v.Env, func(t *testing.T) {
			if v.Env == "OL_UPDATE_CHECK" { // not part of Settings
				if _, err := resolve(v.Env, "bogus", t); err == nil {
					t.Error("bogus accepted")
				}
				return
			}
			def, err := resolve("", "", t)
			if err != nil {
				t.Fatal(err)
			}
			want := v.Def
			if v.Type == "duration" {
				d, err := time.ParseDuration(v.Def)
				if err != nil {
					t.Fatal(err)
				}
				want = seconds(d)
			}
			if got := composeSetting(def, v.Env); got != want {
				t.Errorf("the core's default is %q, the form says %q", got, want)
			}
			good, bad := []string{}, []string{}
			switch v.Type {
			case "bool":
				good, bad = []string{"true", "false"}, []string{"bogus"}
			case "choice":
				good, bad = v.Choices, []string{"bogus"}
			case "language":
				good, bad = []string{"de", "de-AT"}, []string{"german"}
			case "languages":
				good, bad = []string{"de"}, []string{"xx"}
				shipped := instance.InterfaceLanguages()
				if strings.Join(shipped, ",") != strings.Join(v.Choices, ",") {
					t.Errorf("the core ships %v, the form says %v", shipped, v.Choices)
				}
			case "duration":
				good = []string{fmt.Sprintf("%ds", v.Min), fmt.Sprintf("%ds", v.Max)}
				bad = []string{fmt.Sprintf("%ds", v.Max+1), "6"}
			case "int":
				good = []string{strconv.Itoa(v.Min), strconv.Itoa(v.Max)}
				bad = []string{strconv.Itoa(v.Min - 1), strconv.Itoa(v.Max + 1)}
			case "text":
				good = []string{"mailto:a@example.test"}
			}
			for _, value := range good {
				if _, err := resolve(v.Env, value, t); err != nil {
					t.Errorf("%q rejected: %v", value, err)
				}
			}
			for _, value := range bad {
				if _, err := resolve(v.Env, value, t); err == nil {
					t.Errorf("%q accepted", value)
				}
			}
		})
	}

	t.Run("every variable of the core", func(t *testing.T) {
		known := map[string]bool{}
		for _, v := range list.Offered {
			known[v.Env] = true
		}
		for _, m := range []map[string]string{list.Generated, list.NotOffered} {
			for env := range m {
				known[env] = true
			}
		}
		files, err := filepath.Glob("*.go")
		if err != nil {
			t.Fatal(err)
		}
		core := map[string]bool{}
		name := regexp.MustCompile(`Env\w+\s*=\s*"(OL_[A-Z0-9_]+)"`)
		for _, f := range files {
			if strings.HasSuffix(f, "_test.go") {
				continue
			}
			src, err := os.ReadFile(f)
			if err != nil {
				t.Fatal(err)
			}
			for _, m := range name.FindAllStringSubmatch(string(src), -1) {
				core[m[1]] = true
			}
		}
		if len(core) < 20 {
			t.Fatalf("only %d variables found in the core", len(core))
		}
		for env := range core {
			if !known[env] {
				t.Errorf("%s is in the core but neither offered nor listed in variables.json", env)
			}
		}
		for env := range known {
			if !core[env] && env != "OL_AUTH_" {
				t.Errorf("%s is not a variable of the core", env)
			}
		}
	})
}
