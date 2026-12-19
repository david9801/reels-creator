"""Decorados y atrezo low-poly. Uso: python blender/sets.py <carpeta_salida>

Decorados: piso (el piso de «tú»: salón con sofá y puerta), cocina (la cocina de la madre).
Atrezo: un GLB por objeto (taper, nevera, movil, caja, nota, lata, patatas, regalo).
El suelo de cada decorado está en z=0 y la zona de actuación es alrededor del origen, mirando hacia -Y.
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
import lib  # noqa: E402
from lib import box, cyl, ico, uvs, mat, torus  # noqa: E402


def export(path):
    lib.export_glb(path, animations=False)
    print("OK", path, os.path.getsize(path))


def room(floor_c, wall_c, wall2_c, skirting_c, w=9.0, d=7.0, h=4.6):
    floor = box("floor", (w, d, 0.1), mat("floor", floor_c), loc=(0, 0.5, -0.05))
    back = box("wall_back", (w, 0.15, h), mat("wall", wall_c), loc=(0, 3.5, h / 2))
    left = box("wall_left", (0.15, d, h), mat("wall2", wall2_c), loc=(-w / 2, 0.5, h / 2))
    right = box("wall_right", (0.15, d, h), mat("wall2", wall2_c), loc=(w / 2, 0.5, h / 2))
    sk = mat("skirting", skirting_c)
    box("skirt_back", (w, 0.04, 0.12), sk, loc=(0, 3.41, 0.06))
    box("skirt_left", (0.04, d, 0.12), sk, loc=(-w / 2 + 0.09, 0.5, 0.06))
    box("skirt_right", (0.04, d, 0.12), sk, loc=(w / 2 - 0.09, 0.5, 0.06))
    return floor, back, left, right


def window(x, z, w, h, frame_c, glass_c, y=3.42, curtains=None):
    fm = mat("winframe", frame_c)
    gm = mat("glass", glass_c, rough=0.2, emit=0.6)
    box("win_glass", (w, 0.02, h), gm, loc=(x, y + 0.03, z))
    for dx in (-w / 2, w / 2, 0):
        box("win_v", (0.07, 0.08, h + 0.07), fm, loc=(x + dx, y, z))
    for dz in (-h / 2, h / 2, 0):
        box("win_h", (w + 0.07, 0.08, 0.07), fm, loc=(x, y, z + dz))
    box("win_sill", (w + 0.3, 0.22, 0.06), fm, loc=(x, y - 0.08, z - h / 2 - 0.05))
    if curtains:
        cm = mat("curtain", curtains)
        for s in (-1, 1):
            box("curtain", (0.35, 0.06, h + 0.4), cm, loc=(x + s * (w / 2 + 0.12), y - 0.12, z + 0.05), bevel=0.03)
        cyl("rod", 0.02, 0.02, w + 1.0, mat("rod", "#6d4c3d"), loc=(x, y - 0.12, z + h / 2 + 0.28), rot=(0, 90, 0), verts=6)


def frame_pic(x, z, w, h, frame_c, pic_c, y=3.41, accent=None):
    box("pic_frame", (w, 0.04, h), mat("picframe_" + frame_c, frame_c), loc=(x, y, z))
    box("pic", (w - 0.08, 0.05, h - 0.08), mat("pic_" + pic_c, pic_c), loc=(x, y - 0.005, z))
    if accent:
        ico("pic_sun", 0.08, mat("pic_" + accent, accent), loc=(x + w * 0.15, y - 0.04, z + h * 0.15), scale=(1, 0.3, 1))
        box("pic_hill", (w * 0.6, 0.02, h * 0.25), mat("pic_hill", "#7aa36b"), loc=(x - w * 0.1, y - 0.035, z - h * 0.2), rot=(0, 12, 0))


def plant(x, y, scale=1.0):
    pot = mat("pot", "#c8643b")
    leaf = mat("leaf", "#4f9a55")
    leaf2 = mat("leaf2", "#3c7d48")
    cyl("pot", 0.18 * scale, 0.14 * scale, 0.32 * scale, pot, loc=(x, y, 0.16 * scale), verts=8)
    for i, (dx, dy, dz, r) in enumerate([(0, 0, 0.55, 0.22), (0.12, 0.05, 0.75, 0.18), (-0.1, -0.03, 0.8, 0.17), (0.02, 0.02, 0.98, 0.15)]):
        ico("leaf", r * scale, leaf if i % 2 else leaf2, loc=(x + dx * scale, y + dy * scale, dz * scale), subdiv=1)


# ---------------------------------------------------------------- piso
def build_piso(out):
    lib.reset()
    room("#c99a6b", "#e8dcc4", "#d9c9ab", "#f3ece0")
    # tablas del suelo
    for i in range(-8, 9):
        box("plank", (0.015, 7.0, 0.004), mat("plank", "#b48659"), loc=(i * 0.55, 0.5, 0.002))
    # alfombra
    cyl("rug", 1.7, 1.7, 0.02, mat("rug", "#5a7fa6"), loc=(0, 0.6, 0.01), verts=12, scale=(1.3, 0.75, 1))
    cyl("rug2", 1.35, 1.35, 0.025, mat("rug2", "#e6c35c"), loc=(0, 0.6, 0.012), verts=12, scale=(1.3, 0.75, 1))
    # sofá terracota contra la pared del fondo, asiento a z=0.45
    sofa = mat("sofa", "#c4553a")
    sofa2 = mat("sofa2", "#a8432d")
    box("sofa_base", (2.6, 0.95, 0.42), sofa2, loc=(0, 2.5, 0.25), bevel=0.05)
    box("sofa_back", (2.6, 0.3, 0.75), sofa, loc=(0, 2.95, 0.72), bevel=0.08)
    for s in (-1, 1):
        box("sofa_arm", (0.28, 0.95, 0.62), sofa, loc=(s * 1.3, 2.5, 0.42), bevel=0.08)
        box("cushion", (1.08, 0.8, 0.16), sofa, loc=(s * 0.56, 2.42, 0.52), bevel=0.06)
    box("pillow", (0.45, 0.14, 0.4), mat("pillow", "#f0c75e"), loc=(-0.85, 2.72, 0.8), rot=(0, 0, 12), bevel=0.06)
    box("pillow2", (0.42, 0.14, 0.38), mat("pillow2", "#4f8fa8"), loc=(0.9, 2.74, 0.8), rot=(0, 0, -10), bevel=0.06)
    for sx in (-1.15, 1.15):
        cyl("sofa_leg", 0.04, 0.03, 0.06, mat("wood_dark", "#4a3428"), loc=(sx, 2.15, 0.03), verts=6)
    # mesa baja
    wood = mat("wood", "#8a5a3c")
    box("coffee_top", (1.3, 0.6, 0.06), wood, loc=(0, 1.15, 0.42), bevel=0.02)
    for dx in (-0.55, 0.55):
        for dy in (-0.22, 0.22):
            box("coffee_leg", (0.06, 0.06, 0.4), wood, loc=(dx, 1.15 + dy, 0.2))
    cyl("mug", 0.05, 0.05, 0.11, mat("mug", "#f2efe6"), loc=(0.35, 1.1, 0.5), verts=8)
    box("remote", (0.06, 0.18, 0.03), mat("remote", "#2a2a33"), loc=(-0.3, 1.2, 0.46), rot=(0, 0, 20))
    # ventana y cuadros
    window(2.6, 1.9, 1.3, 1.2, "#f4efe6", "#bfe3f2", curtains="#e9a7a0")
    frame_pic(-0.55, 1.75, 0.6, 0.45, "#2b2b33", "#f2d7a7", accent="#e8784a")
    frame_pic(0.35, 1.85, 0.42, 0.55, "#c4553a", "#bfd9c8")
    # lámpara de pie
    cyl("lamp_base", 0.16, 0.16, 0.04, mat("metal", "#3a3a44", rough=0.4, metal=0.5), loc=(-1.9, 2.7, 0.02), verts=8)
    cyl("lamp_pole", 0.02, 0.02, 1.5, mat("metal", "#3a3a44"), loc=(-1.9, 2.7, 0.77), verts=6)
    cyl("lamp_shade", 0.28, 0.18, 0.32, mat("shade", "#f6e3b0", emit=0.4), loc=(-1.9, 2.7, 1.6), verts=10)
    plant(1.85, 2.85)
    # estantería
    shelf = mat("shelf", "#efe8da")
    box("shelf", (1.1, 0.3, 0.04), shelf, loc=(-2.3, 3.3, 1.5))
    for i, c in enumerate(["#c4553a", "#4f8fa8", "#e6c35c", "#5a8f5a", "#8b6bb0"]):
        box("book", (0.07, 0.22, 0.26 + 0.03 * (i % 2)), mat("book" + c, c), loc=(-2.7 + i * 0.09, 3.3, 1.66))
    # puerta en la pared izquierda (se ve en planos laterales)
    door = mat("door", "#7b4b32")
    box("door", (0.08, 1.0, 2.1), door, loc=(-4.4, 0.3, 1.05))
    box("door_frame", (0.1, 1.15, 2.2), mat("doorframe", "#f3ece0"), loc=(-4.43, 0.3, 1.1))
    ico("door_knob", 0.04, mat("gold", "#e2b33c", metal=0.6, rough=0.35), loc=(-4.34, -0.05, 1.0))
    # encimera pequeña a la derecha (cocina americana)
    counter = mat("counter", "#f2efe6")
    box("kitchen_counter", (0.7, 1.6, 0.9), mat("cab", "#6f9fa8"), loc=(4.05, 0.6, 0.45), bevel=0.02)
    box("kitchen_top", (0.76, 1.66, 0.05), counter, loc=(4.05, 0.6, 0.92))
    export(os.path.join(out, "piso.glb"))


# ---------------------------------------------------------------- cocina de la madre
def build_cocina(out):
    lib.reset()
    room("#d8c3a0", "#f4e7c7", "#efd9ae", "#c98d58")
    # baldosas del suelo en damero
    tile = mat("tile_floor", "#b8a07a")
    for i in range(-8, 9):
        for j in range(-3, 4):
            if (i + j) % 2 == 0:
                box("ftile", (0.55, 0.55, 0.004), tile, loc=(i * 0.55, 0.5 + j * 1.0 - 0.2, 0.003))
    # azulejos de la pared (franja)
    wt = mat("wall_tile", "#7fb5b0")
    wt2 = mat("wall_tile2", "#f6f1e5")
    for i in range(-14, 15):
        for j in range(4):
            box("wtile", (0.3, 0.02, 0.15), wt if (i + j) % 2 else wt2, loc=(i * 0.31, 3.41, 0.98 + j * 0.16))
    # muebles bajos y encimera
    cab = mat("cabinet", "#e8a33d")
    top = mat("worktop", "#5a4a42")
    box("cabinets", (4.6, 0.65, 0.88), cab, loc=(-0.6, 3.05, 0.44), bevel=0.02)
    box("worktop", (4.7, 0.72, 0.06), top, loc=(-0.6, 3.02, 0.91))
    for i in range(6):
        box("cab_door_line", (0.02, 0.02, 0.8), mat("cabline", "#b57a26"), loc=(-2.7 + i * 0.78, 2.72, 0.44))
        box("handle", (0.12, 0.03, 0.025), mat("metal", "#3a3a44", metal=0.5, rough=0.4), loc=(-2.5 + i * 0.78, 2.7, 0.75))
    # muebles altos
    box("upper_cab", (3.0, 0.4, 0.7), cab, loc=(-1.4, 3.2, 2.25), bevel=0.02)
    # fogones + olla
    box("hob", (0.6, 0.5, 0.02), mat("hob", "#1f1f24", rough=0.3), loc=(0.6, 3.0, 0.95))
    pot = mat("potmetal", "#c94b3b", rough=0.4)
    cyl("pot", 0.18, 0.18, 0.22, pot, loc=(0.6, 3.0, 1.07), verts=10)
    cyl("pot_lid", 0.19, 0.05, 0.05, mat("potlid", "#d9d9d9", metal=0.4, rough=0.3), loc=(0.6, 3.0, 1.2), verts=10)
    for i in range(3):
        ico("steam", 0.05 + i * 0.02, mat("steam", "#ffffff", emit=0.3), loc=(0.6 + i * 0.05, 3.0, 1.35 + i * 0.13))
    # frutero, panera
    cyl("bowl", 0.2, 0.12, 0.1, mat("bowl", "#3f7f9a"), loc=(-1.6, 3.0, 0.99), verts=10)
    for i, c in enumerate(["#e94e3c", "#f2b134", "#6fae3e"]):
        ico("fruit", 0.07, mat("fruit" + c, c), loc=(-1.65 + i * 0.07, 3.0, 1.08))
    # nevera
    fr = mat("fridge", "#eef2f2", rough=0.4)
    box("fridge", (0.85, 0.75, 2.0), fr, loc=(2.55, 3.0, 1.0), bevel=0.05)
    box("fridge_line", (0.86, 0.02, 0.02), mat("fridgeline", "#b9c2c2"), loc=(2.55, 2.62, 1.35))
    box("fridge_handle", (0.04, 0.05, 0.4), mat("metal", "#3a3a44"), loc=(2.2, 2.58, 1.6))
    for i, c in enumerate(["#e94e3c", "#f2b134", "#4f8fa8"]):
        box("magnet", (0.08, 0.02, 0.06), mat("mag" + c, c), loc=(2.4 + i * 0.13, 2.61, 1.7 - i * 0.12))
    window(-1.4, 1.95, 1.1, 0.65, "#f4efe6", "#bfe3f2", y=3.42)
    # calendario y reloj
    box("calendar", (0.4, 0.03, 0.55), mat("calendar", "#ffffff"), loc=(3.6, 3.41, 1.7))
    box("calendar_top", (0.4, 0.035, 0.12), mat("caltop", "#c94b3b"), loc=(3.6, 3.405, 1.92))
    cyl("clock", 0.2, 0.2, 0.04, mat("clock", "#ffffff"), loc=(-3.6, 3.4, 2.3), rot=(90, 0, 0), verts=12)
    torus("clock_rim", 0.2, 0.025, mat("clockrim", "#2f8f83"), loc=(-3.6, 3.38, 2.3), rot=(90, 0, 0))
    # mesa con mantel y sillas
    table = mat("table", "#9a6a45")
    cloth = mat("cloth", "#e9d9b7")
    box("table_top", (1.4, 0.9, 0.06), table, loc=(-2.6, 1.3, 0.76))
    box("tablecloth", (1.1, 0.95, 0.01), cloth, loc=(-2.6, 1.3, 0.795))
    for dx in (-0.62, 0.62):
        for dy in (-0.38, 0.38):
            box("table_leg", (0.07, 0.07, 0.74), table, loc=(-2.6 + dx, 1.3 + dy, 0.37))
    plant(3.6, 2.9, 0.9)
    # cuadro de la Virgen... no: cuadro de un bodegón
    frame_pic(2.55, 2.5, 0.5, 0.4, "#c98d58", "#f6e3b0", y=2.6)
    export(os.path.join(out, "cocina.glb"))


# ---------------------------------------------------------------- atrezo
def build_props(out):
    lib.reset()
    clear = mat("taper_lid", "#4fb6c9", rough=0.3)
    body = mat("taper_body", "#f4f4f0", rough=0.25)
    food = mat("food", "#e2843b")
    box("taper_body", (0.26, 0.18, 0.09), body, loc=(0, 0, 0.045), bevel=0.015)
    box("taper_food", (0.23, 0.15, 0.02), food, loc=(0, 0, 0.085))
    box("taper_lid", (0.275, 0.195, 0.025), clear, loc=(0, 0, 0.1), bevel=0.01)
    export(os.path.join(out, "taper.glb"))

    lib.reset()
    box("cooler_body", (0.6, 0.38, 0.36), mat("cooler", "#2f6fb5", rough=0.5), loc=(0, 0, 0.18), bevel=0.03)
    box("cooler_lid", (0.62, 0.4, 0.08), mat("cooler_lid", "#f4f4f0", rough=0.4), loc=(0, 0, 0.4), bevel=0.03)
    box("cooler_handle", (0.4, 0.05, 0.03), mat("cooler_lid", "#f4f4f0"), loc=(0, 0, 0.5))
    for s in (-1, 1):
        box("cooler_handle_side", (0.03, 0.05, 0.08), mat("cooler_lid", "#f4f4f0"), loc=(s * 0.2, 0, 0.46))
    export(os.path.join(out, "nevera.glb"))

    lib.reset()
    box("phone", (0.075, 0.015, 0.15), mat("phone", "#20222b", rough=0.3), loc=(0, 0, 0), bevel=0.008)
    box("screen", (0.065, 0.004, 0.13), mat("screen", "#7fd3f0", emit=0.8), loc=(0, -0.009, 0))
    export(os.path.join(out, "movil.glb"))

    lib.reset()
    box("box", (0.5, 0.4, 0.36), mat("cardboard", "#c99a5b"), loc=(0, 0, 0.18), bevel=0.01)
    box("tape", (0.08, 0.41, 0.005), mat("tape", "#e8d7a6"), loc=(0, 0, 0.362))
    box("label", (0.16, 0.005, 0.1), mat("label", "#ffffff"), loc=(0.1, -0.203, 0.2))
    export(os.path.join(out, "caja.glb"))

    lib.reset()
    box("note", (0.16, 0.002, 0.11), mat("note", "#fff4a8"), loc=(0, 0, 0))
    for i in range(3):
        box("line", (0.12 - i * 0.02, 0.003, 0.006), mat("ink", "#3b3bb0"), loc=(-i * 0.01, -0.002, 0.03 - i * 0.025))
    export(os.path.join(out, "nota.glb"))

    # lata de conserva gourmet: rectangular, dorada, con faja de papel
    lib.reset()
    box("can_body", (0.12, 0.08, 0.03), mat("can", "#d8b04a", rough=0.3, metal=0.7), loc=(0, 0, 0.015), bevel=0.012)
    box("can_band", (0.124, 0.084, 0.018), mat("can_band", "#b3242c"), loc=(0, 0, 0.015))
    box("can_label", (0.05, 0.002, 0.012), mat("can_label", "#f3e7c4"), loc=(0, -0.043, 0.015))
    torus("can_ring", 0.012, 0.003, mat("can", "#d8b04a"), loc=(0.04, 0, 0.032), major=8, minor=3)
    export(os.path.join(out, "lata.glb"))

    # bolsa de patatas fritas
    lib.reset()
    box("chips_bag", (0.2, 0.08, 0.26), mat("chips", "#f2c230", rough=0.4), loc=(0, 0, 0.13), bevel=0.03)
    box("chips_band", (0.205, 0.085, 0.06), mat("chips_band", "#d2392b", rough=0.4), loc=(0, 0, 0.14))
    export(os.path.join(out, "patatas.glb"))

    # regalo pequeño con lazo
    lib.reset()
    box("gift", (0.18, 0.14, 0.08), mat("gift", "#2f7fc1", rough=0.5), loc=(0, 0, 0.04), bevel=0.006)
    rib = mat("ribbon", "#f0c330", rough=0.4)
    box("ribbon_x", (0.185, 0.025, 0.085), rib, loc=(0, 0, 0.04))
    box("ribbon_y", (0.025, 0.145, 0.085), rib, loc=(0, 0, 0.04))
    for s in (-1, 1):
        torus("bow", 0.025, 0.008, rib, loc=(s * 0.022, 0, 0.09), rot=(90, 0, s * 30), major=8, minor=4)
    export(os.path.join(out, "regalo.glb"))


if __name__ == "__main__":
    out = sys.argv[-1]
    os.makedirs(out, exist_ok=True)
    build_piso(out)
    build_cocina(out)
    build_props(out)
