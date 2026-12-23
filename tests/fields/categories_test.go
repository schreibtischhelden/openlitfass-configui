package categories

// See walk_test.go.

import (
	"reflect"
	"testing"
)

func TestConfigUIFields(t *testing.T) {
	configUIWrite(t, map[string]reflect.Type{"categories": reflect.TypeFor[rawFile]()})
}
