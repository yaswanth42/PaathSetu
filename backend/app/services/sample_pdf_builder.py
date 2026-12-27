"""Generates a clean, multi-page demonstration Engineering Physics PDF via PyMuPDF."""
from __future__ import annotations

from pathlib import Path

import pymupdf

PAGES = [
    (
        "Unit 1: Waves and Wave Motion — Demonstration Chapter (Page 1)",
        [
            "DEMO CONTENT — Illustrative First-Year Engineering Physics Chapter for PaathaSetu Pilot.",
            "1.1 What is Wave Motion?\n"
            "Wave motion is the propagation of a disturbance through a medium or space that transfers energy "
            "and momentum from one region to another without the permanent net transport of matter. "
            "When a small stone is dropped into a calm pond, concentric ripples spread outward across the "
            "water surface. Each water particle oscillates locally near its mean equilibrium position while "
            "the wave energy travels outward.",
            "1.2 Mechanical and Electromagnetic Waves\n"
            "Mechanical waves require a material medium (solid, liquid, or gas) for propagation. Examples "
            "include sound waves in air, water ripples, and waves on a stretched string. Electromagnetic "
            "waves such as light, X-rays, and radio waves do not require a material medium and can propagate "
            "through vacuum at the speed of light c = 3 × 10^8 m/s.",
            "1.3 Types of Mechanical Waves\n"
            "Transverse Wave: The particles of the medium vibrate perpendicular to the direction of wave "
            "propagation. It consists of alternating crests (highest points) and troughs (lowest points). "
            "Example: waves on a guitar string or ripples on water.\n"
            "Longitudinal Wave: The particles of the medium vibrate parallel to the direction of wave "
            "propagation. It consists of alternating compressions (high pressure) and rarefactions (low pressure). "
            "Example: sound waves in air.",
        ],
    ),
    (
        "Unit 1: Wave Parameters and Wave Equation (Page 2)",
        [
            "2.1 Fundamental Wave Parameters\n"
            "Amplitude (A): The maximum displacement of a vibrating particle from its mean equilibrium position. "
            "SI unit: meter (m). Larger amplitude corresponds to greater energy carried by the wave.\n"
            "Wavelength (lambda): The distance between two successive crests or two successive troughs "
            "(or two consecutive particles in the same phase). SI unit: meter (m).",
            "Frequency (f): The number of complete oscillations or wave cycles passing a fixed point per second. "
            "SI unit: Hertz (Hz), where 1 Hz = 1 s^-1.\n"
            "Time Period (T): The time taken by a particle to complete one full oscillation. "
            "SI unit: second (s). Relation: T = 1 / f.",
            "2.2 Wave Velocity Relation\n"
            "Wave velocity (v) is the distance travelled by the wave disturbance per unit time. "
            "In one time period T, the wave advances by one wavelength lambda. Therefore:\n"
            "v = lambda / T = f * lambda\n"
            "where v is wave velocity (m/s), f is frequency (Hz), and lambda is wavelength (m).",
            "2.3 Worked Numerical Example\n"
            "Problem: A sound wave travelling in air has a frequency of 512 Hz and a wavelength of 0.67 m. "
            "Calculate the wave velocity and time period.\n"
            "Given: f = 512 Hz, lambda = 0.67 m.\n"
            "Solution: v = f * lambda = 512 * 0.67 = 343.04 m/s. "
            "Time period T = 1 / f = 1 / 512 = 0.00195 s (1.95 ms).",
        ],
    ),
    (
        "Unit 1: Superposition, Interference, Standing Waves & Resonance (Page 3)",
        [
            "3.1 Principle of Superposition\n"
            "When two or more waves meet simultaneously at a point in a medium, the resultant displacement "
            "is equal to the vector sum of the individual displacements produced by each wave at that point: "
            "y = y1 + y2 + ... + yn.",
            "3.2 Interference of Waves\n"
            "Interference is the redistribution of wave intensity resulting from the superposition of two "
            "coherent waves (same frequency and constant phase difference). "
            "Constructive interference occurs when crests meet crests (path difference = n * lambda), producing "
            "maximum amplitude. Destructive interference occurs when a crest meets a trough "
            "(path difference = (n + 1/2) * lambda), producing minimum amplitude.",
            "3.3 Standing Waves and Resonance\n"
            "Standing (stationary) waves are formed by the superposition of two identical waves travelling in "
            "opposite directions along the same path, such as on a plucked string fixed at both ends. "
            "Points of zero displacement are called nodes, and points of maximum displacement are called antinodes. "
            "Resonance occurs when the frequency of an external periodic driving force equals the natural frequency "
            "of a vibrating system, resulting in a very large amplitude of vibration.",
            "3.4 Phase Difference and Path Difference\n"
            "Two points separated by a path difference delta_x along a wave have a phase difference:\n"
            "delta_phi = (2 * pi / lambda) * delta_x\n"
            "This formula is essential in laboratory experiments involving tuning forks, Kundt's tube, and interferometers.",
        ],
    ),
    (
        "Unit 1: Acoustics, Doppler Effect & Exam Formula Sheet (Page 4)",
        [
            "4.1 Doppler Effect\n"
            "The Doppler effect is the apparent change in frequency of a wave observed when there is relative "
            "motion between the source of the wave and the observer. When an ambulance siren moves toward a "
            "listener, the pitch appears higher (higher apparent frequency). When it moves away, the pitch appears lower.",
            "4.2 Doppler Effect Formula\n"
            "For sound waves in stationary air: f' = f * (v + vo) / (v - vs), "
            "where f' is apparent frequency, f is actual source frequency, v is speed of sound in air, "
            "vo is velocity of observer (positive toward source), and vs is velocity of source (positive toward observer).",
            "4.3 Key Formulas Summary\n"
            "- Time Period and Frequency: T = 1 / f (unit: s, Hz)\n"
            "- Wave Equation: v = f * lambda (unit: m/s)\n"
            "- Phase Difference: delta_phi = (2 * pi / lambda) * delta_x (unit: radian)\n"
            "- Newton's Second Law (reference mechanics recall): F = m * a (unit: newton, N)\n"
            "- Doppler Formula: f' = f * (v + vo) / (v - vs)",
            "4.4 Exam Preparation Note\n"
            "Always state SI units clearly in examination answers. Distinguish clearly between frequency "
            "(cycles per second, Hz) and wavelength (physical distance between consecutive crests, m). "
            "When wave velocity is constant, increasing frequency decreases wavelength inversely.",
        ],
    ),
]


