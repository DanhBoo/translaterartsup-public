import json

import pytest

from app import config, glossary


@pytest.fixture()
def gdir(tmp_path, monkeypatch):
    d = tmp_path / "glossary"
    monkeypatch.setattr(glossary, "GLOSSARY_DIR", d)
    return d


@pytest.mark.parametrize("bad", [
    "../x", "..\\x", "..", ".", "a/b", "a\\b", "/etc/passwd", "C:\\x", "a.b", "x.json", "", "   ",
    "a" * 65, "tên", "a b", "con", "NUL", "com1", "%2e%2e", "a\x00b",
])
def test_safe_slug_rejects(bad):
    with pytest.raises(ValueError):
        glossary.safe_slug(bad)


@pytest.mark.parametrize("good,norm", [("tien-hiep", "tien-hiep"), ("My_Novel1", "my_novel1"), ("a" * 64, "a" * 64)])
def test_safe_slug_accepts(good, norm):
    assert glossary.safe_slug(good) == norm


def test_safe_slug_non_string():
    with pytest.raises(ValueError):
        glossary.safe_slug(None)  # type: ignore[arg-type]


def test_traversal_never_touches_outside(gdir, tmp_path):
    for bad in ("../x", "..\\x", "../../evil"):
        with pytest.raises(ValueError):
            glossary.save_entry(bad, "a", "b")
        with pytest.raises(ValueError):
            glossary.load(bad)
        with pytest.raises(ValueError):
            glossary.delete_entry(bad, "a")
    assert not (tmp_path / "x.json").exists()
    assert not list(tmp_path.rglob("*.json"))


def test_crud(gdir):
    assert glossary.list_glossaries() == []
    assert glossary.load("truyen-a") == {}
    assert glossary.save_entry("truyen-a", " 林动 ", " Lâm Động ") == {"林动": "Lâm Động"}
    glossary.save_entry("truyen-a", "萧炎", "Tiêu Viêm")
    assert glossary.load("truyen-a") == {"林动": "Lâm Động", "萧炎": "Tiêu Viêm"}
    assert glossary.list_glossaries() == ["truyen-a"]
    on_disk = json.loads((gdir / "truyen-a.json").read_text(encoding="utf-8"))
    assert on_disk["萧炎"] == "Tiêu Viêm"
    assert glossary.delete_entry("truyen-a", "林动") == {"萧炎": "Tiêu Viêm"}
    assert glossary.delete_entry("truyen-a", "không-có") == {"萧炎": "Tiêu Viêm"}


def test_save_entry_validation(gdir):
    with pytest.raises(ValueError):
        glossary.save_entry("x", "", "a")
    with pytest.raises(ValueError):
        glossary.save_entry("x", "a", "  ")
    with pytest.raises(ValueError):
        glossary.save_entry("x", "a\nb", "c")
    with pytest.raises(ValueError):
        glossary.save_entry("x", "a" * (glossary.MAX_SRC + 1), "c")


def test_corrupt_file_loads_empty(gdir):
    gdir.mkdir(parents=True)
    (gdir / "hong.json").write_text("{not json", encoding="utf-8")
    assert glossary.load("hong") == {}


def test_tien_hiep_preset_shipped():
    entries = json.loads((config.GLOSSARY_DIR / "tien-hiep.json").read_text(encoding="utf-8"))
    assert entries["筑基"] == "Trúc Cơ"
    assert entries["师兄"] == "sư huynh"
    assert len(entries) >= 14
