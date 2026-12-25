package categories

// See schema_walk_test.go.

import (
	"reflect"
	"testing"
)

func TestConfigUISchema(t *testing.T) {
	configUISchemaWrite(t, map[string]reflect.Type{"categories": reflect.TypeFor[rawFile]()})
}
