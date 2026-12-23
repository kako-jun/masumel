"""examples/invalid/ のファイルが、それぞれ決められた 1 つの規則だけで Schema に拒まれることを確かめる。

Check that each file in examples/invalid/ is rejected by the schema for exactly one error,
and that the error is the rule the file is meant to show.

Usage: python scripts/check-invalid-examples.py
Needs: jsonschema, PyYAML
"""

import json
import sys
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
SCHEMA = ROOT / "schema" / "masumel-1.schema.json"
INVALID_DIR = ROOT / "examples" / "invalid"

# ファイル名 → 期待するエラー（どこで / どの規則で）
# file name -> the one expected error: (JSON pointer into the file, the schema it must fail under `not`)
EXPECTED = {
    "libra-screen-id-builtin-name.yaml": ("/screens/1/id", {"$ref": "#/$defs/libraBuiltinName"}),
    "libra-screen-to-builtin-name.yaml": ("/screens/0/panels/0/to", {"$ref": "#/$defs/libraBuiltinName"}),
    "esuna-screen-id-builtin-name.yaml": ("/screens/0/id", {"$ref": "#/$defs/esunaBuiltinName"}),
    "esuna-screen-to-builtin-name.yaml": ("/screens/0/panels/0/to", {"$ref": "#/$defs/esunaBuiltinName"}),
    "esuna-pattern.yaml": ("/screens/0/panels/1/type", {"$ref": "#/$defs/esunaUnsupportedType"}),
}


def pointer(error):
    return "".join(f"/{part}" for part in error.absolute_path)


def main():
    validator = Draft202012Validator(json.loads(SCHEMA.read_text(encoding="utf-8")))
    files = sorted(p.name for p in INVALID_DIR.glob("*.yaml"))
    failed = False

    if not files:
        print(f"NG: no files in {INVALID_DIR.relative_to(ROOT)}")
        return 1
    for name in sorted(set(EXPECTED) - set(files)):
        print(f"NG: {name}: listed in EXPECTED but the file does not exist")
        failed = True

    for name in files:
        if name not in EXPECTED:
            print(f"NG: {name}: not listed in EXPECTED")
            failed = True
            continue
        want_pointer, want_not = EXPECTED[name]
        data = yaml.safe_load((INVALID_DIR / name).read_text(encoding="utf-8"))
        errors = list(validator.iter_errors(data))
        if not errors:
            print(f"NG: {name}: the schema accepted it")
            failed = True
            continue
        got = [(pointer(e), e.validator, e.validator_value) for e in errors]
        if got == [(want_pointer, "not", want_not)]:
            print(f"ok: {name}: rejected at {want_pointer} (not {want_not['$ref']})")
        else:
            print(f"NG: {name}: expected one error at {want_pointer} (not {want_not['$ref']}), got:")
            for e in errors:
                message = e.message if len(e.message) <= 200 else e.message[:200] + "..."
                print(f"    {pointer(e) or '/'}: {e.validator}: {message}")
            failed = True

    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
