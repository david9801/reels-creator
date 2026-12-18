"""Helpers para construir modelos low-poly con bpy (Blender como módulo de Python).

Convención: Z arriba, el personaje mira hacia -Y. El exportador glTF lo pasa a Y arriba / +Z delante.
"""
import math
import bpy
import bmesh
from mathutils import Vector, Quaternion, Matrix

_MATS = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MATS.clear()


def mat(name, color, rough=0.85, metal=0.0, emit=None):
    key = name
    if key in _MATS:
        return _MATS[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    r, g, b = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    # glTF guarda baseColor en lineal; convertimos desde sRGB
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in (r, g, b)]
    bsdf.inputs["Base Color"].default_value = (*lin, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*lin, 1)
        bsdf.inputs["Emission Strength"].default_value = emit
    _MATS[key] = m
    return m


def _finish(obj, material, flat=True):
    if material is not None:
        obj.data.materials.clear()
        obj.data.materials.append(material)
    for p in obj.data.polygons:
        p.use_smooth = not flat
    return obj


def _link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    return obj


def mesh_from_bm(name, bm, material=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), flat=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = loc
    obj.rotation_euler = [math.radians(a) for a in rot]
    obj.scale = scale
    _link(obj)
    return _finish(obj, material, flat)


def ico(name, radius, material, loc=(0, 0, 0), scale=(1, 1, 1), subdiv=1, rot=(0, 0, 0), flat=True):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    return mesh_from_bm(name, bm, material, loc, rot, scale, flat)


def uvs(name, radius, material, loc=(0, 0, 0), scale=(1, 1, 1), seg=10, rings=7, rot=(0, 0, 0), flat=True):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=radius)
    return mesh_from_bm(name, bm, material, loc, rot, scale, flat)


def cyl(name, r1, r2, depth, material, loc=(0, 0, 0), rot=(0, 0, 0), verts=8, scale=(1, 1, 1), flat=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=verts, radius1=r1, radius2=r2, depth=depth)
    return mesh_from_bm(name, bm, material, loc, rot, scale, flat)


def box(name, size, material, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:] + bm.verts[:], offset=bevel, segments=1, affect="EDGES")
    return mesh_from_bm(name, bm, material, loc, rot)


def torus(name, R, r, material, loc=(0, 0, 0), rot=(0, 0, 0), major=12, minor=6, scale=(1, 1, 1)):
    bm = bmesh.new()
    verts = []
    for i in range(major):
        a = 2 * math.pi * i / major
        ring = []
        for j in range(minor):
            b = 2 * math.pi * j / minor
            x = (R + r * math.cos(b)) * math.cos(a)
            y = (R + r * math.cos(b)) * math.sin(a)
            z = r * math.sin(b)
            ring.append(bm.verts.new((x, y, z)))
        verts.append(ring)
    for i in range(major):
        for j in range(minor):
            a = verts[i][j]
            b_ = verts[(i + 1) % major][j]
            c = verts[(i + 1) % major][(j + 1) % minor]
            d = verts[i][(j + 1) % minor]
            bm.faces.new((a, b_, c, d))
    return mesh_from_bm(name, bm, material, loc, rot, scale)


def join(objs, name):
    """Une varios objetos en uno (mantiene materiales)."""
    ctx = bpy.context
    for o in ctx.view_layer.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    ctx.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    obj = ctx.view_layer.objects.active
    obj.name = name
    obj.data.name = name
    return obj


def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    _link(e)
    if parent:
        e.parent = parent
    return e


def parent_keep(child, parent):
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_world = mw


def parent_bone(child, arm, bone):
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = arm
    child.parent_type = "BONE"
    child.parent_bone = bone
    bpy.context.view_layer.update()
    child.matrix_world = mw


def export_glb(path, animations=True):
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        export_animations=animations,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_frame_range=False,
        export_morph=True,
        export_lights=False,
        export_cameras=False,
        export_yup=True,
    )
