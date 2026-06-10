# Ryppl — Architecture Diagram

Single-page system architecture for the Ryppl AI wellness companion: components, integration layers, and protocols.

## Files

| File | Use |
|---|---|
| `ryppl-architecture.png` | Ready-to-view image (2580×1770, transparent bg). Drop into decks/docs. |
| `ryppl-architecture.svg` | Vector image — crisp at any zoom; editable in any vector tool. |
| `ryppl-architecture.drawio` | **Editable source.** Open at [diagrams.net](https://app.diagrams.net) or **import into Lucidchart** (File → Import → draw.io). |
| `generate-diagram.js` | Generator — edit the `nodes` / `edges` / `layers` arrays and regenerate both SVG + drawio from one source of truth. |

## How to modify

**Easiest (visual):** open `ryppl-architecture.drawio` in diagrams.net or Lucidchart and drag/edit directly.

**As code (keeps SVG + drawio in sync):** edit `generate-diagram.js`, then:

```bash
node generate-diagram.js          # writes .svg + .drawio
# optional: re-render the PNG with headless Chrome
cat > _render.html <<'EOF'
<!doctype html><body style="margin:0"><img src="ryppl-architecture.svg" width="1720" height="1180"></body>
EOF
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu \
  --force-device-scale-factor=1.5 --window-size=1720,1180 --default-background-color=00000000 \
  --screenshot="ryppl-architecture.png" "file://$PWD/_render.html"; rm _render.html
```

## Layers (top → bottom)

Client → Edge/API → Application (Spring Boot modular monolith) → Event Backbone → AI Orchestration (Spring AI) → Data (PostgreSQL ecosystem), with an External Services & AWS column down the right.

See `../ARCHITECTURE.md` for the full narrative and the detailed per-area Mermaid diagrams.
