# SPDX-License-Identifier: AGPL-3.0-only
# SPDX-FileCopyrightText: Euro-Office contributors

import json
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1]))
import check_locale


class LocaleCheckerTests(unittest.TestCase):
    def write_pair(self, english, locale):
        directory = Path(tempfile.mkdtemp())
        english_path = directory / "en.json"
        locale_path = directory / "pl.json"
        english_path.write_text(json.dumps(english), encoding="utf-8")
        locale_path.write_text(json.dumps(locale), encoding="utf-8")
        return english_path, locale_path

    def test_nested_missing_empty_stale_and_identical(self):
        english_path, locale_path = self.write_pair(
            {"A": {"translated": "Hello", "required": "Required"}},
            {"A": {"translated": "Hello", "empty": ""}},
        )
        result = check_locale.validate(english_path, locale_path)
        self.assertEqual(result.missing, ["A.required"])
        self.assertEqual(result.stale, ["A.empty"])
        self.assertEqual(result.empty, [])
        self.assertEqual(result.identical, ["A.translated"])

    def test_literal_dotted_key_and_nested_path_are_not_equivalent(self):
        english_path, locale_path = self.write_pair(
            {"DE.Controllers.ApplicationController.foo": "Foo"},
            {
                "DE": {
                    "Controllers": {
                        "ApplicationController": {"foo": "Foo"}
                    }
                }
            },
        )
        result = check_locale.validate(english_path, locale_path)
        self.assertEqual(
            result.missing, ["DE.Controllers.ApplicationController.foo"]
        )
        self.assertEqual(
            result.stale, ["DE.Controllers.ApplicationController.foo"]
        )
        self.assertIn("DE.Controllers.ApplicationController.foo", result.invalid_structure)

    def test_missing_empty_nested_object_is_invalid_structure(self):
        english_path, locale_path = self.write_pair(
            {"A": {}},
            {},
        )
        result = check_locale.validate(english_path, locale_path)
        self.assertEqual(result.missing, [])
        self.assertIn("A", result.invalid_structure)

    def test_nested_object_vs_leaf_is_invalid_structure(self):
        english_path, locale_path = self.write_pair(
            {"A": {"B": "value"}},
            {"A": "value"},
        )
        result = check_locale.validate(english_path, locale_path)
        self.assertIn("A", result.invalid_structure)
        self.assertIn("A.B", result.missing)

    def test_control_characters(self):
        english_path, locale_path = self.write_pair(
            {"bad": "Root", "ok": "a\tb\nc"},
            {"bad": "\b근호", "ok": "a\tb\nc"},
        )
        result = check_locale.validate(english_path, locale_path)
        self.assertEqual(result.control_chars, ["bad"])
        self.assertEqual(result.weblate_failures, ["bad"])

    def test_all_languages_blocking_only(self):
        root = Path(tempfile.mkdtemp())
        locale_dir = root / "apps" / "demo" / "main" / "locale"
        locale_dir.mkdir(parents=True)
        for name, data in {
            "en.json": {"a": "A", "b": "B"},
            "de.json": {"a": "A"},
            "ko.json": {"a": "\bA", "b": "B"},
            "ko_desc.json": {"a": "\bA"},
        }.items():
            (locale_dir / name).write_text(json.dumps(data), encoding="utf-8")
        output = StringIO()
        with redirect_stdout(output):
            code = check_locale.main(
                ["--root", str(root), "--language", "all", "--blocking-only"]
            )
        self.assertEqual(code, 1)
        self.assertIn("ko.json", output.getvalue())
        self.assertNotIn("de.json", output.getvalue())
        self.assertNotIn("ko_desc.json", output.getvalue())
        self.assertIn("SUMMARY pairs=2 passed=1 failed=1", output.getvalue())

    def commit_locales(self, root, files):
        locale_dir = root / "apps" / "demo" / "main" / "locale"
        locale_dir.mkdir(parents=True, exist_ok=True)
        for name, data in files.items():
            (locale_dir / name).write_text(json.dumps(data), encoding="utf-8")
        git = ["git", "-C", str(root), "-c", "user.name=t", "-c", "user.email=t@t",
               "-c", "commit.gpgsign=false"]
        subprocess.run(git + ["init", "-q"], check=True)
        subprocess.run(git + ["add", "."], check=True)
        subprocess.run(git + ["commit", "-qm", "x"], check=True)
        return subprocess.run(git + ["rev-parse", "HEAD"], check=True,
                              capture_output=True, text=True).stdout.strip()

    def blocking_since(self, root, ref):
        output = StringIO()
        with redirect_stdout(output):
            code = check_locale.main(["--root", str(root), "--language", "all",
                                      "--blocking-only", "--since", ref])
        return code, output.getvalue()

    def test_english_only_placeholder_change_stays_green(self):
        root = Path(tempfile.mkdtemp())
        base = self.commit_locales(root, {"en.json": {"a": "View mode"},
                                          "da.json": {"a": "Visningstilstand"}})
        self.commit_locales(root, {"en.json": {"a": "View mode (%1)"}})
        code, output = self.blocking_since(root, base)
        self.assertEqual(code, 0, output)

    def test_changed_translation_dropping_placeholder_fails(self):
        root = Path(tempfile.mkdtemp())
        base = self.commit_locales(root, {"en.json": {"a": "Valid from %1 to %2", "b": "{0}"},
                                          "da.json": {"a": "Gyldig fra %1 til %2", "b": "x"}})
        self.commit_locales(root, {"da.json": {"a": "Gælder fra% 1 til% 2", "b": "x"},
                                   "de.json": {"a": "Gültig"}})
        code, output = self.blocking_since(root, base)
        self.assertEqual(code, 1)
        self.assertIn("blocking: a", output)
        self.assertNotIn("blocking: b", output)
        self.assertIn("de.json", output)

    def test_repeated_placeholder_used_once_passes(self):
        english_path, locale_path = self.write_pair(
            {"x": "Limit for %1 editors. Contact %1 sales"},
            {"x": "Limite pour %1. Contactez le service commercial"},
        )
        result = check_locale.validate(english_path, locale_path)
        self.assertEqual(result.placeholder_mismatches, [])

    def test_merge_fills_embed_and_forms(self):
        apps = Path(tempfile.mkdtemp())
        for sub in ("main", "embed", "forms"):
            locale_dir = apps / "documenteditor" / sub / "locale"
            locale_dir.mkdir(parents=True)
            (locale_dir / "en.json").write_text(json.dumps({"a": "A"}), encoding="utf-8")
            (locale_dir / "de.json").write_text("{}", encoding="utf-8")
        script = Path(__file__).parents[1] / "merge_and_check.py"
        subprocess.run([sys.executable, str(script), str(apps)], check=True,
                       capture_output=True)
        for sub in ("main", "embed", "forms"):
            merged = json.loads(
                (apps / "documenteditor" / sub / "locale" / "de.json").read_text(encoding="utf-8")
            )
            self.assertEqual(merged, {"a": "A"}, sub)

    def test_placeholder_conventions(self):
        english_path, locale_path = self.write_pair(
            {"x": "{0} %1 %s %d ${name} {{token}}"},
            {"x": "{0} %2 %s %d ${name} {{token}}"},
        )
        result = check_locale.validate(english_path, locale_path)
        self.assertEqual(result.placeholder_mismatches, ["x"])
        tokens = check_locale.placeholders("${0} {{0}} {0} %%s %s")
        self.assertEqual(len(tokens), 4)
        self.assertIn("${0}", tokens)
        self.assertIn("{{0}}", tokens)
        self.assertIn("{0}", tokens)
        self.assertIn("%s", tokens)

    def test_percent_number_literal_is_not_a_placeholder(self):
        english_path, locale_path = self.write_pair(
            {"x": "Discount %100 and %1"},
            {"x": "Rabat 100% i %1"},
        )
        result = check_locale.validate(english_path, locale_path)
        self.assertEqual(result.placeholder_mismatches, [])


    def test_empty_and_non_string_values(self):
        english_path, locale_path = self.write_pair(
            {"empty": "value", "number": "value"},
            {"empty": "  ", "number": 7},
        )
        result = check_locale.validate(english_path, locale_path)
        self.assertEqual(result.empty, ["empty"])
        self.assertEqual(result.invalid_values, ["number"])

    def test_non_string_english_values_are_rejected(self):
        english_path, locale_path = self.write_pair(
            {"number": 7, "nested": {"flag": True}},
            {"number": "Siedem", "nested": {"flag": "Tak"}},
        )
        result = check_locale.validate(english_path, locale_path)
        self.assertEqual(result.invalid_english_values, ["number", "nested.flag"])
        self.assertIn("nested.flag", result.failures)

    def test_malformed_json_is_rejected(self):
        directory = Path(tempfile.mkdtemp())
        english_path = directory / "en.json"
        locale_path = directory / "pl.json"
        english_path.write_text('{"x":"ok"}', encoding="utf-8")
        locale_path.write_text('{"x":', encoding="utf-8")
        with self.assertRaises(json.JSONDecodeError):
            check_locale.validate(english_path, locale_path)

    def test_missing_locale_file_is_a_failure(self):
        root = Path(tempfile.mkdtemp())
        locale_dir = root / "apps" / "demo" / "main" / "locale"
        locale_dir.mkdir(parents=True)
        (locale_dir / "en.json").write_text('{"x":"ok"}', encoding="utf-8")
        pairs = check_locale.locale_pairs(root, "pl")
        self.assertEqual(len(pairs), 1)
        self.assertFalse(pairs[0][1].exists())

        output = StringIO()
        with redirect_stdout(output):
            exit_code = check_locale.main(["--root", str(root)])
        self.assertEqual(exit_code, 1)
        self.assertIn("missing locale file pl.json", output.getvalue())
        self.assertIn("SUMMARY pairs=1", output.getvalue())

    def test_fail_on_stale_is_optional_but_supported(self):
        root = Path(tempfile.mkdtemp())
        locale_dir = root / "apps" / "demo" / "main" / "locale"
        locale_dir.mkdir(parents=True)
        (locale_dir / "en.json").write_text('{"x":"ok"}', encoding="utf-8")
        (locale_dir / "pl.json").write_text('{"x":"Dobrze", "old":"Stare"}', encoding="utf-8")
        self.assertEqual(check_locale.main(["--root", str(root)]), 0)
        self.assertEqual(check_locale.main(["--root", str(root), "--fail-on-stale"]), 1)

    def test_real_eurooffice_pair_runs_full_validation(self):
        root = Path(__file__).parents[2]
        result = check_locale.validate(
            root / "apps/documenteditor/mobile/locale/en.json",
            root / "apps/documenteditor/mobile/locale/pl.json",
        )
        self.assertGreater(result.english_keys, 0)
        self.assertGreater(result.locale_keys, 0)
        self.assertEqual(result.invalid_values, [])

    def test_small_realistic_fixture(self):
        fixture_root = Path(__file__).parent / "fixtures"
        result = check_locale.validate(
            fixture_root / "en.json", fixture_root / "pl.json"
        )
        self.assertEqual(result.missing, ["Common.textMissing"])
        self.assertEqual(result.placeholder_mismatches, [])


if __name__ == "__main__":
    unittest.main()
