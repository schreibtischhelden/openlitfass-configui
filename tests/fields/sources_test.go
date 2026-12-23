package sources

// See walk_test.go.

import (
	"reflect"
	"testing"

	"openlitfass/backend/internal/config"
	"openlitfass/backend/internal/days"
	"openlitfass/backend/internal/instance"
	"openlitfass/backend/internal/places"
)

func TestConfigUIFields(t *testing.T) {
	configUIWrite(t, map[string]reflect.Type{
		"source":   reflect.TypeFor[config.Source](),
		"inbox":    reflect.TypeFor[inboxFile](),
		"places":   reflect.TypeFor[places.File](),
		"holidays": reflect.TypeFor[days.Lists](),
		"instance": reflect.TypeFor[instance.Config](),
	})
}
