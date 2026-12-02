import json
import re

import pytest

from scripts.build_docs import TARGETS, render


@pytest.mark.parametrize("lang", sorted(TARGETS))
def test_generated_page_is_up_to_date(lang):
    assert TARGETS[lang].read_text() == render(lang), "run python3 scripts/build_docs.py"


@pytest.mark.parametrize("lang", sorted(TARGETS))
def test_page_contains_only_its_language(lang):
    html = render(lang)
    assert f'<html lang="{lang}">' in html
    assert "data-de" not in html
    assert "data-en" not in html
    assert html.count("<title>") == 1
    assert html.count('<meta name="description"') == 1
    assert html.count('rel="canonical"') == 1


def test_german_page_resolves_assets_from_parent():
    html = render("de")
    assert 'href="../style.css"' in html
    assert 'srcset="../screenshots/overview-dark.webp"' in html
    heading = re.search(r"<h1>(.*?)</h1>", html, re.S).group(1)
    assert "Soll vs. Ist" in heading
    assert "Actual" not in heading


def test_json_ld_stays_valid():
    for lang in TARGETS:
        block = re.search(r'ld\+json">(.*?)</script>', render(lang), re.S).group(1)
        assert json.loads(block)["name"] == "Solar-Tracker"
