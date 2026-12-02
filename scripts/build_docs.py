import re
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "docs-src" / "index.html"
TARGETS = {
    "en": ROOT / "docs" / "index.html",
    "de": ROOT / "docs" / "de" / "index.html",
}
VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
RELATIVE_URL = re.compile(r'\b(src|href|srcset)="(?!https?:|/|#|mailto:|data:)([^"]+)"')
GENERATED_NOTICE = "<!-- auto-generated from docs-src/index.html by scripts/build_docs.py -->\n"


class LanguageFilter(HTMLParser):
    def __init__(self, lang):
        super().__init__(convert_charrefs=False)
        self.keep = f"data-{lang}"
        self.drop = "data-de" if lang == "en" else "data-en"
        self.out = []
        self.open_tags = []
        self.skip_tag = None
        self.skip_depth = 0

    def handle_starttag(self, tag, attrs):
        if self.skip_tag:
            if tag == self.skip_tag:
                self.skip_depth += 1
            return
        names = [name for name, _ in attrs]
        if self.drop in names:
            if tag not in VOID_TAGS:
                self.skip_tag, self.skip_depth = tag, 1
            return
        unwrap = tag == "span" and names == [self.keep]
        if tag not in VOID_TAGS:
            self.open_tags.append((tag, unwrap))
        if not unwrap:
            text = self.get_starttag_text()
            self.out.append(re.sub(rf"\s{self.keep}(?=[\s/>])", "", text))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

    def handle_endtag(self, tag):
        if self.skip_tag:
            if tag == self.skip_tag:
                self.skip_depth -= 1
                if self.skip_depth == 0:
                    self.skip_tag = None
            return
        while self.open_tags:
            open_tag, unwrap = self.open_tags.pop()
            if open_tag == tag:
                if not unwrap:
                    self.out.append(f"</{tag}>")
                return
        self.out.append(f"</{tag}>")

    def _raw(self, text):
        if not self.skip_tag:
            self.out.append(text)

    def handle_data(self, data):
        self._raw(data)

    def handle_entityref(self, name):
        self._raw(f"&{name};")

    def handle_charref(self, name):
        self._raw(f"&#{name};")

    def handle_comment(self, data):
        self._raw(f"<!--{data}-->")

    def handle_decl(self, decl):
        self._raw(f"<!{decl}>")


def render(lang):
    parser = LanguageFilter(lang)
    parser.feed(SOURCE.read_text())
    parser.close()
    html = "".join(parser.out)
    html = re.sub(r"\n[ \t]+(?=\n)", "", html)
    html = html.replace('<html lang="en">', f'<html lang="{lang}">', 1)
    if lang != "en":
        html = RELATIVE_URL.sub(lambda m: f'{m.group(1)}="../{"" if m.group(2) == "./" else m.group(2)}"', html)
    doctype, rest = html.split("\n", 1)
    return f"{doctype}\n{GENERATED_NOTICE}{rest}"


def main():
    for lang, target in TARGETS.items():
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(render(lang))
        print(f"wrote {target.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
