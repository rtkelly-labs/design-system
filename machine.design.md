---
version: "1.0"
name: "@rtkelly-labs/design-system"
description: "Machine-readable design tokens for Google Stitch CLI and automated parsers for rtkelly labs."
themes:
  default: "midnight"
  supported: ["midnight", "sketch"]
colors:
  midnight:
    canvas: "#1e2428"
    surface_base: "#1e2428"
    surface_raised: "#2a3237"
    surface_sunken: "#171c20"
    text_primary: "#e4e4e7"
    text_secondary: "#b9b9bf"
    text_muted: "#9a9aa1"
    border_strong: "#818c92"
    border_default: "#737e84"
    border_subtle: "#414b51"
    accent_primary: "#38c8e0" # Cyan
    accent_secondary: "#b9a6ff" # Violet
    accent_tertiary: "#ee92ea" # Magenta
    accent_quiet: "#9999b0"
    intent_info: "#38c8e0"
    intent_success: "#68da78"
    intent_warning: "#dcb548"
    intent_danger: "#ff8585"
  sketch:
    canvas: "#f5f3ec"
    surface_base: "#f5f3ec"
    surface_raised: "#ffffff"
    surface_sunken: "#efeadf"
    text_primary: "#23262e"
    text_secondary: "#33373f"
    text_muted: "#5c5546"
    border_strong: "#23262e"
    border_default: "#8f8672"
    border_subtle: "#c8c3b4"
    accent_primary: "#1450d7" # Blue
    accent_secondary: "#7d00f4" # Violet
    accent_tertiary: "#b4006c" # Pink
    accent_quiet: "#6a6252"
    intent_info: "#1450d7"
    intent_success: "#006b2e"
    intent_warning: "#705a00"
    intent_danger: "#bd0010"
typography:
  display: 'Space Grotesk, Inter, "Symbols Nerd Font Mono", "DS Symbols", sans-serif'
  body: 'Inter, "Symbols Nerd Font Mono", "DS Symbols", sans-serif'
  mono: '"IBM Plex Mono", "Symbols Nerd Font Mono", "DS Symbols", "Courier New", monospace'
  pixel: 'VT323, "Symbols Nerd Font Mono", "DS Symbols", monospace'
rounded:
  none: "0px"
  sm: "0px"
  md: "0px"
  lg: "0px"
  full: "0px"
elevation:
  shadow_sm: "2px 2px 0 0 var(--ds-shadow-color)"
  shadow_md: "4px 4px 0 0 var(--ds-shadow-color)"
  shadow_lg: "6px 6px 0 0 var(--ds-shadow-color)"
spacing:
  unit: "4px"
  density: "compact"
---

# machine.design.md — machine-readable token specification

This file provides machine-readable token definitions for programmatic parsers, CLI utilities (e.g. `stitch upload design machine.design.md`), and automated design-to-code pipelines.

Human editorial judgment, layout composition rules, and negative guardrails are documented in [`design.md`](./design.md).
