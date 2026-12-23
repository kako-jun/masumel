"""examples/invalid/ のファイルが、それぞれ決められた 1 つの規則だけで Schema に拒まれることを確かめる。
Schema が見ない規則（仕様 10.4）を破るファイルは、Schema が受け入れることを確かめる（その規則はアプリの検査が拒む。
test/examples.test.ts が確かめる）。

Check that each file in examples/invalid/ is rejected by the schema for exactly one error,
and that the error is the rule the file is meant to show.
A file that breaks a rule the schema does not check (spec 10.4) must be accepted by the schema instead
(the app's checks reject it; test/examples.test.ts checks that).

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

# ファイル名 → 期待するエラー（どこで / どの検査語で / 検査語の値）
# file name -> the one expected error: (JSON pointer into the file, the schema keyword that fails, the keyword's value)
EXPECTED = {
    "libra-screen-id-builtin-name.yaml": ("/screens/1/id", "not", {"$ref": "#/$defs/libraBuiltinName"}),
    "libra-screen-to-builtin-name.yaml": ("/screens/0/panels/0/to", "not", {"$ref": "#/$defs/libraBuiltinName"}),
    "esuna-screen-id-builtin-name.yaml": ("/screens/0/id", "not", {"$ref": "#/$defs/esunaBuiltinName"}),
    "esuna-screen-to-builtin-name.yaml": ("/screens/0/panels/0/to", "not", {"$ref": "#/$defs/esunaBuiltinName"}),
    "esuna-pattern.yaml": ("/screens/0/panels/1/type", "not", {"$ref": "#/$defs/esunaUnsupportedType"}),
    "libra-bbs-no-boards.yaml": ("/screens/5/panels/1/boards", "minItems", 1),
}

# Schema が見ない規則だけを破るファイル → その規則（Schema はこのファイルを受け入れなければならない）
# files that break only a rule the schema does not check -> that rule (the schema must accept the file)
APP_ONLY = {
    "esuna-caregiver-missing.yaml": "caregiverMissing (spec 9.6)",
    "esuna-bbs-duplicate-board.yaml": "duplicateBoard (spec 6.4)",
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
    for name in sorted((set(EXPECTED) | set(APP_ONLY)) - set(files)):
        print(f"NG: {name}: listed in EXPECTED or APP_ONLY but the file does not exist")
        failed = True

    for name in files:
        if name in APP_ONLY:
            data = yaml.safe_load((INVALID_DIR / name).read_text(encoding="utf-8"))
            errors = list(validator.iter_errors(data))
            if errors:
                print(f"NG: {name}: breaks only a rule the schema does not check, but the schema rejected it:")
                for e in errors:
                    message = e.message if len(e.message) <= 200 else e.message[:200] + "..."
                    print(f"    {pointer(e) or '/'}: {e.validator}: {message}")
                failed = True
            else:
                print(f"ok: {name}: accepted by the schema (the app rejects it for {APP_ONLY[name]})")
            continue
        if name not in EXPECTED:
            print(f"NG: {name}: not listed in EXPECTED or APP_ONLY")
            failed = True
            continue
        want_pointer, want_keyword, want_value = EXPECTED[name]
        want = f"{want_keyword} {want_value['$ref'] if isinstance(want_value, dict) else want_value}"
        data = yaml.safe_load((INVALID_DIR / name).read_text(encoding="utf-8"))
        errors = list(validator.iter_errors(data))
        if not errors:
            print(f"NG: {name}: the schema accepted it")
            failed = True
            continue
        got = [(pointer(e), e.validator, e.validator_value) for e in errors]
        if got == [(want_pointer, want_keyword, want_value)]:
            print(f"ok: {name}: rejected at {want_pointer} ({want})")
        else:
            print(f"NG: {name}: expected one error at {want_pointer} ({want}), got:")
            for e in errors:
                message = e.message if len(e.message) <= 200 else e.message[:200] + "..."
                print(f"    {pointer(e) or '/'}: {e.validator}: {message}")
            failed = True

    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
