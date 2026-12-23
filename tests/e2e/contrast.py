"""Generate the AA matrix directly from the shared token file."""

import re
from pathlib import Path


def luminance(rgb):
    def decode(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return sum(w * decode(v) for w, v in zip((0.2126, 0.7152, 0.0722), rgb))


def contrast(a, b):
    low, high = sorted((luminance(a), luminance(b)))
    return (high + 0.05) / (low + 0.05)


def mix(a, b, fraction):
    return tuple(round(x * (1 - fraction) + y * fraction) for x, y in zip(a, b))


css = Path("frontend/assets/css/tokens.css").read_text()
workspace = Path("frontend/css/style.css").read_text()


def percentage(styles, token):
    pattern = rf"color-mix\(in srgb, var\(--{token}\) (\d+)%"
    return int(re.search(pattern, styles)[1]) / 100


report = [
    "# Text contrast",
    "",
    "Run `python tests/e2e/contrast.py` from the repository root. Values use linearized sRGB relative luminance and (lighter + 0.05) / (darker + 0.05). Each cell must clear 4.5 before rounding, including headings and disabled labels.",
    "",
    "The matrix checks text roles on neutral surfaces, including selected rows and search marks. The rule combines the line opacity and its mix over the input sheet. The grain estimate assumes solid black or white at 2% behind the text. The inverse pair covers toasts, the masthead link and current matches. Black on vermilion covers primary actions.",
]
tokens = {}
for theme, selector in [("Paper", ":root"), ("Midnight", '[data-theme="dark"]')]:
    block = css.split(selector + " {", 1)[1].split("}", 1)[0]
    for key, value in re.findall(r"--([\w-]+): (.*?);", block):
        if re.fullmatch("#[0-9a-f]{6}(?:[0-9a-f]{2})?", value):
            tokens[key] = tuple(bytes.fromhex(value[1:]))
        elif value.startswith("var(--") and value[6:-1] in tokens:
            tokens[key] = tokens[value[6:-1]]
        elif key == "highlight":
            tokens[key] = mix(tokens["sheet"], tokens["butter"], percentage(value, "butter"))
    *line, alpha = tokens["line"]
    tokens["rule"] = mix(tokens["sheet"], line, alpha / 255 * percentage(workspace, "line"))
    tokens["hover"] = mix(tokens["paper"], tokens["ink"], percentage(workspace, "ink"))
    tokens["hot-hover"] = mix(tokens["sheet"], tokens["signal"], percentage(workspace, "signal"))
    tokens["grain"] = mix(
        tokens["paper"], (0,) * 3 if theme == "Paper" else (255,) * 3, 0.02
    )

    def label(key):
        return key + " #" + bytes(tokens[key]).hex().upper()

    def cell(fg, bg, theme=theme):
        ratio = contrast(tokens[fg], tokens[bg])
        assert ratio >= 4.5, (theme, fg, bg, ratio)
        return f"{ratio:.2f}∶1"

    roles = ["ink", "muted", "rust"]
    report.extend(
        [
            "",
            "## " + theme,
            "",
            "| Background | " + " | ".join(map(label, roles)) + " |",
            "|---|---:|---:|---:|",
        ]
    )
    for background in ("paper", "sheet", "chip", "hover", "highlight", "rule", "grain"):
        report.append(
            "| "
            + label(background)
            + " | "
            + " | ".join(cell(f, background) for f in roles)
            + " |"
        )
    report.extend(["", "| Foreground | Background | Ratio |", "|---|---|---:|"])
    for f, b in [("paper", "ink"), ("black", "signal"), ("black", "hot-hover")]:
        report.append(f"| {label(f)} | {label(b)} | {cell(f, b)} |")

Path("review").mkdir(exist_ok=True)
Path("review/contrast.md").write_text("\n".join(report) + "\n")