def ensure_sample_pdf(output_path: Path) -> Path:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if output_path.exists() and output_path.stat().st_size > 1000:
        return output_path

    doc = pymupdf.open()
    for title, paragraphs in PAGES:
        page = doc.new_page(width=595, height=842)  # A4
        y = 56
        # Header bar
        page.draw_rect(pymupdf.Rect(42, 36, 553, 82), color=(0.31, 0.27, 0.90), fill=(0.93, 0.95, 1.0))
        page.insert_text((54, 65), title, fontsize=13.5, fontname="helv", color=(0.18, 0.16, 0.52))
        y = 112
        for block in paragraphs:
            lines = block.split("\n")
            rect = pymupdf.Rect(48, y, 548, y + 175)
            page.insert_textbox(
                rect,
                block,
                fontsize=11,
                fontname="helv",
                color=(0.12, 0.16, 0.22),
                lineheight=1.45,
            )
            approx_lines = max(len(lines), int(len(block) / 72) + 1)
            y += approx_lines * 18 + 26
        # Footer
        page.insert_text(
            (48, 812),
            "PaathaSetu DEMO CONTENT | First-Year Engineering Physics | Team DUAL LENS (GHCI Round 2)",
            fontsize=8.5,
            fontname="helv",
            color=(0.45, 0.49, 0.55),
        )
    doc.save(str(output_path))
    doc.close()
    return output_path
