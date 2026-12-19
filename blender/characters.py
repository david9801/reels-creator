"""Construye los personajes low-poly con rig y biblioteca de clips, y los exporta a GLB.

Uso: python blender/characters.py <carpeta_salida>
Cada personaje sale en su propio GLB con todas las animaciones (una por clip).
Las piezas son rígidas y van emparentadas a huesos (estilo muñeco), así no hace falta pesar vértices.
Objetos con nombre fijo que usa el montaje: Mouth (morph "open"), Eye_L, Eye_R.
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Vector

sys.path.insert(0, os.path.dirname(__file__))
import lib  # noqa: E402

FPS = 30

# ---------------------------------------------------------------- rig
BONES = {
    # name: (head, tail, parent)
    "root": ((0, 0, 0), (0, 0, 0.25), None),
    "hips": ((0, 0, 0.78), (0, 0, 0.92), "root"),
    "spine": ((0, 0, 0.92), (0, 0, 1.12), "hips"),
    "chest": ((0, 0, 1.12), (0, 0, 1.34), "spine"),
    "neck": ((0, 0, 1.34), (0, 0, 1.44), "chest"),
    "head": ((0, 0, 1.44), (0, 0, 1.86), "neck"),
    "upper_arm.L": ((0.25, 0, 1.30), (0.28, 0, 1.04), "chest"),
    "forearm.L": ((0.28, 0, 1.04), (0.30, 0, 0.82), "upper_arm.L"),
    "hand.L": ((0.30, 0, 0.82), (0.30, 0, 0.72), "forearm.L"),
    "upper_arm.R": ((-0.25, 0, 1.30), (-0.28, 0, 1.04), "chest"),
    "forearm.R": ((-0.28, 0, 1.04), (-0.30, 0, 0.82), "upper_arm.R"),
    "hand.R": ((-0.30, 0, 0.82), (-0.30, 0, 0.72), "forearm.R"),
    "thigh.L": ((0.1, 0, 0.80), (0.1, 0, 0.43), "hips"),
    "shin.L": ((0.1, 0, 0.43), (0.1, 0, 0.06), "thigh.L"),
    "thigh.R": ((-0.1, 0, 0.80), (-0.1, 0, 0.43), "hips"),
    "shin.R": ((-0.1, 0, 0.43), (-0.1, 0, 0.06), "thigh.R"),
}


def build_armature(name):
    arm_data = bpy.data.armatures.new(name + "_rig")
    arm = bpy.data.objects.new(name, arm_data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for bname, (h, t, p) in BONES.items():
        b = arm_data.edit_bones.new(bname)
        b.head = h
        b.tail = t
        b.roll = 0
        if p:
            b.parent = arm_data.edit_bones[p]
            b.use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return arm


# ---------------------------------------------------------------- geometría
def build_body(arm, look):
    """look: dict con colores y estilo. Devuelve nada; emparenta piezas a huesos."""
    L = lib
    skin = L.mat("skin_" + look["id"], look["skin"])
    top = L.mat("top_" + look["id"], look["top"])
    bottom = L.mat("bottom_" + look["id"], look["bottom"])
    shoe = L.mat("shoe_" + look["id"], look["shoe"])
    hair = L.mat("hair_" + look["id"], look["hair"])
    dark = L.mat("eye", "#1d1a22", rough=0.3)
    white = L.mat("eyewhite", "#fbf7ef", rough=0.4)
    mouth_m = L.mat("mouth", "#6b1f2a", rough=0.6)
    brow_m = L.mat("brow_" + look["id"], look.get("brow", look["hair"]))

    parts = {}

    def add(bone, obj):
        parts.setdefault(bone, []).append(obj)

    # torso (un poco de barriga en la base)
    add("spine", L.cyl("torso_low", 0.215, 0.2, 0.24, top, loc=(0, 0, 1.0), verts=10, scale=(1, 0.78, 1)))
    add("chest", L.cyl("torso_up", 0.2, 0.17, 0.24, top, loc=(0, 0, 1.22), verts=10, scale=(1, 0.78, 1)))
    add("chest", L.uvs("shoulders", 0.19, top, loc=(0, 0, 1.31), scale=(1.25, 0.8, 0.45), seg=10, rings=5))
    add("hips", L.cyl("pelvis", 0.2, 0.215, 0.16, bottom, loc=(0, 0, 0.84), verts=10, scale=(1, 0.8, 1)))
    if look.get("skirt"):
        add("hips", L.cyl("skirt", 0.3, 0.2, 0.42, bottom, loc=(0, 0, 0.66), verts=10, scale=(1, 0.85, 1)))
    if look.get("apron"):
        ap = L.mat("apron_" + look["id"], look["apron"])
        add("spine", L.box("apron_top", (0.24, 0.02, 0.26), ap, loc=(0, -0.172, 1.1)))
        add("hips", L.box("apron_low", (0.36, 0.02, 0.36), ap, loc=(0, -0.2, 0.74)))
        add("hips", L.box("apron_pocket", (0.16, 0.025, 0.08), L.mat("apron2_" + look["id"], look["apron2"]), loc=(0, -0.215, 0.72)))
    if look.get("hood"):
        add("chest", L.torus("hood", 0.14, 0.055, top, loc=(0, 0.04, 1.35), rot=(12, 0, 0), scale=(1, 0.9, 1)))
        add("spine", L.box("pocket", (0.22, 0.03, 0.08), L.mat("top2_" + look["id"], look["top2"]), loc=(0, -0.17, 0.98)))
        stripe = L.mat("top2_" + look["id"], look["top2"])
        add("chest", L.box("logo", (0.11, 0.02, 0.06), stripe, loc=(0, -0.155, 1.2)))
    if look.get("drawstrings"):
        ds = L.mat("strings_" + look["id"], look["drawstrings"])
        for s_, x in (("L", 1), ("R", -1)):
            add("chest", L.cyl(f"string_{s_}", 0.011, 0.011, 0.2, ds, loc=(0.05 * x, -0.165, 1.2), verts=6))
    if look.get("chest_logo"):
        add("chest", L.box("chest_logo", (0.06, 0.02, 0.06), L.mat("logo_" + look["id"], look["chest_logo"]),
                           loc=(-0.09, -0.16, 1.24), rot=(0, 0, 0)))
    add("neck", L.cyl("neck", 0.06, 0.06, 0.12, skin, loc=(0, 0, 1.4), verts=8))
    if look.get("necklace"):
        add("neck", L.torus("necklace", 0.085, 0.012, L.mat("gold", "#e2b33c", rough=0.35, metal=0.6), loc=(0, -0.01, 1.37), rot=(10, 0, 0), major=10, minor=4))

    for s, x in (("L", 1), ("R", -1)):
        add(f"upper_arm.{s}", L.cyl(f"uarm_{s}", 0.062, 0.055, 0.27, top, loc=(0.265 * x, 0, 1.17), verts=8))
        sleeve_mat = top if look.get("long_sleeves", True) else skin
        add(f"forearm.{s}", L.cyl(f"farm_{s}", 0.055, 0.048, 0.23, sleeve_mat, loc=(0.29 * x, 0, 0.93), verts=8))
        add(f"hand.{s}", L.ico(f"hand_{s}", 0.058, skin, loc=(0.3 * x, -0.005, 0.77), scale=(0.85, 1, 1.1)))
        add(f"hand.{s}", L.ico(f"thumb_{s}", 0.025, skin, loc=(0.3 * x - 0.0 * x, -0.05, 0.8)))
        if look.get("skirt"):
            add(f"thigh.{s}", L.cyl(f"thigh_{s}", 0.07, 0.06, 0.37, skin, loc=(0.1 * x, 0, 0.6), verts=8))
            add(f"shin.{s}", L.cyl(f"shin_{s}", 0.06, 0.05, 0.37, skin, loc=(0.1 * x, 0, 0.245), verts=8))
        else:
            add(f"thigh.{s}", L.cyl(f"thigh_{s}", 0.085, 0.072, 0.38, bottom, loc=(0.1 * x, 0, 0.6), verts=8))
            add(f"shin.{s}", L.cyl(f"shin_{s}", 0.072, 0.065, 0.37, bottom, loc=(0.1 * x, 0, 0.245), verts=8))
        add(f"shin.{s}", L.box(f"shoe_{s}", (0.13, 0.22, 0.08), shoe, loc=(0.1 * x, -0.04, 0.04), bevel=0.02))
        if look.get("shoe_sole"):
            add(f"shin.{s}", L.box(f"sole_{s}", (0.135, 0.225, 0.025), L.mat("sole", "#f4f1ea"), loc=(0.1 * x, -0.04, 0.0125)))

    # cabeza
    hz = 1.66
    add("head", L.ico("head", 0.27, skin, loc=(0, 0, hz), scale=(1, 0.93, 1.06), subdiv=2))
    add("head", L.ico("nose", 0.045, skin, loc=(0, -0.255, hz - 0.03), scale=(0.9, 0.8, 1.1)))
    for s, x in (("L", 1), ("R", -1)):
        add("head", L.ico(f"ear_{s}", 0.055, skin, loc=(0.262 * x, 0, hz), scale=(0.5, 0.8, 1)))
        brow = L.box(f"brow_{s}", (0.085, 0.02, look.get("brow_h", 0.022)), brow_m, loc=(0.085 * x, -0.243, hz + 0.105),
                     rot=(0, look.get("brow_tilt", 8) * x, 0))
        add("head", brow)
        if look.get("earrings"):
            add("head", L.ico(f"earring_{s}", 0.022, L.mat("gold", "#e2b33c", rough=0.35, metal=0.6), loc=(0.27 * x, -0.01, hz - 0.075)))
    # ojos: blanco + pupila, cada uno un objeto para parpadear
    eyes = []
    for s, x in (("L", 1), ("R", -1)):
        w = L.uvs(f"Eye_{s}", 0.05, white, loc=(0.085 * x, -0.228, hz + 0.03), scale=(0.9, 0.45, 1.15), seg=10, rings=6)
        p = L.uvs(f"pupil_{s}", 0.028, dark, loc=(0.085 * x, -0.252, hz + 0.025), scale=(0.95, 0.4, 1.15), seg=8, rings=5)
        g = L.ico(f"glint_{s}", 0.008, white, loc=(0.085 * x + 0.008, -0.262, hz + 0.038), subdiv=1)
        eye = lib.join([w, p, g], f"Eye_{s}")
        # origen en el centro del ojo para escalar
        bpy.context.view_layer.update()
        eyes.append(eye)
        add("head", eye)
    # boca con morph "open"
    mouth = L.uvs("Mouth", 1.0, mouth_m, loc=(0, -0.247, hz - 0.11), scale=(0.07, 0.03, 0.014), seg=10, rings=6)
    mouth.shape_key_add(name="Basis")
    sk = mouth.shape_key_add(name="open")
    for v in sk.data:
        co = v.co.copy()
        v.co = Vector((co.x * 0.8, co.y, co.z * 4.2 - 0.6))
    add("head", mouth)
    if look.get("glasses_on_head"):
        gm = L.mat("glasses", look.get("glasses", "#7a3b8f"), rough=0.4)
        for s, x in (("L", 1), ("R", -1)):
            add("head", L.torus(f"lens_{s}", 0.055, 0.011, gm, loc=(0.07 * x, -0.17, hz + 0.24), rot=(55, 0, 0), major=10, minor=4))
        add("head", L.box("bridge", (0.04, 0.012, 0.012), gm, loc=(0, -0.185, hz + 0.255), rot=(55, 0, 0)))
    if look.get("mustache"):
        mw, mh = look.get("mustache_size", (0.13, 0.035))
        add("head", L.box("mustache", (mw, 0.04, mh), brow_m, loc=(0, -0.255, hz - 0.075), bevel=min(0.012, mh / 3)))
    if look.get("beard"):
        bm_ = L.mat("beard_" + look["id"], look["beard"])
        # barba: mandíbula y mejillas detrás del plano de la boca, para que la boca se vea
        add("head", L.ico("beard_jaw", 1.0, bm_, loc=(0, -0.1, hz - 0.15), scale=(0.25, 0.17, 0.13), subdiv=2))
        add("head", L.ico("beard_chin", 0.07, bm_, loc=(0, -0.215, hz - 0.205), scale=(1.3, 0.7, 0.9), subdiv=1))
        for s_, x in (("L", 1), ("R", -1)):
            add("head", L.box(f"beard_cheek_{s_}", (0.05, 0.12, 0.13), bm_, loc=(0.225 * x, -0.07, hz - 0.07), bevel=0.02))
    if look.get("sunglasses"):
        fr = L.mat("sg_frame_" + look["id"], look["sunglasses"], rough=0.35)
        lens = L.mat("sg_lens", "#1b1716", rough=0.08, metal=0.2)
        for s_, x in (("L", 1), ("R", -1)):
            add("head", L.uvs(f"sg_lens_{s_}", 1.0, lens, loc=(0.09 * x, -0.27, hz + 0.025), scale=(0.078, 0.014, 0.052), seg=12, rings=6))
            add("head", L.torus(f"sg_rim_{s_}", 0.06, 0.01, fr, loc=(0.09 * x, -0.272, hz + 0.025), rot=(90, 0, 0), major=12, minor=4, scale=(1.3, 0.88, 1)))
            add("head", L.box(f"sg_arm_{s_}", (0.012, 0.2, 0.014), fr, loc=(0.228 * x, -0.14, hz + 0.04)))
        add("head", L.box("sg_bridge", (0.04, 0.012, 0.012), fr, loc=(0, -0.272, hz + 0.045)))
    if look.get("earbud"):
        add("head", L.ico("earbud", 0.022, L.mat("earbud", look["earbud"], rough=0.3), loc=(-0.27, -0.03, hz - 0.01), subdiv=1))

    # pelo
    hs = look["hair_style"]
    if hs == "bun":
        add("head", L.ico("hair_cap", 0.285, hair, loc=(0, 0.06, hz + 0.1), scale=(1.04, 1.0, 0.92), subdiv=2))
        add("head", L.ico("hair_bun", 0.13, hair, loc=(0, 0.16, hz + 0.32), subdiv=1))
        for i, (x, z) in enumerate([(-0.22, 0.14), (0.22, 0.14), (-0.13, 0.25), (0.13, 0.25), (0, 0.28)]):
            add("head", L.ico(f"curl{i}", 0.075, hair, loc=(x, -0.11, hz + z), subdiv=1))
    elif hs == "messy":
        add("head", L.ico("hair_cap", 0.285, hair, loc=(0, 0.035, hz + 0.06), scale=(1.03, 1.0, 0.92), subdiv=1))
        for i, (x, y, z, r) in enumerate([(-0.15, -0.16, 0.2, 0.1), (0.0, -0.19, 0.22, 0.11), (0.15, -0.15, 0.2, 0.1),
                                          (0.08, -0.05, 0.3, 0.1), (-0.09, 0.02, 0.29, 0.1), (0.0, 0.15, 0.22, 0.12)]):
            add("head", L.ico(f"tuft{i}", r, hair, loc=(x, y, hz + z), subdiv=1, rot=(i * 25, i * 40, i * 13)))
    elif hs == "fringe":
        # corte corto con flequillo recto (tipo cazo)
        add("head", L.ico("hair_cap", 0.285, hair, loc=(0, 0.03, hz + 0.08), scale=(1.03, 1.0, 0.86), subdiv=2))
        add("head", L.box("hair_fringe", (0.42, 0.14, 0.085), hair, loc=(0, -0.18, hz + 0.15), rot=(-8, 0, 0), bevel=0.025))
        for s_, x in (("L", 1), ("R", -1)):
            add("head", L.box(f"hair_side_{s_}", (0.05, 0.2, 0.13), hair, loc=(0.255 * x, -0.02, hz + 0.08), bevel=0.02))
    elif hs == "curly":
        # rizos con volumen arriba, laterales cortos
        add("head", L.ico("hair_cap", 0.282, hair, loc=(0, 0.04, hz + 0.05), scale=(1.03, 1.0, 0.85), subdiv=1))
        rizos = [(-0.17, -0.13, 0.22), (-0.06, -0.19, 0.25), (0.06, -0.19, 0.25), (0.17, -0.13, 0.22),
                 (-0.2, -0.02, 0.27), (-0.08, -0.06, 0.34), (0.06, -0.07, 0.35), (0.19, -0.02, 0.28),
                 (-0.13, 0.08, 0.32), (0.0, 0.05, 0.38), (0.13, 0.08, 0.32), (0.0, 0.17, 0.26),
                 (-0.16, 0.15, 0.2), (0.16, 0.15, 0.2), (0.02, -0.2, 0.17)]
        for i, (x, y, z) in enumerate(rizos):
            add("head", L.ico(f"curl{i}", 0.085 + 0.012 * (i % 3), hair, loc=(x, y, hz + z), subdiv=1, rot=(i * 31, i * 17, i * 47)))
    elif hs == "short":
        add("head", L.ico("hair_cap", 0.28, hair, loc=(0, 0.04, hz + 0.07), scale=(1.03, 1.0, 0.85), subdiv=1))

    # headphones (para el hijo)
    if look.get("headphones"):
        hp = L.mat("headphones", look["headphones"], rough=0.5)
        add("head", L.torus("hp_band", 0.29, 0.022, hp, loc=(0, 0.0, hz + 0.02), rot=(90, 0, 0), major=14, minor=4, scale=(1, 1, 1.05)))
        for s, x in (("L", 1), ("R", -1)):
            add("head", L.cyl(f"hp_cup_{s}", 0.07, 0.07, 0.06, hp, loc=(0.285 * x, 0, hz - 0.02), rot=(0, 90, 0), verts=10))

    # unir por hueso y emparentar
    for bone, objs in parts.items():
        keep = [o for o in objs if o.name.startswith(("Eye_", "Mouth"))]
        rest = [o for o in objs if o not in keep]
        if rest:
            geo = lib.join(rest, f"{look['id']}_{bone}_geo") if len(rest) > 1 else rest[0]
            lib.parent_bone(geo, arm, bone)
        for o in keep:
            lib.parent_bone(o, arm, bone)


# ---------------------------------------------------------------- animaciones
_rest_q = {}


def _rest(arm, bone):
    if bone not in _rest_q:
        _rest_q[bone] = arm.data.bones[bone].matrix_local.to_quaternion()
    return _rest_q[bone]


def set_pose(arm, pose):
    """pose: {bone: (rx, ry, rz) grados en ejes del armature, o "loc": (x,y,z) para root}."""
    for pb in arm.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    for bone, val in pose.items():
        if bone == "hips_loc":
            # desplazamiento de cadera en ejes del armature (hueso vertical: x->x, z->y local, y->-z local)
            x, y, z = val
            arm.pose.bones["hips"].location = (x, z, -y)
            continue
        q_world = Euler([math.radians(a) for a in val], "XYZ").to_quaternion()
        r = _rest(arm, bone)
        arm.pose.bones[bone].rotation_quaternion = r.inverted() @ q_world @ r


def key_all(arm, frame):
    for pb in arm.pose.bones:
        pb.keyframe_insert("rotation_quaternion", frame=frame)
        pb.keyframe_insert("location", frame=frame)


# Pose base: brazos un poco separados del cuerpo
BASE = {"upper_arm.L": (0, -8, 0), "upper_arm.R": (0, 8, 0), "forearm.L": (-12, 0, 0), "forearm.R": (-12, 0, 0)}


def P(**kw):
    d = dict(BASE)
    for k, v in kw.items():
        d[k.replace("_L", ".L").replace("_R", ".R")] = v
    return d


def merge(*ds):
    out = {}
    for d in ds:
        out.update(d)
    return out


def clips():
    """Biblioteca de clips. Cada clip: lista de (frame, pose). El último frame = primero para loops."""
    c = {}
    breathe_a = {"chest": (1.5, 0, 0), "head": (-1, 0, 0)}
    breathe_b = {"chest": (-1, 0, 0), "head": (1.5, 0, 0)}
    c["idle"] = [(0, merge(P(), breathe_a)), (45, merge(P(), breathe_b)), (90, merge(P(), breathe_a))]

    c["talk"] = [
        (0, P(head=(4, 0, 4), forearm_R=(-55, 0, 10), upper_arm_R=(-15, 10, 0))),
        (12, P(head=(-4, 0, -2), forearm_R=(-80, 0, 25), upper_arm_R=(-22, 14, 0), chest=(0, 0, -3))),
        (24, P(head=(5, 0, 6), forearm_R=(-50, 0, 0), upper_arm_R=(-10, 8, 0), forearm_L=(-30, 0, 0))),
        (36, P(head=(-2, 0, -5), forearm_R=(-85, 0, 30), upper_arm_R=(-25, 20, 0), chest=(0, 0, 3))),
        (48, P(head=(4, 0, 4), forearm_R=(-55, 0, 10), upper_arm_R=(-15, 10, 0))),
    ]
    c["talk_both"] = [
        (0, P(head=(3, 0, 0), upper_arm_L=(-15, -20, 0), upper_arm_R=(-15, 20, 0), forearm_L=(-70, 0, -20), forearm_R=(-70, 0, 20))),
        (10, P(head=(-5, 0, 3), upper_arm_L=(-20, -32, 0), upper_arm_R=(-20, 32, 0), forearm_L=(-60, 0, -35), forearm_R=(-60, 0, 35), chest=(-3, 0, 0))),
        (20, P(head=(4, 0, -3), upper_arm_L=(-12, -18, 0), upper_arm_R=(-12, 18, 0), forearm_L=(-80, 0, -15), forearm_R=(-80, 0, 15))),
        (30, P(head=(-3, 0, 2), upper_arm_L=(-22, -30, 0), upper_arm_R=(-22, 30, 0), forearm_L=(-55, 0, -30), forearm_R=(-55, 0, 30), chest=(-2, 0, 0))),
        (40, P(head=(3, 0, 0), upper_arm_L=(-15, -20, 0), upper_arm_R=(-15, 20, 0), forearm_L=(-70, 0, -20), forearm_R=(-70, 0, 20))),
    ]
    point = P(upper_arm_R=(-80, 12, 0), forearm_R=(-8, 0, 0), head=(-3, 0, 0), chest=(0, 0, -6))
    point2 = P(upper_arm_R=(-74, 12, 0), forearm_R=(-14, 0, 0), head=(2, 0, 2), chest=(0, 0, -6))
    c["point"] = [(0, point), (8, point2), (16, point), (24, point2), (32, point)]
    hips = {"upper_arm.L": (0, -40, 0), "upper_arm.R": (0, 40, 0), "forearm.L": (0, 0, 0), "forearm.R": (0, 0, 0)}
    hips_fa = {"forearm.L": (-20, 110, 0), "forearm.R": (-20, -110, 0)}
    c["hands_hips"] = [
        (0, merge(hips, hips_fa, {"head": (-6, 0, 8), "chest": (-3, 0, 0)})),
        (30, merge(hips, hips_fa, {"head": (-4, 0, -6), "chest": (-2, 0, 0)})),
        (60, merge(hips, hips_fa, {"head": (-6, 0, 8), "chest": (-3, 0, 0)})),
    ]
    shrug = P(upper_arm_L=(-10, -30, 0), upper_arm_R=(-10, 30, 0), forearm_L=(-75, 0, -50), forearm_R=(-75, 0, 50), head=(0, 12, 0), chest=(-4, 0, 0))
    c["shrug"] = [(0, P()), (8, shrug), (30, shrug), (40, P()), (60, P())]
    tel = {"upper_arm.R": (-12, 88, 0), "forearm.R": (0, 122, 0), "hand.R": (0, 0, 0)}
    c["phone"] = [
        (0, merge(P(head=(0, -6, -4)), tel)),
        (30, merge(P(head=(4, -6, 4), forearm_L=(-40, 0, 0)), tel)),
        (60, merge(P(head=(0, -6, -4)), tel)),
    ]
    sit = {"thigh.L": (-88, 0, 0), "thigh.R": (-88, 0, 0), "shin.L": (90, 0, 0), "shin.R": (90, 0, 0), "hips_loc": (0, 0.08, -0.32)}
    c["sit"] = [(0, merge(P(), sit, {"chest": (4, 0, 0)})), (45, merge(P(), sit, {"chest": (2, 0, 0), "head": (2, 0, 0)})), (90, merge(P(), sit, {"chest": (4, 0, 0)}))]
    c["sit_phone"] = [
        (0, merge(sit, P(head=(0, -6, -4), forearm_L=(-60, 0, 0)), tel)),
        (40, merge(sit, P(head=(4, -6, 6), forearm_L=(-60, 0, 0)), tel)),
        (80, merge(sit, P(head=(0, -6, -4), forearm_L=(-60, 0, 0)), tel)),
    ]
    c["sit_talk"] = [
        (0, merge(sit, P(head=(4, 0, 4), forearm_R=(-55, 0, 10), upper_arm_R=(-15, 10, 0)))),
        (14, merge(sit, P(head=(-4, 0, -2), forearm_R=(-80, 0, 25), upper_arm_R=(-22, 14, 0)))),
        (28, merge(sit, P(head=(5, 0, 6), forearm_R=(-50, 0, 0), upper_arm_R=(-10, 8, 0)))),
        (42, merge(sit, P(head=(4, 0, 4), forearm_R=(-55, 0, 10), upper_arm_R=(-15, 10, 0)))),
    ]
    sw = 28
    c["walk"] = [
        (0, P(thigh_L=(-25, 0, 0), thigh_R=(22, 0, 0), shin_R=(25, 0, 0), upper_arm_L=(20, -8, 0), upper_arm_R=(-20, 8, 0), hips_loc=(0, 0, 0))),
        (sw // 4, P(thigh_L=(-5, 0, 0), thigh_R=(5, 0, 0), shin_R=(50, 0, 0), hips_loc=(0, 0, 0.03))),
        (sw // 2, P(thigh_R=(-25, 0, 0), thigh_L=(22, 0, 0), shin_L=(25, 0, 0), upper_arm_R=(20, 8, 0), upper_arm_L=(-20, -8, 0), hips_loc=(0, 0, 0))),
        (3 * sw // 4, P(thigh_R=(-5, 0, 0), thigh_L=(5, 0, 0), shin_L=(50, 0, 0), hips_loc=(0, 0, 0.03))),
        (sw, P(thigh_L=(-25, 0, 0), thigh_R=(22, 0, 0), shin_R=(25, 0, 0), upper_arm_L=(20, -8, 0), upper_arm_R=(-20, 8, 0), hips_loc=(0, 0, 0))),
    ]
    carry = P(upper_arm_L=(-55, -6, 0), upper_arm_R=(-55, 6, 0), forearm_L=(-30, 8, 0), forearm_R=(-30, -8, 0))
    c["carry"] = [(0, merge(carry, {"chest": (-4, 0, 0)})), (30, merge(carry, {"chest": (-2, 0, 0), "head": (2, 0, 0)})), (60, merge(carry, {"chest": (-4, 0, 0)}))]
    walk_carry = []
    for f, pose in c["walk"]:
        p = dict(pose)
        p.update({k: v for k, v in carry.items() if "arm" in k})
        walk_carry.append((f, p))
    c["walk_carry"] = walk_carry
    eat_up = merge(sit, P(upper_arm_R=(-35, 20, 0), forearm_R=(-125, -30, 0), forearm_L=(-70, 0, -10), upper_arm_L=(-20, -5, 0), head=(-6, 0, 0)))
    eat_dn = merge(sit, P(upper_arm_R=(-25, 10, 0), forearm_R=(-60, 0, 0), forearm_L=(-70, 0, -10), upper_arm_L=(-20, -5, 0), head=(6, 0, 0)))
    c["sit_eat"] = [(0, eat_dn), (12, eat_up), (22, eat_up), (34, eat_dn), (40, eat_dn)]
    c["arms_crossed"] = [
        (0, P(upper_arm_L=(-20, -10, 0), upper_arm_R=(-20, 10, 0), forearm_L=(-60, -85, 0), forearm_R=(-55, 85, 0), head=(-4, 0, 6))),
        (40, P(upper_arm_L=(-20, -10, 0), upper_arm_R=(-20, 10, 0), forearm_L=(-60, -85, 0), forearm_R=(-55, 85, 0), head=(-2, 0, -4))),
        (80, P(upper_arm_L=(-20, -10, 0), upper_arm_R=(-20, 10, 0), forearm_L=(-60, -85, 0), forearm_R=(-55, 85, 0), head=(-4, 0, 6))),
    ]
    c["facepalm"] = [(0, P()), (10, P(upper_arm_R=(-40, 15, 0), forearm_R=(-135, 0, 0), head=(18, 0, 0))), (50, P(upper_arm_R=(-40, 15, 0), forearm_R=(-135, 0, 0), head=(22, 0, 3))), (60, P(upper_arm_R=(-40, 15, 0), forearm_R=(-135, 0, 0), head=(18, 0, 0)))]
    return c


def build_actions(arm, prefix):
    arm.animation_data_create()
    for name, keys in clips().items():
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        arm.animation_data.action = act
        for frame, pose in keys:
            set_pose(arm, pose)
            key_all(arm, frame + 1)
        act.frame_range = (1, keys[-1][0] + 1)
    arm.animation_data.action = bpy.data.actions["idle"]
    set_pose(arm, {})


LOOKS = {
    "madre": dict(id="madre", skin="#e9b48f", top="#d98e2b", bottom="#3d3a5c", shoe="#5b3a2e", hair="#3b2620",
                  apron="#2f8f83", apron2="#f2e5c8", hair_style="bun", glasses_on_head=True, glasses="#b0306a",
                  earrings=True, necklace=True, brow_tilt=-10, skirt=True),
    "hijo": dict(id="hijo", skin="#d9a27c", top="#5f8f3e", top2="#e8e2cf", bottom="#45577a", shoe="#ece6da", shoe_sole=True,
                 hair="#20202a", hair_style="messy", hood=True, headphones="#ef5b3a", brow_tilt=12),
    # amigo latero: flequillo, bigote fino, gafas de sol ovaladas, sudadera gris
    "alex": dict(id="alex", skin="#e6b896", top="#a9a9ab", top2="#9a9a9c", bottom="#2d3442", shoe="#f1efe8", shoe_sole=True,
                 hair="#3a2a20", brow="#2b2019", hair_style="fringe", hood=True, drawstrings="#e9e9ea",
                 sunglasses="#6b3a24", mustache=True, mustache_size=(0.11, 0.018), earbud="#f4f4f6", brow_tilt=-6),
    # tú: rizos con volumen, barba, cejas gruesas, camiseta blanca
    "david": dict(id="david", skin="#e2ab88", top="#f3f4f1", bottom="#3b4a66", shoe="#2b2b30", hair="#5a3c25",
                  brow="#2a1d15", brow_h=0.032, beard="#3f2a1c", hair_style="curly", long_sleeves=False,
                  chest_logo="#2c3550", brow_tilt=4),
}


def build(name, out_dir):
    lib.reset()
    _rest_q.clear()
    arm = build_armature(name)
    build_body(arm, LOOKS[name])
    build_actions(arm, name)
    bpy.context.scene.render.fps = FPS
    path = os.path.join(out_dir, f"{name}.glb")
    lib.export_glb(path)
    print("OK", path, os.path.getsize(path))


if __name__ == "__main__":
    out = sys.argv[-1]
    os.makedirs(out, exist_ok=True)
    for n in LOOKS:
        build(n, out)
