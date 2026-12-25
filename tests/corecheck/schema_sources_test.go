package sources

// See schema_walk_test.go.

import (
	"reflect"
	"testing"

	"openlitfass/backend/internal/config"
	"openlitfass/backend/internal/days"
	"openlitfass/backend/internal/instance"
	"openlitfass/backend/internal/places"
)

func TestConfigUISchema(t *testing.T) {
	configUISchemaWrite(t, map[string]reflect.Type{
		"source":   reflect.TypeFor[config.Source](),
		"inbox":    reflect.TypeFor[inboxFile](),
		"places":   reflect.TypeFor[places.File](),
		"holidays": reflect.TypeFor[days.Lists](),
		"instance": reflect.TypeFor[instance.Config](),
	})
}
